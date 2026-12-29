"use client";

import type { Geometry, Point, Polygon } from "geojson";
import {
  type GeoJSONSource,
  Map as MapLibreMap,
  type MapMouseEvent,
  NavigationControl,
  ScaleControl,
  setWorkerUrl,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type { TerraDraw } from "terra-draw";
import { DA_NANG_BOUNDS } from "@/lib/catalog";
import { createDraw, type EditorMode, startEditing } from "@/lib/draw";
import { getFocusTarget } from "@/lib/focus";
import {
  addFeatureLayers,
  CLUSTER_LAYER,
  CLUSTER_MAX_ZOOM,
  FEATURE_LAYERS,
  highlightSelected,
  POINT_SOURCE,
  setFilterArea,
  setMapFeatures,
  setVietnameseLabels,
} from "@/lib/map-layers";
import type { AppFeature } from "@/lib/types";

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";

setWorkerUrl(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/maplibre/maplibre-gl-worker.mjs`);

interface MapViewProps {
  features: AppFeature[];
  selectedId: string | null;
  filterArea: Polygon | null;
  mode: EditorMode;
  /** Geometry to fly to. Each request is a new object, so clicking the same row again still flies. */
  focus: { geometry: Geometry } | null;
  onSelect: (id: string | null) => void;
  /** A new shape has been drawn. */
  onDrawn: (geometry: Geometry) => void;
  /** The shape being edited has changed (not saved yet). */
  onEditChange: (geometry: Geometry) => void;
}

interface MapTools {
  map: MapLibreMap;
  draw: TerraDraw;
}

export default function MapView(props: MapViewProps) {
  const { features, selectedId, filterArea, mode, focus } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const [tools, setTools] = useState<MapTools | null>(null);
  // The click that finishes a drawing must not also select the feature underneath.
  const ignoreClickRef = useRef(false);

  // Create the map once. MapLibre owns the canvas; React only keeps the container.
  useEffect(() => {
    if (!containerRef.current) return;
    const map = new MapLibreMap({
      container: containerRef.current,
      style: STYLE_URL,
      center: [108.2, 16.045],
      zoom: 11.6,
      maxBounds: DA_NANG_BOUNDS,
    });
    let draw: TerraDraw | null = null;
    map.addControl(new NavigationControl(), "top-right");
    map.addControl(new ScaleControl(), "bottom-right");
    map.on("load", () => {
      setVietnameseLabels(map);
      addFeatureLayers(map);
      draw = createDraw(map);
      draw.start();
      setTools({ map, draw });
    });
    return () => {
      setTools(null);
      draw?.stop();
      map.remove();
    };
  }, []);

  // Terra Draw renders the feature being edited, so hide the original meanwhile.
  const editingId = mode.type === "edit" ? mode.id : null;
  const visible = useMemo(
    () => (editingId ? features.filter((f) => f.id !== editingId) : features),
    [features, editingId],
  );

  // When data changes, update the source instead of recreating the map.
  useEffect(() => {
    if (tools) setMapFeatures(tools.map, visible);
  }, [tools, visible]);

  useEffect(() => {
    if (tools) highlightSelected(tools.map, selectedId);
  }, [tools, selectedId]);

  useEffect(() => {
    if (tools) setFilterArea(tools.map, filterArea);
  }, [tools, filterArea]);

  useEffect(() => {
    const target = focus && getFocusTarget(focus.geometry);
    if (!tools || !target) return;
    const { map } = tools;
    if (target.type === "center") {
      // Past the clustering zoom every point is guaranteed to show on its own.
      map.flyTo({ center: target.center, zoom: Math.max(map.getZoom(), CLUSTER_MAX_ZOOM + 1) });
    } else {
      map.fitBounds(target.bounds, { padding: 80, maxZoom: 17 });
    }
  }, [tools, focus]);

  const { onDrawn, onEditChange, onSelect } = props;

  // Drawing and editing.
  useEffect(() => {
    if (!tools || mode.type === "idle") return;
    const { draw } = tools;

    if (mode.type === "draw") {
      const handleFinish = (id: string | number) => {
        const geometry = draw.getSnapshotFeature(id)?.geometry;
        if (!geometry) return;
        ignoreClickRef.current = true;
        onDrawn(geometry);
      };
      draw.setMode(mode.shape);
      draw.on("finish", handleFinish);
      return () => {
        draw.off("finish", handleFinish);
        if (draw.enabled) {
          draw.setMode("static");
          draw.clear();
        }
      };
    }

    const { id, geometry } = mode;
    const handleChange = (ids: (string | number)[]) => {
      if (!ids.includes(id)) return;
      const current = draw.getSnapshotFeature(id)?.geometry;
      if (current) onEditChange(current);
    };
    startEditing(draw, id, geometry);
    draw.on("change", handleChange);
    return () => {
      draw.off("change", handleChange);
      if (draw.enabled) {
        draw.setMode("static");
        draw.clear();
      }
    };
  }, [tools, mode, onDrawn, onEditChange]);

  // Click selection only works while not drawing or editing.
  const isIdle = mode.type === "idle";
  useEffect(() => {
    if (!tools || !isIdle) return;
    const { map } = tools;
    const layers = [CLUSTER_LAYER, ...FEATURE_LAYERS];

    const handleMouseDown = () => {
      ignoreClickRef.current = false;
    };
    const handleClick = async (event: MapMouseEvent) => {
      if (ignoreClickRef.current) return;
      const [hit] = map.queryRenderedFeatures(event.point, { layers });
      if (!hit) return onSelect(null);
      if (hit.layer.id !== CLUSTER_LAYER) return onSelect(String(hit.properties._id));

      // Ask the worker for the lowest zoom at which this cluster splits.
      const source = map.getSource<GeoJSONSource>(POINT_SOURCE);
      const zoom = await source?.getClusterExpansionZoom(hit.properties.cluster_id);
      if (zoom === undefined) return;
      const [lng, lat] = (hit.geometry as Point).coordinates;
      map.easeTo({ center: [lng, lat], zoom });
    };
    const handleMouseMove = (event: MapMouseEvent) => {
      const isOver = map.queryRenderedFeatures(event.point, { layers }).length > 0;
      map.getCanvas().style.cursor = isOver ? "pointer" : "";
    };

    map.on("mousedown", handleMouseDown);
    map.on("click", handleClick);
    map.on("mousemove", handleMouseMove);
    return () => {
      map.off("mousedown", handleMouseDown);
      map.off("click", handleClick);
      map.off("mousemove", handleMouseMove);
    };
  }, [tools, isIdle, onSelect]);

  return <div ref={containerRef} className="h-full w-full" />;
}
