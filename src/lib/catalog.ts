import type { ReportCategory, ReportStatus } from "./types";

export const CATEGORIES: Record<ReportCategory, { label: string; color: string }> = {
  ngap: { label: "Ngập nước", color: "#2563eb" },
  "den-hong": { label: "Đèn đường hỏng", color: "#d97706" },
  "o-ga": { label: "Ổ gà", color: "#be185d" },
};

export const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  Object.entries(CATEGORIES).map(([value, { label }]) => [value, label]),
);

export const STATUSES: Record<ReportStatus, string> = {
  moi: "Mới",
  "dang-xu-ly": "Đang xử lý",
  "da-xong": "Đã xong",
};

/** Central Da Nang extent: [west, south, east, north] in longitude/latitude. */
export const DA_NANG_BOUNDS: [number, number, number, number] = [107.95, 15.92, 108.4, 16.2];
