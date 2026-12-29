"use client";

import { useState } from "react";
import { CATEGORY_LABELS, STATUSES } from "@/lib/catalog";
import { getEditBlocker } from "@/lib/editable";
import { labelOf } from "@/lib/labels";
import type { AppFeature, ReportProperties } from "@/lib/types";

interface PropertySelectProps {
  label: string;
  labels: Record<string, string>;
  value: unknown;
  onChange: (value: string) => void;
}

function PropertySelect({ label, labels, value, onChange }: PropertySelectProps) {
  const isKnown = typeof value === "string" && Object.hasOwn(labels, value);
  return (
    <label>
      {label}
      <select
        className="field"
        value={isKnown ? value : ""}
        onChange={(e) => onChange(e.target.value)}
      >
        {/* Unknown imported value: show it as is and change it only when the user picks another. */}
        {!isKnown && <option value="" disabled>{labelOf(labels, value)}</option>}
        {Object.entries(labels).map(([key, text]) => (
          <option key={key} value={key}>{text}</option>
        ))}
      </select>
    </label>
  );
}

interface FeaturePanelProps {
  feature: AppFeature;
  isEditing: boolean;
  onChange: (properties: Partial<ReportProperties>) => void;
  onEdit: () => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  onDelete: () => void;
}

export function FeaturePanel(props: FeaturePanelProps) {
  const { feature, isEditing, onChange } = props;
  const { name, category, status } = feature.properties;
  const [isConfirming, setIsConfirming] = useState(false);
  const blocker = getEditBlocker(feature.geometry);

  return (
    <section
      aria-label="Đối tượng đang chọn"
      className="absolute bottom-3 left-3 w-72 space-y-3 rounded-md bg-white p-3 text-sm shadow-lg"
    >
      <p className="break-all text-neutral-600">
        {feature.geometry.type}, id: {feature.id}
      </p>
      <label className="block">
        Tên
        <input
          className="field"
          value={typeof name === "string" || typeof name === "number" ? name : ""}
          onChange={(e) => onChange({ name: e.target.value })}
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <PropertySelect
          label="Loại"
          labels={CATEGORY_LABELS}
          value={category}
          onChange={(value) => onChange({ category: value })}
        />
        <PropertySelect
          label="Trạng thái"
          labels={STATUSES}
          value={status}
          onChange={(value) => onChange({ status: value })}
        />
      </div>

      {isEditing ? (
        <>
          <p className="text-neutral-700">
            {feature.geometry.type === "Point"
              ? "Kéo điểm tới vị trí mới."
              : "Kéo đỉnh để sửa, kéo điểm giữa cạnh để thêm đỉnh, bấm chuột phải vào đỉnh để xoá."}
          </p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary" onClick={props.onSaveEdit}>
              Lưu hình
            </button>
            <button type="button" className="btn" onClick={props.onCancelEdit}>Huỷ sửa</button>
          </div>
        </>
      ) : isConfirming ? (
        <div className="flex items-center gap-2">
          <span>Xoá đối tượng này?</span>
          <button type="button" className="btn btn-danger" onClick={props.onDelete}>Xoá</button>
          <button type="button" className="btn" onClick={() => setIsConfirming(false)}>Giữ lại</button>
        </div>
      ) : (
        <div className="flex gap-2">
          <button type="button" className="btn" disabled={blocker !== null} onClick={props.onEdit}>
            Sửa hình
          </button>
          <button type="button" className="btn" onClick={() => setIsConfirming(true)}>Xoá</button>
        </div>
      )}
      {blocker && <p className="text-amber-800">{blocker}</p>}
    </section>
  );
}
