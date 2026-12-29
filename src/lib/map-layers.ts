import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import { CATEGORIES } from "./catalog";
import type { Polygon } from "geojson";
import type { AppFeature } from "./types";

export const POINT_SOURCE = "reports";
const SHAPE_SOURCE = "shapes";
const FILTER_SOURCE = "filter-area";
export const CLUSTER_LAYER = "clusters";
/** Clickable layers, topmost first. */
export const FEATURE_LAYERS = ["report-points", "shape-points", "shape-lines", "shape-fills"];
export const CLUSTER_MAX_ZOOM = 14;

const SELECTED_COLOR = "#111827";

const categoryColor: ExpressionSpecification = [
  "match",
  ["get", "category"],
  "ngap", CATEGORIES.ngap.color,
  "den-hong", CATEGORIES["den-hong"].color,
  "o-ga", CATEGORIES["o-ga"].color,
  "#525252",
];

/**
 * MapLibre drops string ids from query results, so the id travels as the _id property.
 * Only the id and category (for colour) are sent. Other properties stay out because an imported
 * file could use a name MapLibre reserves for clusters, such as point_count.
 */
export function toMapCollection(features: AppFeature[]) {
  return {
    type: "FeatureCollection" as const,
    features: features.map(({ id, geometry, properties }) => ({
      type: "Feature" as const,
      geometry,
      properties: { _id: id, category: properties.category },
    })),
  };
}

/** The basemap prefers English names; switch to Vietnamese ones where available. */
export function setVietnameseLabels(map: MapLibreMap) {
  for (const layer of map.getStyle().layers) {
    if (layer.type !== "symbol") continue;
    if (!JSON.stringify(layer.layout?.["text-field"] ?? "").includes("name")) continue;
    map.setLayoutProperty(layer.id, "text-field", [
      "coalesce",
      ["get", "name:vi"],
      ["get", "name"],
    ]);
  }
}

export function addFeatureLayers(map: MapLibreMap) {
  const empty = toMapCollection([]);
  map.addSource(FILTER_SOURCE, { type: "geojson", data: empty });
  map.addLayer({
    id: "filter-area",
    type: "line",
    source: FILTER_SOURCE,
    paint: { "line-color": "#111827", "line-width": 2, "line-dasharray": [3, 2] },
  });
  // Clustering only applies to points, so lines and polygons use a separate source.
  map.addSource(SHAPE_SOURCE, { type: "geojson", data: empty });
  map.addSource(POINT_SOURCE, {
    type: "geojson",
    data: empty,
    cluster: true,
    clusterRadius: 50, // screen pixels, not metres
    clusterMaxZoom: CLUSTER_MAX_ZOOM,
  });

  map.addLayer({
    id: "shape-fills",
    type: "fill",
    source: SHAPE_SOURCE,
    filter: ["match", ["geometry-type"], ["Polygon", "MultiPolygon"], true, false],
    paint: { "fill-color": categoryColor, "fill-opacity": 0.2 },
  });
  map.addLayer({
    id: "shape-lines",
    type: "line",
    source: SHAPE_SOURCE,
    filter: ["match", ["geometry-type"], ["Point", "MultiPoint"], false, true],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": categoryColor, "line-width": 3 },
  });
  map.addLayer({
    id: "shape-points",
    type: "circle",
    source: SHAPE_SOURCE,
    filter: ["match", ["geometry-type"], ["Point", "MultiPoint"], true, false],
    paint: {
      "circle-color": categoryColor,
      "circle-radius": 7,
      "circle-stroke-width": 2,
      "circle-stroke-color": "#ffffff",
    },
  });
  map.addLayer({
    id: CLUSTER_LAYER,
    type: "circle",
    source: POINT_SOURCE,
    filter: ["has", "point_count"],
    paint: {
      "circle-color": "#0f766e",
      "circle-opacity": 0.88,
      "circle-radius": ["step", ["get", "point_count"], 16, 10, 21, 30, 27],
      "circle-stroke-width": 3,
      "circle-stroke-color": "#ffffff",
    },
  });
  map.addLayer({
    id: "cluster-count",
    type: "symbol",
    source: POINT_SOURCE,
    filter: ["has", "point_count"],
    layout: {
      "text-field": ["get", "point_count_abbreviated"],
      "text-font": ["Noto Sans Bold"],
      "text-size": 13,
      "text-allow-overlap": true,
    },
    paint: { "text-color": "#ffffff" },
  });
  map.addLayer({
    id: "report-points",
    type: "circle",
    source: POINT_SOURCE,
    filter: ["!", ["has", "point_count"]],
    paint: {
      "circle-color": categoryColor,
      "circle-radius": 7,
      "circle-stroke-width": 2,
      "circle-stroke-color": "#ffffff",
    },
  });
}

export function setMapFeatures(map: MapLibreMap, features: AppFeature[]) {
  const points = features.filter((f) => f.geometry.type === "Point");
  const shapes = features.filter((f) => f.geometry.type !== "Point");
  map.getSource<GeoJSONSource>(POINT_SOURCE)?.setData(toMapCollection(points));
  map.getSource<GeoJSONSource>(SHAPE_SOURCE)?.setData(toMapCollection(shapes));
}

export function setFilterArea(map: MapLibreMap, area: Polygon | null) {
  map
    .getSource<GeoJSONSource>(FILTER_SOURCE)
    ?.setData(area ?? { type: "FeatureCollection", features: [] });
}

export function highlightSelected(map: MapLibreMap, selectedId: string | null) {
  const whenSelected = <T extends string | number>(yes: T, no: T | ExpressionSpecification) =>
    ["case", ["==", ["get", "_id"], selectedId ?? ""], yes, no] as ExpressionSpecification;

  for (const layer of ["report-points", "shape-points"]) {
    map.setPaintProperty(layer, "circle-stroke-color", whenSelected(SELECTED_COLOR, "#ffffff"));
    map.setPaintProperty(layer, "circle-stroke-width", whenSelected(4, 2));
  }
  map.setPaintProperty("shape-lines", "line-color", whenSelected(SELECTED_COLOR, categoryColor));
  map.setPaintProperty("shape-lines", "line-width", whenSelected(5, 3));
}
