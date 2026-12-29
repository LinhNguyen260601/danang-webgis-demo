import type { Geometry, Polygon } from "geojson";
import { describe, expect, it } from "vitest";
import { filterFeatures, isFiltering, NO_FILTER } from "./filter";
import type { AppFeature, ReportProperties } from "./types";

const make = (id: string, geometry: Geometry, props: Partial<ReportProperties> = {}): AppFeature => ({
  type: "Feature",
  id,
  geometry,
  properties: { name: id, category: "ngap", status: "moi", area: "", reportedAt: "2026-12-01", ...props },
});
const square = (west: number, south: number, size: number) => [
  [west, south], [west + size, south], [west + size, south + size], [west, south + size], [west, south],
];
const area: Polygon = { type: "Polygon", coordinates: [square(108, 16, 0.1)] };
const ids = (features: AppFeature[]) => features.map((f) => f.id);

describe("filterFeatures", () => {
  it("returns the original array when no filter is set", () => {
    const features = [make("a", { type: "Point", coordinates: [108, 16] })];
    expect(filterFeatures(features, NO_FILTER)).toBe(features);
    expect(isFiltering(NO_FILTER)).toBe(false);
    expect(isFiltering({ ...NO_FILTER, area })).toBe(true);
  });

  it("filters by category and status, requiring both", () => {
    const point: Geometry = { type: "Point", coordinates: [108.05, 16.05] };
    const features = [
      make("a", point, { category: "o-ga", status: "moi" }),
      make("b", point, { category: "o-ga", status: "da-xong" }),
      make("c", point, { category: "ngap", status: "moi" }),
    ];
    expect(ids(filterFeatures(features, { ...NO_FILTER, category: "o-ga" }))).toEqual(["a", "b"]);
    expect(ids(filterFeatures(features, { ...NO_FILTER, category: "o-ga", status: "moi" }))).toEqual(["a"]);
    expect(ids(filterFeatures(features, { category: "o-ga", status: "moi", area }))).toEqual(["a"]);
    expect(filterFeatures(features, { ...NO_FILTER, category: "den-hong" })).toEqual([]);
  });

  it.each<[string, Geometry, boolean]>([
    ["point inside", { type: "Point", coordinates: [108.05, 16.05] }, true],
    ["point outside", { type: "Point", coordinates: [108.2, 16.05] }, false],
    ["multipoint with one point inside", { type: "MultiPoint", coordinates: [[108.2, 16.05], [108.05, 16.05]] }, true],
    ["line crossing with both ends outside", { type: "LineString", coordinates: [[107.9, 16.05], [108.2, 16.05]] }, true],
    ["line outside", { type: "LineString", coordinates: [[107.9, 16.2], [108.2, 16.2]] }, false],
    ["partly overlapping polygon", { type: "Polygon", coordinates: [square(108.05, 16.05, 0.2)] }, true],
    ["polygon containing the filter area", { type: "Polygon", coordinates: [square(107.5, 15.5, 1)] }, true],
    ["polygon outside", { type: "Polygon", coordinates: [square(108.3, 16.3, 0.1)] }, false],
    ["filter area entirely inside a hole", { type: "Polygon", coordinates: [square(107.5, 15.5, 1), square(107.9, 15.9, 0.3)] }, false],
    ["empty geometry", { type: "GeometryCollection", geometries: [] }, false],
  ])("area filter: %s", (_name, geometry, expected) => {
    expect(filterFeatures([make("x", geometry)], { ...NO_FILTER, area })).toHaveLength(expected ? 1 : 0);
  });
});
