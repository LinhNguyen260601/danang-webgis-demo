import type { DrawShape, EditorMode } from "@/lib/draw";

const SHAPES: { shape: DrawShape; label: string; hint: string }[] = [
  { shape: "point", label: "Điểm", hint: "Bấm lên bản đồ để đặt điểm." },
  {
    shape: "linestring",
    label: "Đường",
    hint: "Bấm từng đỉnh, bấm lại đỉnh cuối hoặc nhấn Enter để xong.",
  },
  {
    shape: "polygon",
    label: "Vùng",
    hint: "Bấm từng đỉnh, bấm lại đỉnh đầu hoặc nhấn Enter để xong. Các cạnh không được cắt nhau.",
  },
];

interface DrawToolbarProps {
  mode: EditorMode;
  onDraw: (shape: DrawShape) => void;
  onCancel: () => void;
}

export function DrawToolbar({ mode, onDraw, onCancel }: DrawToolbarProps) {
  const active =
    mode.type === "draw"
      ? SHAPES.find((s) => s.shape === mode.shape)
      : undefined;
  const isFilterArea = mode.type === "draw" && mode.purpose === "filter";
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-neutral-600">Vẽ:</span>
      {SHAPES.map(({ shape, label }) => (
        <button
          key={shape}
          type="button"
          aria-pressed={active?.shape === shape && !isFilterArea}
          disabled={mode.type === "edit"}
          onClick={() => onDraw(shape)}
          className="btn aria-pressed:border-teal-700 aria-pressed:bg-teal-700 aria-pressed:text-white"
        >
          {label}
        </button>
      ))}
      {active && (
        <>
          <button type="button" onClick={onCancel} className="btn">
            Huỷ vẽ
          </button>
          {/* Overlaid on the map: inside the toolbar it would grow the bar and shift the map mid-drawing. */}
          <p className="absolute left-3 right-14 top-full z-10 mt-3 md:left-auto md:w-max md:max-w-152 rounded-md bg-white px-3 py-2 shadow">
            {isFilterArea && "Khoanh vùng cần lọc. "}
            {active.hint}
          </p>
        </>
      )}
    </div>
  );
}
