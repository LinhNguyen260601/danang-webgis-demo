"use client";

import type { Geometry } from "geojson";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DrawShape, EditorMode } from "@/lib/draw";
import { toEditableGeometry } from "@/lib/editable";
import {
  addFeature,
  removeFeature,
  updateGeometry,
  updateProperties,
} from "@/lib/feature-store";
import {
  type FeatureFilter,
  filterFeatures,
  isFiltering,
  NO_FILTER,
} from "@/lib/filter";
import {
  type ImportResult,
  parseGeoJson,
  serializeGeoJson,
} from "@/lib/geojson-io";
import { formatValue } from "@/lib/labels";
import type { AppFeature, ReportProperties } from "@/lib/types";
import { DrawToolbar } from "./DrawToolbar";
import { FeaturePanel } from "./FeaturePanel";
import { FeatureTable } from "./FeatureTable";
import { FileActions } from "./FileActions";
import { FilterBar } from "./FilterBar";
import { ImportDialog } from "./ImportDialog";
import { Legend } from "./Legend";

// MapLibre needs WebGL and window, so load it in the browser only.
const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <p className="p-4 text-sm">Đang tải bản đồ...</p>,
});

const MAX_FILE_MB = 20;
const IDLE: EditorMode = { type: "idle" };
const NEW_NAMES: Record<string, string> = {
  Point: "Điểm mới",
  LineString: "Đường mới",
  Polygon: "Vùng mới",
};

function createFeature(geometry: Geometry): AppFeature {
  return {
    type: "Feature",
    id: crypto.randomUUID(),
    geometry,
    properties: {
      name: NEW_NAMES[geometry.type] ?? "Đối tượng mới",
      category: "ngap",
      status: "moi",
      area: "Chưa rõ",
      reportedAt: new Date().toISOString().slice(0, 10),
    },
  };
}

