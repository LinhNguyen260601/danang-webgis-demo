import { writeFileSync } from "node:fs";
import { generateReports } from "../src/lib/sample-data.ts";

const collection = {
  type: "FeatureCollection",
  note: "Synthetic data generated for this demo. Not real reports.",
  features: generateReports(200, 2026),
};

writeFileSync(
  new URL("../public/data/reports.geojson", import.meta.url),
  JSON.stringify(collection, null, 2) + "\n",
);
