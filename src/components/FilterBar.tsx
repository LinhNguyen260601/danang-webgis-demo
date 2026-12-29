import { CATEGORIES, STATUSES } from "@/lib/catalog";
import { type FeatureFilter, isFiltering, NO_FILTER } from "@/lib/filter";
import type { ReportCategory, ReportStatus } from "@/lib/types";

interface FilterBarProps {
  filter: FeatureFilter;
  /** Disabled while drawing or editing. */
  disabled: boolean;
  onChange: (filter: FeatureFilter) => void;
  onDrawArea: () => void;
}

export function FilterBar({ filter, disabled, onChange, onDrawArea }: FilterBarProps) {
  return (
    <fieldset disabled={disabled} className="flex flex-wrap items-center gap-2 text-sm">
      <legend className="sr-only">Bộ lọc</legend>
      <select
        aria-label="Lọc theo loại"
        className="btn"
        value={filter.category ?? ""}
        onChange={(e) =>
          onChange({ ...filter, category: (e.target.value || null) as ReportCategory | null })
        }
      >
        <option value="">Mọi loại</option>
        {Object.entries(CATEGORIES).map(([value, { label }]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
      <select
        aria-label="Lọc theo trạng thái"
        className="btn"
        value={filter.status ?? ""}
        onChange={(e) =>
          onChange({ ...filter, status: (e.target.value || null) as ReportStatus | null })
        }
      >
        <option value="">Mọi trạng thái</option>
        {Object.entries(STATUSES).map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
      <button type="button" className="btn" onClick={onDrawArea}>
        {filter.area ? "Khoanh lại vùng" : "Khoanh vùng lọc"}
      </button>
      {isFiltering(filter) && (
        <button type="button" className="btn" onClick={() => onChange(NO_FILTER)}>
          Bỏ lọc
        </button>
      )}
    </fieldset>
  );
}
