import type { Map as MapLibreMap } from "maplibre-gl";
import {
  TerraDraw,
  TerraDrawLineStringMode,
  TerraDrawPointMode,
  TerraDrawPolygonMode,
  TerraDrawSelectMode,
  ValidateNotSelfIntersecting,
} from "terra-draw";
import { TerraDrawMapLibreGLAdapter } from "terra-draw-maplibre-gl-adapter";
import { DRAW_PRECISION, type EditableGeometry } from "./editable";

export type DrawShape = "point" | "linestring" | "polygon";

export type EditorMode =
  | { type: "idle" }
  /** purpose "filter": the drawn shape becomes the filter area and is not added to the data. */
  | { type: "draw"; shape: DrawShape; purpose: "feature" | "filter" }
  | { type: "edit"; id: string; geometry: EditableGeometry };

const SHAPE_BY_GEOMETRY = {
  Point: "point",
  LineString: "linestring",
  Polygon: "polygon",
} as const;

export function createDraw(map: MapLibreMap): TerraDraw {
  const vertices = { midpoints: true, draggable: true, deletable: true };
  return new TerraDraw({
    adapter: new TerraDrawMapLibreGLAdapter({ map, coordinatePrecision: DRAW_PRECISION }),
    // The default only accepts UUIDs; existing ids such as "report-001" must be kept too.
    idStrategy: {
      getId: () => crypto.randomUUID(),
      isValidId: (id) => typeof id === "string" && id.length > 0,
    },
    modes: [
      new TerraDrawPointMode(),
      new TerraDrawLineStringMode(),
      new TerraDrawPolygonMode({
        // Validate on finish only, so drawing is never blocked halfway.
        validation: (feature, { updateType }) =>
          updateType === "finish" ? ValidateNotSelfIntersecting(feature) : { valid: true },
      }),
      new TerraDrawSelectMode({
        allowManualSelection: false,
        allowManualDeselection: false,
        keyEvents: null,
        flags: {
          point: { feature: { draggable: true } },
          linestring: { feature: { draggable: true, coordinates: vertices } },
          polygon: {
            feature: {
              draggable: true,
              coordinates: vertices,
              validation: (feature) => ValidateNotSelfIntersecting(feature),
            },
          },
        },
      }),
    ],
  });
}

/** Loads an existing geometry into Terra Draw for editing under its own id. */
export function startEditing(draw: TerraDraw, id: string, geometry: EditableGeometry) {
  draw.setMode("select");
  const [result] = draw.addFeatures([
    { type: "Feature", id, geometry, properties: { mode: SHAPE_BY_GEOMETRY[geometry.type] } },
  ]);
  if (!result?.valid) throw new Error(result?.reason ?? "Hình không hợp lệ");
  draw.selectFeature(id);
}
