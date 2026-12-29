import type { Feature, Geometry } from "geojson";

export type ReportCategory = "ngap" | "den-hong" | "o-ga";
export type ReportStatus = "moi" | "dang-xu-ly" | "da-xong";

/**
 * Imported files may lack these fields or carry extra ones,
 * so every field is optional and unknown fields are preserved.
 */
export interface ReportProperties {
  name?: unknown;
  category?: unknown;
  status?: unknown;
  area?: unknown;
  reportedAt?: unknown;
  [key: string]: unknown;
}

/** GeoJSON allows a missing id; inside the app the id is always present and always a string. */
export type AppFeature<G extends Geometry = Geometry> = Feature<G, ReportProperties> & {
  id: string;
};
