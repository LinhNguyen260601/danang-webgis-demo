import { CATEGORIES } from "@/lib/catalog";

export function Legend() {
  return (
    <div className="absolute left-3 top-3 rounded-md bg-white/95 px-3 py-2 text-sm shadow">
      <h2 className="mb-1 font-semibold">Chú giải</h2>
      <ul className="space-y-1">
        {Object.values(CATEGORIES).map(({ label, color }) => (
          <li key={label} className="flex items-center gap-2">
            <span className="size-3 rounded-full" style={{ backgroundColor: color }} />
            {label}
          </li>
        ))}
        <li className="flex items-center gap-2">
          <span className="size-3 rounded-full bg-teal-700" />
          Cụm nhiều điểm
        </li>
      </ul>
    </div>
  );
}
