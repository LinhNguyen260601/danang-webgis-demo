import { bbox } from "@turf/turf";
import type { Geometry } from "geojson";
import { DA_NANG_BOUNDS } from "./catalog";
import type { AppFeature, ReportProperties } from "./types";

export interface ImportIssue {
  /** Index in the features array, or null when the whole file is at fault. */
  index: number | null;
  id?: string;
  /** error: the feature is skipped. warning: it is still imported. */
  level: "error" | "warning";
  code: string;
  message: string;
}

export interface ImportResult {
  features: AppFeature[];
  issues: ImportIssue[];
}

class GeoJsonError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// The check* functions throw a GeoJsonError at the first problem in a feature.

function checkList(value: unknown, what: string): unknown[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new GeoJsonError("invalid-coordinates", `${what} phải là danh sách có dữ liệu.`);
  }
  return value;
}

function checkPosition(value: unknown): number[] {
  if (!Array.isArray(value) || value.length < 2 || !value.every((n) => Number.isFinite(n))) {
    throw new GeoJsonError("invalid-coordinates", "Toạ độ phải có dạng [kinh độ, vĩ độ] bằng số.");
  }
  const [lng, lat] = value as number[];
  if (Math.abs(lng) > 180 || Math.abs(lat) > 90) {
    const looksSwapped = Math.abs(lng) <= 90 && Math.abs(lat) <= 180;
    const hint = looksSwapped
      ? "Có thể bị đảo, GeoJSON ghi kinh độ trước."
      : "Có thể file dùng hệ toạ độ khác, ví dụ VN-2000.";
    throw new GeoJsonError("out-of-range", `Toạ độ [${lng}, ${lat}] ngoài phạm vi WGS 84. ${hint}`);
  }
  return value as number[];
}

function checkLine(value: unknown): number[][] {
  const positions = checkList(value, "Đường").map(checkPosition);
  if (positions.length < 2) throw new GeoJsonError("too-few-points", "Đường cần ít nhất 2 điểm.");
  return positions;
}

function checkRing(value: unknown) {
  const ring = checkList(value, "Vòng").map(checkPosition);
  if (ring.length < 4) {
    throw new GeoJsonError("too-few-points", "Vòng của vùng cần ít nhất 4 điểm, tính cả điểm khép.");
  }
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first.length !== last.length || first.some((n, i) => n !== last[i])) {
    throw new GeoJsonError("open-ring", "Vòng chưa khép kín: điểm cuối phải trùng điểm đầu.");
  }
}

function checkPolygon(value: unknown) {
  checkList(value, "Vùng").forEach(checkRing);
}

function checkGeometry(value: unknown): Geometry {
  if (!isObject(value)) throw new GeoJsonError("invalid-geometry", "Geometry không hợp lệ.");
  const { type, coordinates } = value;
  switch (type) {
    case "Point":
      checkPosition(coordinates);
      break;
    case "MultiPoint":
      checkList(coordinates, "MultiPoint").forEach(checkPosition);
      break;
    case "LineString":
      checkLine(coordinates);
      break;
    case "MultiLineString":
      checkList(coordinates, "MultiLineString").forEach(checkLine);
      break;
    case "Polygon":
      checkPolygon(coordinates);
      break;
    case "MultiPolygon":
      checkList(coordinates, "MultiPolygon").forEach(checkPolygon);
      break;
    case "GeometryCollection":
      checkList(value.geometries, "GeometryCollection").forEach(checkGeometry);
      break;
    default:
      throw new GeoJsonError("invalid-geometry", `Không có loại hình "${String(type)}".`);
  }
  return value as unknown as Geometry;
}

function checkFeature(value: unknown) {
  if (!isObject(value) || value.type !== "Feature") {
    throw new GeoJsonError("not-feature", "Không phải Feature.");
  }
  const { id, geometry, properties } = value;
  if (id !== undefined && id !== null && typeof id !== "string" && typeof id !== "number") {
    throw new GeoJsonError("invalid-id", "Id phải là chữ hoặc số.");
  }
  if (properties !== undefined && properties !== null && !isObject(properties)) {
    throw new GeoJsonError("invalid-properties", "Properties phải là object hoặc null.");
  }
  if (geometry === null || geometry === undefined) {
    throw new GeoJsonError("no-geometry", "Không có vị trí nên không hiện được trên bản đồ.");
  }
  return {
    id: id ?? "",
    geometry: checkGeometry(geometry),
    properties: (properties ?? {}) as ReportProperties,
  };
}

function isOutsideView(geometry: Geometry): boolean {
  const [west, south, east, north] = bbox(geometry);
  const [minLng, minLat, maxLng, maxLat] = DA_NANG_BOUNDS;
  return east < minLng || west > maxLng || north < minLat || south > maxLat;
}

function fileError(code: string, message: string): ImportResult {
  return { features: [], issues: [{ index: null, level: "error", code, message }] };
}

/** Parses and validates GeoJSON. Invalid features are skipped with a reason, never silently repaired. */
export function parseGeoJson(text: string): ImportResult {
  let root: unknown;
  try {
    root = JSON.parse(text);
  } catch {
    return fileError("invalid-json", "File không phải JSON hợp lệ.");
  }

  let items: unknown[];
  if (isObject(root) && root.type === "FeatureCollection" && Array.isArray(root.features)) {
    items = root.features;
  } else if (isObject(root) && root.type === "Feature") {
    items = [root];
  } else {
    return fileError("invalid-root", "File phải là FeatureCollection hoặc Feature.");
  }

  const features: AppFeature[] = [];
  const issues: ImportIssue[] = [];
  const usedIds = new Set<string>();

  items.forEach((item, index) => {
    const rawId = isObject(item) ? item.id : undefined;
    const reportedId =
      typeof rawId === "string" || typeof rawId === "number" ? String(rawId) : undefined;
    const report = (level: ImportIssue["level"], code: string, message: string) =>
      issues.push({ index, id: reportedId, level, code, message });

    try {
      const { id: givenId, geometry, properties } = checkFeature(item);
      const isMissing = givenId === "";
      const id = isMissing ? crypto.randomUUID() : String(givenId);
      if (usedIds.has(id)) throw new GeoJsonError("duplicate-id", `Trùng id "${id}".`);
      usedIds.add(id);
      features.push({ type: "Feature", id, geometry, properties });

      if (isMissing) report("warning", "missing-id", "Thiếu id, đã tạo id mới.");
      if (typeof givenId === "number") {
        report("warning", "numeric-id", `Id số ${givenId} được lưu thành chữ "${givenId}".`);
      }
      if (isOutsideView(geometry)) {
        report("warning", "outside-view", "Nằm ngoài khung Đà Nẵng nên không thấy trên bản đồ.");
      }
    } catch (error) {
      if (!(error instanceof GeoJsonError)) throw error;
      report("error", error.code, error.message);
    }
  });

  return { features, issues };
}

export function serializeGeoJson(features: AppFeature[]): string {
  return JSON.stringify({ type: "FeatureCollection", features }, null, 2);
}
