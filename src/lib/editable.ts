import type { Geometry, LineString, Point, Polygon, Position } from "geojson";

export type EditableGeometry = Point | LineString | Polygon;

/** Decimal places accepted by Terra Draw (9 digits, an error below 1 mm). */
export const DRAW_PRECISION = 9;

function getPositions(geometry: EditableGeometry): Position[] {
  if (geometry.type === "Point") return [geometry.coordinates];
  return geometry.type === "LineString" ? geometry.coordinates : geometry.coordinates.flat();
}

/** Why Terra Draw cannot edit this geometry, or null if it can. */
export function getEditBlocker(geometry: Geometry): string | null {
  if (geometry.type !== "Point" && geometry.type !== "LineString" && geometry.type !== "Polygon") {
    return "Chưa hỗ trợ sửa hình gồm nhiều phần.";
  }
  if (geometry.type === "Polygon" && geometry.coordinates.length > 1) {
    return "Chưa hỗ trợ sửa vùng có lỗ.";
  }
  if (getPositions(geometry).some((position) => position.length > 2)) {
    return "Chưa hỗ trợ sửa hình có độ cao, vì sẽ làm mất độ cao.";
  }
  return null;
}

export function toEditableGeometry(geometry: Geometry): EditableGeometry {
  const blocker = getEditBlocker(geometry);
  if (blocker) throw new Error(blocker);
  const round = (p: Position) => p.map((n) => Number(n.toFixed(DRAW_PRECISION)));
  const editable = geometry as EditableGeometry;
  switch (editable.type) {
    case "Point":
      return { type: "Point", coordinates: round(editable.coordinates) };
    case "LineString":
      return { type: "LineString", coordinates: editable.coordinates.map(round) };
    case "Polygon":
      return { type: "Polygon", coordinates: editable.coordinates.map((r) => r.map(round)) };
  }
}
