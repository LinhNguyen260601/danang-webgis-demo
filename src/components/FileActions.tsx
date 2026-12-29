"use client";

import { type ChangeEvent, useRef } from "react";

interface FileActionsProps {
  count: number;
  /** Disabled while drawing or editing, so unsaved shapes are not missed. */
  disabled: boolean;
  onPick: (file: File) => void;
  onExport: () => void;
}

export function FileActions({ count, disabled, onPick, onExport }: FileActionsProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // so picking the same file again still fires the event
    if (file) onPick(file);
  };

  return (
    <div className="flex gap-2 text-sm">
      <input
        ref={inputRef}
        type="file"
        accept=".geojson,.json,application/geo+json,application/json"
        aria-label="Chọn file GeoJSON"
        className="hidden"
        onChange={handleChange}
      />
      <button
        type="button"
        className="btn"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        Nhập GeoJSON
      </button>
      <button type="button" className="btn" disabled={disabled || count === 0} onClick={onExport}>
        Xuất GeoJSON ({count})
      </button>
    </div>
  );
}
