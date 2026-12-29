import { bbox } from "@turf/turf";
import type { Geometry } from "geojson";

export type FocusTarget =
  | { type: "center"; center: [number, number] }
  | { type: "bounds"; bounds: [number, number, number, number] };

/** Where the map must move to show a geometry, or null if the geometry is empty. */
export function getFocusTarget(geometry: Geometry): FocusTarget | null {
  if (geometry.type === "Point") {
    const [lng, lat] = geometry.coordinates;
    return { type: "center", center: [lng, lat] };
  }
  const [west, south, east, north] = bbox(geometry);
  if (![west, south, east, north].every(Number.isFinite)) return null;
  return { type: "bounds", bounds: [west, south, east, north] };
}
