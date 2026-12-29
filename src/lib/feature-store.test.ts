import { describe, expect, it } from "vitest";
import { addFeature, removeFeature, updateGeometry, updateProperties } from "./feature-store";
import type { AppFeature } from "./types";

const make = (id: string, lng: number): AppFeature => ({
  type: "Feature",
  id,
  geometry: { type: "Point", coordinates: [lng, 16.05] },
  properties: { name: id, category: "ngap", status: "moi", area: "Hải Châu", reportedAt: "2026-12-01" },
});
const features = [make("a", 108.1), make("b", 108.2)];

describe("feature-store", () => {
  it("updateGeometry changes only the geometry and keeps id, properties, order and the old array", () => {
    const before = structuredClone(features);
    const geometry = { type: "Point" as const, coordinates: [108.3, 16.1] };
    const next = updateGeometry(features, "b", geometry);

    expect(next[1]).toEqual({ ...features[1], geometry });
    expect(next.map((f) => f.id)).toEqual(["a", "b"]);
    expect(next[0]).toBe(features[0]);
    expect(features).toEqual(before);
  });

  it("updateProperties changes only the given properties", () => {
    const next = updateProperties(features, "a", { status: "da-xong" });
    expect(next[0].properties).toEqual({ ...features[0].properties, status: "da-xong" });
    expect(next[0].geometry).toBe(features[0].geometry);
    expect(next[0].id).toBe("a");
  });

  it("returns the original array for an unknown id", () => {
    expect(updateGeometry(features, "x", features[0].geometry)).toBe(features);
    expect(updateProperties(features, "x", { name: "?" })).toBe(features);
    expect(removeFeature(features, "x")).toBe(features);
  });

  it("adds and removes the right feature and rejects duplicate ids", () => {
    expect(addFeature(features, make("c", 108.15)).map((f) => f.id)).toEqual(["a", "b", "c"]);
    expect(removeFeature(features, "a").map((f) => f.id)).toEqual(["b"]);
    expect(() => addFeature(features, make("a", 108.15))).toThrow(/duplicate id/i);
  });
});
