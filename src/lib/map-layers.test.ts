import { expect, it } from "vitest";
import { toMapCollection } from "./map-layers";

it("sends only id and category to the map, so a point_count property cannot leak in", () => {
  const { features } = toMapCollection([
    {
      type: "Feature",
      id: "a",
      geometry: { type: "Point", coordinates: [108.2, 16] },
      properties: { category: "o-ga", point_count: 9 },
    },
  ]);
  expect(features[0].properties).toEqual({ _id: "a", category: "o-ga" });
});
