"use client";

import { useEffect, useRef } from "react";
import { CATEGORY_LABELS, STATUSES } from "@/lib/catalog";
import { formatValue, labelOf } from "@/lib/labels";
import type { AppFeature } from "@/lib/types";

interface FeatureTableProps {
  features: AppFeature[];
  selectedId: string | null;
  /** Disables selection while drawing or editing. */
  disabled: boolean;
  onSelect: (feature: AppFeature) => void;
}

export function FeatureTable({ features, selectedId, disabled, onSelect }: FeatureTableProps) {
  const selectedRowRef = useRef<HTMLTableRowElement>(null);

  // Selecting on the map scrolls the table to the row. "nearest" skips rows already in view.
  useEffect(() => {
    if (selectedId) selectedRowRef.current?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  return (
    <table className="w-full text-left text-sm">
      <thead className="sticky top-0 bg-neutral-100">
        <tr>
          <th scope="col" className="px-3 py-2 font-semibold">Tên</th>
          <th scope="col" className="px-3 py-2 font-semibold">Loại</th>
          <th scope="col" className="px-3 py-2 font-semibold">Trạng thái</th>
          <th scope="col" className="px-3 py-2 font-semibold">Khu vực</th>
        </tr>
      </thead>
      <tbody>
        {features.map((feature) => {
          const { name, category, status, area } = feature.properties;
          const isSelected = feature.id === selectedId;
          return (
            <tr
              key={feature.id}
              ref={isSelected ? selectedRowRef : undefined}
              onClick={disabled ? undefined : () => onSelect(feature)}
              className={`scroll-mt-10 border-b border-neutral-200 ${
                isSelected ? "bg-teal-100" : disabled ? "" : "cursor-pointer hover:bg-neutral-50"
              }`}
            >
              <td className="px-3 py-2">
                {/* A button makes rows keyboard-selectable; mouse clicks work on the whole row. */}
                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={isSelected}
                  className="text-left"
                >
                  {formatValue(name)}
                </button>
              </td>
              <td className="px-3 py-2">{labelOf(CATEGORY_LABELS, category)}</td>
              <td className="px-3 py-2">{labelOf(STATUSES, status)}</td>
              <td className="px-3 py-2">{formatValue(area)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
