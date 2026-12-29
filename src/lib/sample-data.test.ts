import { describe, expect, it } from "vitest";
import { DA_NANG_BOUNDS } from "./catalog";
import { generateReports } from "./sample-data";

describe("generateReports", () => {
  const reports = generateReports(200, 2026);

  it("creates the requested count with unique ids", () => {
    expect(reports).toHaveLength(200);
    expect(new Set(reports.map((r) => r.id)).size).toBe(200);
  });

  it("writes [longitude, latitude] positions inside the Da Nang extent", () => {
    const [west, south, east, north] = DA_NANG_BOUNDS;
    for (const { geometry } of reports) {
      const [lng, lat] = geometry.coordinates;
      expect(lng).toBeGreaterThan(west);
      expect(lng).toBeLessThan(east);
      expect(lat).toBeGreaterThan(south);
      expect(lat).toBeLessThan(north);
    }
  });

  it("is deterministic per seed", () => {
    expect(generateReports(200, 2026)).toEqual(reports);
    expect(generateReports(200, 1)).not.toEqual(reports);
  });
});
