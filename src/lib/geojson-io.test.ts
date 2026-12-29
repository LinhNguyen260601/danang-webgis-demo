import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseGeoJson, serializeGeoJson } from "./geojson-io";

const point = { type: "Point", coordinates: [108.2, 16.05] };
const ring = [[108.1, 16], [108.2, 16], [108.2, 16.1], [108.1, 16]];
const feature = (geometry: unknown, extra: object = {}) => ({
  type: "Feature",
  id: "a",
  geometry,
  properties: {},
  ...extra,
});
const parse = (...features: unknown[]) =>
  parseGeoJson(JSON.stringify({ type: "FeatureCollection", features }));
const codes = (result: ReturnType<typeof parseGeoJson>) => result.issues.map((i) => i.code);

describe("file-level errors", () => {
  it.each([
    ["malformed JSON", "{ type:", "invalid-json"],
    ["not GeoJSON", '{"hello":1}', "invalid-root"],
    ["null", "null", "invalid-root"],
    ["missing features", '{"type":"FeatureCollection"}', "invalid-root"],
  ])("%s", (_name, text, code) => {
    const result = parseGeoJson(text);
    expect(result.features).toEqual([]);
    expect(result.issues).toMatchObject([{ index: null, level: "error", code }]);
  });
});

describe("feature-level errors: skip the invalid, keep the valid", () => {
  it.each<[string, unknown, string]>([
    ["not a Feature", { type: "Point" }, "not-feature"],
    ["null geometry", feature(null), "no-geometry"],
    ["unknown geometry type", feature({ type: "Circle", coordinates: [] }), "invalid-geometry"],
    ["missing coordinates", feature({ type: "Point" }), "invalid-coordinates"],
    ["string coordinates", feature({ type: "Point", coordinates: ["108", "16"] }), "invalid-coordinates"],
    ["swapped coordinates", feature({ type: "Point", coordinates: [16.05, 108.2] }), "out-of-range"],
    ["VN-2000 coordinates", feature({ type: "Point", coordinates: [548000, 1775000] }), "out-of-range"],
    ["line with one vertex", feature({ type: "LineString", coordinates: [[108.1, 16]] }), "too-few-points"],
    ["open ring", feature({ type: "Polygon", coordinates: [[...ring.slice(0, 3), [108.1, 16.05]]] }), "open-ring"],
    ["ring with fewer than 4 positions", feature({ type: "Polygon", coordinates: [[ring[0], ring[1], ring[0]]] }), "too-few-points"],
    ["empty polygon", feature({ type: "Polygon", coordinates: [] }), "invalid-coordinates"],
    ["open hole", feature({ type: "Polygon", coordinates: [ring, [...ring.slice(0, 3), [108.1, 16.05]]] }), "open-ring"],
    ["error inside a MultiPolygon", feature({ type: "MultiPolygon", coordinates: [[ring], [ring.slice(0, 3)]] }), "too-few-points"],
    ["error inside a GeometryCollection", feature({ type: "GeometryCollection", geometries: [point, { type: "Point", coordinates: [999, 0] }] }), "out-of-range"],
    ["wrong properties type", feature(point, { properties: [1] }), "invalid-properties"],
    ["wrong id type", feature(point, { id: { x: 1 } }), "invalid-id"],
  ])("%s", (_name, bad, code) => {
    const result = parse(bad, feature(point, { id: "tot" }));
    expect(result.features.map((f) => f.id)).toEqual(["tot"]);
    expect(result.issues).toMatchObject([{ index: 0, level: "error", code }]);
  });

  it("hints when coordinates look swapped", () => {
    const { issues } = parse(feature({ type: "Point", coordinates: [16.05, 108.2] }));
    expect(issues[0].message).toMatch(/đảo/);
  });

  it("keeps the first of duplicate ids, treating 5 and \"5\" as equal", () => {
    const result = parse(feature(point, { id: "5" }), feature(point, { id: 5 }));
    expect(result.features).toHaveLength(1);
    expect(result.issues).toMatchObject([{ index: 1, id: "5", level: "error", code: "duplicate-id" }]);
  });
});

describe("warnings: still imported", () => {
  it("generates unique ids when missing", () => {
    const result = parse(feature(point, { id: undefined }), feature(point, { id: undefined }));
    expect(new Set(result.features.map((f) => f.id)).size).toBe(2);
    expect(result.issues.map((i) => i.level)).toEqual(["warning", "warning"]);
    expect(codes(result)).toEqual(["missing-id", "missing-id"]);
  });

  it("converts numeric ids to strings and does not treat 0 as missing", () => {
    const result = parse(feature(point, { id: 0 }));
    expect(result.features[0].id).toBe("0");
    expect(codes(result)).toEqual(["numeric-id"]);
  });

  it("flags features outside the Da Nang extent", () => {
    const result = parse(feature({ type: "Point", coordinates: [105.85, 21.03] }));
    expect(result.features).toHaveLength(1);
    expect(codes(result)).toEqual(["outside-view"]);
  });
});

describe("valid data", () => {
  it.each([
    point,
    { type: "Point", coordinates: [108.2, 16.05, 12] },
    { type: "MultiPoint", coordinates: [[108.2, 16.05]] },
    { type: "LineString", coordinates: ring },
    { type: "MultiLineString", coordinates: [ring] },
    { type: "Polygon", coordinates: [ring, ring] },
    { type: "MultiPolygon", coordinates: [[ring]] },
    { type: "GeometryCollection", geometries: [point] },
  ])("accepts $type", (geometry) => {
    const result = parse(feature(geometry));
    expect(result.issues).toEqual([]);
    expect(result.features[0].geometry).toEqual(geometry);
  });

  it("accepts a single Feature and null properties", () => {
    const result = parseGeoJson(JSON.stringify(feature(point, { properties: null })));
    expect(result.features).toMatchObject([{ id: "a", properties: {} }]);
  });

  it("round-trips ids, geometries, unknown properties and order", () => {
    const { features } = parse(
      feature(point, { id: "b", properties: { name: "Đèn", ghiChu: { sau: [1, null] } } }),
      feature({ type: "Polygon", coordinates: [ring] }, { id: "a" }),
    );
    const again = parseGeoJson(serializeGeoJson(features));
    expect(again.issues).toEqual([]);
    expect(again.features).toEqual(features);
    expect(again.features[0].properties).toEqual({ name: "Đèn", ghiChu: { sau: [1, null] } });
  });

  it("accepts the bundled sample file without issues", () => {
    const text = readFileSync("public/data/reports.geojson", "utf8");
    const result = parseGeoJson(text);
    expect(result.features).toHaveLength(200);
    expect(result.issues).toEqual([]);
  });
});
