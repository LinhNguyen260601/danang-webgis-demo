import { expect, it } from "vitest";
import { formatValue, labelOf } from "./labels";

it.each([
  [undefined, "(trống)"],
  [null, "(trống)"],
  ["", "(trống)"],
  [0, "0"],
  [{ a: 1 }, '{"a":1}'],
])("formatValue shows %j as %s", (value, text) => {
  expect(formatValue(value)).toBe(text);
});

it("labelOf maps known codes to labels and keeps unknown ones", () => {
  const labels = { moi: "Mới" };
  expect(labelOf(labels, "moi")).toBe("Mới");
  expect(labelOf(labels, "abc")).toBe("abc");
  expect(labelOf(labels, "toString")).toBe("toString");
  expect(labelOf(labels, undefined)).toBe("(trống)");
});