export function App() {
  const [features, setFeatures] = useState<AppFeature[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<FeatureFilter>(NO_FILTER);
  const [notice, setNotice] = useState<string | null>(null);
  const [mode, setMode] = useState<EditorMode>(IDLE);
  const [focus, setFocus] = useState<{ geometry: Geometry } | null>(null);
  const [sourceLabel, setSourceLabel] = useState("dữ liệu giả lập");
  const [pendingImport, setPendingImport] = useState<{
    fileName: string;
    result: ImportResult;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The filtered list is always derived from the source data, never stored as its own state.
  const visible = useMemo(
    () => filterFeatures(features, filter),
    [features, filter],
  );
  // Keep the feature being edited in the list even if its new properties no longer match.
  const listed =
    mode.type === "edit"
      ? features.filter((f) => f.id === mode.id || visible.includes(f))
      : visible;
  // Unsaved geometry of the current edit. A ref avoids a React render on every drag event.
  const draftRef = useRef<Geometry | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/data/reports.geojson`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.text();
      })
      .then((text) => setFeatures(parseGeoJson(text).features))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(`Không tải được dữ liệu mẫu: ${String(cause)}`);
      });
    return () => controller.abort();
  }, []);

  /** Selects a changed feature; if the filter hides it, deselect and say so, so it does not look lost. */
  const selectIfVisible = useCallback(
    (feature: AppFeature) => {
      const isVisible = filterFeatures([feature], filter).length > 0;
      setSelectedId(isVisible ? feature.id : null);
      setNotice(
        isVisible
          ? null
          : `Đã lưu "${formatValue(feature.properties.name)}", nhưng bộ lọc đang ẩn nó.`,
      );
    },
    [filter],
  );

  const changeFilter = useCallback(
    (next: FeatureFilter) => {
      setFilter(next);
      setNotice(null);
      const stillVisible = filterFeatures(features, next).some(
        (f) => f.id === selectedId,
      );
      if (!stillVisible) setSelectedId(null);
    },
    [features, selectedId],
  );

  const handleDrawn = useCallback(
    (geometry: Geometry) => {
      if (mode.type !== "draw") return;
      setMode(IDLE);
      if (mode.purpose === "filter") {
        if (geometry.type === "Polygon")
          changeFilter({ ...filter, area: geometry });
        return;
      }
      const feature = createFeature(geometry);
      setFeatures((current) => addFeature(current, feature));
      selectIfVisible(feature);
    },
    [mode, filter, changeFilter, selectIfVisible],
  );

  const handleEditChange = useCallback((geometry: Geometry) => {
    draftRef.current = geometry;
  }, []);

  // Selecting in the table moves the map; selecting on the map does not, as it is already in view.
  const selectFromTable = (feature: AppFeature) => {
    setSelectedId(feature.id);
    setFocus({ geometry: feature.geometry });
  };

  const startDraw = (shape: DrawShape) => {
    setSelectedId(null);
    setNotice(null);
    setMode({ type: "draw", shape, purpose: "feature" });
  };

  const startEdit = (feature: AppFeature) => {
    draftRef.current = null;
    setMode({
      type: "edit",
      id: feature.id,
      geometry: toEditableGeometry(feature.geometry),
    });
  };

  const saveEdit = (feature: AppFeature) => {
    const draft = draftRef.current;
    setMode(IDLE);
    if (draft)
      setFeatures((current) => updateGeometry(current, feature.id, draft));
    selectIfVisible(draft ? { ...feature, geometry: draft } : feature);
  };

  const cancelEdit = (feature: AppFeature) => {
    setMode(IDLE);
    selectIfVisible(feature); // properties may have changed during the edit
  };

  const changeProperties = (
    feature: AppFeature,
    properties: Partial<ReportProperties>,
  ) => {
    setFeatures((current) => updateProperties(current, feature.id, properties));
    // Keep the selection while editing; the filter is checked again on save.
    if (mode.type === "idle") {
      selectIfVisible({
        ...feature,
        properties: { ...feature.properties, ...properties },
      });
    }
  };

  const deleteFeature = (id: string) => {
    setFeatures((current) => removeFeature(current, id));
    setSelectedId(null);
  };

  const pickFile = async (file: File) => {
    setError(null);
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setError(`File lớn hơn ${MAX_FILE_MB} MB. Hãy chia nhỏ file rồi nhập lại.`);
      return;
    }
    try {
      const result = parseGeoJson(await file.text());
      setPendingImport({ fileName: file.name, result });
    } catch (cause) {
      setError(`Không đọc được file: ${String(cause)}`);
    }
  };

  const confirmImport = (fileName: string, imported: AppFeature[]) => {
    setSourceLabel(`từ file ${fileName}`);
    setPendingImport(null);
    setFeatures(imported);
    setFilter(NO_FILTER);
    setSelectedId(null);
    setNotice(null);
    // Fly to the extent of everything just imported.
    const geometries = imported.map((f) => f.geometry);
    setFocus({ geometry: { type: "GeometryCollection", geometries } });
  };

  // Export the source data, so features hidden by the filter are included.
  const exportFile = () => {
    const blob = new Blob([serializeGeoJson(features)], {
      type: "application/geo+json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "phan-anh-ha-tang.geojson";
    link.click();
    URL.revokeObjectURL(url);
  };

  const selected = features.find((f) => f.id === selectedId);

  return (
    <div className="flex h-dvh flex-col">
      <header className="relative flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-neutral-200 px-4 py-3">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h1 className="text-lg font-semibold">Phản ánh hạ tầng Đà Nẵng</h1>
          <p className="text-sm text-neutral-600">
            {isFiltering(filter)
              ? `${visible.length}/${features.length}`
              : features.length}{" "}
            đối tượng, {sourceLabel}
          </p>
        </div>
        <FileActions
          count={features.length}
          disabled={mode.type !== "idle"}
          onPick={pickFile}
          onExport={exportFile}
        />
        {/* Fixed line break, so the bar keeps its height when the cancel button appears. */}
        <div className="hidden basis-full md:block" />
        <DrawToolbar
          mode={mode}
          onDraw={startDraw}
          onCancel={() => setMode(IDLE)}
        />
        <FilterBar
          filter={filter}
          disabled={mode.type !== "idle"}
          onChange={changeFilter}
          onDrawArea={() =>
            setMode({ type: "draw", shape: "polygon", purpose: "filter" })
          }
        />
      </header>
      {error && (
        <p role="alert" className="bg-red-50 px-4 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="flex items-center gap-3 bg-amber-50 px-4 py-2 text-sm text-amber-900"
        >
          {notice}
          <button
            type="button"
            className="btn"
            onClick={() => changeFilter(NO_FILTER)}
          >
            Bỏ lọc
          </button>
        </p>
      )}
      <main className="flex min-h-0 flex-1 flex-col-reverse md:flex-row">
        <section
          aria-label="Bảng thuộc tính"
          className="h-2/5 overflow-auto border-t border-neutral-200 md:h-auto md:w-104 md:shrink-0 md:border-r md:border-t-0"
        >
          <FeatureTable
            features={listed}
            selectedId={selectedId}
            disabled={mode.type !== "idle"}
            onSelect={selectFromTable}
          />
          {isFiltering(filter) && listed.length === 0 && (
            <p className="p-4 text-sm text-neutral-600">
              Không có đối tượng nào khớp bộ lọc.
            </p>
          )}
        </section>
        <div className="relative min-h-0 min-w-0 flex-1">
          <MapView
            features={listed}
            selectedId={selectedId}
            mode={mode}
            focus={focus}
            filterArea={filter.area}
            onSelect={setSelectedId}
            onDrawn={handleDrawn}
            onEditChange={handleEditChange}
          />
          <Legend />
          {selected && (
            <FeaturePanel
              key={selected.id}
              feature={selected}
              isEditing={mode.type === "edit"}
              onChange={(properties) => changeProperties(selected, properties)}
              onEdit={() => startEdit(selected)}
              onSaveEdit={() => saveEdit(selected)}
              onCancelEdit={() => cancelEdit(selected)}
              onDelete={() => deleteFeature(selected.id)}
            />
          )}
        </div>
      </main>
      {pendingImport && (
        <ImportDialog
          fileName={pendingImport.fileName}
          result={pendingImport.result}
          currentCount={features.length}
          onConfirm={() =>
            confirmImport(pendingImport.fileName, pendingImport.result.features)
          }
          onClose={() => setPendingImport(null)}
        />
      )}
    </div>
  );
}
