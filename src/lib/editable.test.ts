import type { Geometry } from "geojson";
import { describe, expect, it } from "vitest";
import { getEditBlocker, toEditableGeometry } from "./editable";

const ring = [[108.1, 16], [108.2, 16], [108.2, 16.1], [108.1, 16]];
const hole = [[108.15, 16.02], [108.16, 16.02], [108.16, 16.03], [108.15, 16.02]];

describe("getEditBlocker", () => {
  it.each<Geometry>([
    { type: "Point", coordinates: [108.2, 16] },
    { type: "LineString", coordinates: ring },
    { type: "Polygon", coordinates: [ring] },
  ])("allows editing $type", (geometry) => expect(getEditBlocker(geometry)).toBeNull());

  it.each<[string, Geometry]>([
    ["nhiều phần", { type: "MultiPolygon", coordinates: [[ring]] }],
    ["nhiều phần", { type: "GeometryCollection", geometries: [] }],
    ["lỗ", { type: "Polygon", coordinates: [ring, hole] }],
    ["độ cao", { type: "Point", coordinates: [108.2, 16, 5] }],
  ])("blocks geometries, reason: %s", (reason, geometry) => expect(getEditBlocker(geometry)).toContain(reason));
});

it("toEditableGeometry rounds to 9 decimals without mutating the source", () => {
  const source: Geometry = { type: "Point", coordinates: [108.12345678912345, 16.1] };
  expect(toEditableGeometry(source)).toEqual({ type: "Point", coordinates: [108.123456789, 16.1] });
  expect(source.coordinates[0]).toBe(108.12345678912345);
});
