/** Formats any property value, since imported files may contain unexpected types. */
export function formatValue(value: unknown): string {
  if (value === undefined || value === null || value === "") return "(trống)";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

/** Returns the display label for a known value, otherwise the value itself. */
export function labelOf(labels: Record<string, string>, value: unknown): string {
  return typeof value === "string" && Object.hasOwn(labels, value)
    ? labels[value]
    : formatValue(value);
}
