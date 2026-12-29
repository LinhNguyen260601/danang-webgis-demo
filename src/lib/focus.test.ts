import { describe, expect, it } from "vitest";
import { getFocusTarget } from "./focus";

describe("getFocusTarget", () => {
  it("returns the centre for a point", () => {
    expect(getFocusTarget({ type: "Point", coordinates: [108.2, 16.05, 7] })).toEqual({
      type: "center",
      center: [108.2, 16.05],
    });
  });

  it("returns [west, south, east, north] bounds for lines and polygons", () => {
    const coordinates = [[108.2, 16.1], [108.1, 16.05], [108.15, 16]];
    expect(getFocusTarget({ type: "LineString", coordinates })).toEqual({
      type: "bounds",
      bounds: [108.1, 16, 108.2, 16.1],
    });
  });

  it("returns null for an empty geometry", () => {
    expect(getFocusTarget({ type: "GeometryCollection", geometries: [] })).toBeNull();
  });
});
