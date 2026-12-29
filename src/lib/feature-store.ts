import type { Geometry } from "geojson";
import type { AppFeature, ReportProperties } from "./types";

// Pure functions: they return a new array on change and the original array otherwise.

function patch(features: AppFeature[], id: string, change: (f: AppFeature) => AppFeature) {
  if (!features.some((f) => f.id === id)) return features;
  return features.map((f) => (f.id === id ? change(f) : f));
}

export function addFeature(features: AppFeature[], feature: AppFeature): AppFeature[] {
  if (features.some((f) => f.id === feature.id)) throw new Error(`Duplicate id: ${feature.id}`);
  return [...features, feature];
}

/** Replaces the geometry only; id and properties are untouched. */
export function updateGeometry(features: AppFeature[], id: string, geometry: Geometry) {
  return patch(features, id, (f) => ({ ...f, geometry }));
}

export function updateProperties(
  features: AppFeature[],
  id: string,
  properties: Partial<ReportProperties>,
) {
  return patch(features, id, (f) => ({ ...f, properties: { ...f.properties, ...properties } }));
}

export function removeFeature(features: AppFeature[], id: string): AppFeature[] {
  return features.some((f) => f.id === id) ? features.filter((f) => f.id !== id) : features;
}
