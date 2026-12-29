import { booleanIntersects } from "@turf/turf";
import type { Polygon } from "geojson";
import type { AppFeature, ReportCategory, ReportStatus } from "./types";

/** null means the condition is not applied. */
export interface FeatureFilter {
  category: ReportCategory | null;
  status: ReportStatus | null;
  area: Polygon | null;
}

export const NO_FILTER: FeatureFilter = { category: null, status: null, area: null };

export function isFiltering({ category, status, area }: FeatureFilter): boolean {
  return category !== null || status !== null || area !== null;
}

/**
 * Features must match every condition. For the area, touching it is enough,
 * so a line passing through or a partly overlapping polygon is kept.
 */
export function filterFeatures(features: AppFeature[], filter: FeatureFilter): AppFeature[] {
  if (!isFiltering(filter)) return features;
  const { category, status, area } = filter;
  return features.filter(
    ({ properties, geometry }) =>
      // Compare properties first: they are cheap, geometry tests are not.
      (category === null || properties.category === category) &&
      (status === null || properties.status === status) &&
      (area === null || booleanIntersects(geometry, area)),
  );
}
