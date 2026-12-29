import type { Point } from "geojson";
import type { AppFeature, ReportCategory, ReportStatus } from "./types";

/** Approximate centres of a few residential areas; radius is in degrees. */
const AREAS = [
  { name: "Hải Châu", center: [108.2165, 16.06], radius: 0.0065 },
  { name: "Thanh Khê", center: [108.187, 16.066], radius: 0.005 },
  { name: "An Hải", center: [108.2365, 16.068], radius: 0.005 },
  { name: "Mỹ An", center: [108.2415, 16.045], radius: 0.0045 },
  { name: "Hòa Xuân", center: [108.222, 16.01], radius: 0.007 },
  { name: "Hòa Khánh", center: [108.152, 16.065], radius: 0.008 },
] as const;

const CATEGORY_NAMES: [ReportCategory, string][] = [
  ["ngap", "Ngập nước"],
  ["den-hong", "Đèn đường hỏng"],
  ["o-ga", "Ổ gà"],
];
const STATUSES: ReportStatus[] = ["moi", "dang-xu-ly", "da-xong"];
const DAY_MS = 86_400_000;

/** Seeded random number generator (mulberry32), so the sample data is reproducible. */
function createRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateReports(count: number, seed: number): AppFeature<Point>[] {
  const random = createRandom(seed);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)];

  return Array.from({ length: count }, (_, index) => {
    const area = pick(AREAS);
    const [category, categoryName] = pick(CATEGORY_NAMES);
    // sqrt spreads points evenly over the circle instead of crowding the centre.
    const distance = area.radius * Math.sqrt(random());
    const angle = random() * 2 * Math.PI;
    const number = String(index + 1).padStart(3, "0");

    return {
      type: "Feature",
      id: `report-${number}`,
      geometry: {
        type: "Point",
        coordinates: [
          Number((area.center[0] + distance * Math.cos(angle)).toFixed(6)),
          Number((area.center[1] + distance * Math.sin(angle)).toFixed(6)),
        ],
      },
      properties: {
        name: `${categoryName} ${number}`,
        category,
        status: pick(STATUSES),
        area: area.name,
        reportedAt: new Date(Date.UTC(2026, 9, 1) + Math.floor(random() * 80) * DAY_MS)
          .toISOString()
          .slice(0, 10),
      },
    };
  });
}
