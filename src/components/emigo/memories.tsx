import { useEffect, useMemo, useState } from "react";
import { deleteMemory, listMemories, openMemory } from "@/lib/emigo/server";
import type { MemoryItem } from "@/lib/emigo/types";
import { dayKey } from "@/lib/emigo/time";
import { errText } from "./bits";
import type { Bag } from "./nav";

export function MemoriesScreen({ bag }: { bag: Bag }) {
  const [items, setItems] = useState<MemoryItem[] | null>(null);
  const [day, setDay] = useState("");
  const [open, setOpen] = useState<MemoryItem | null>(null);
  const [error, setError] = useState("");

  function load() {
    void listMemories()
      .then(setItems)
      .catch((caught) => setError(errText(caught)));
  }
  useEffect(load, []);

  const month = useMemo(() => buildMonth(new Date(), items ?? []), [items]);
  if (error) return <p className="text-danger">{error}</p>;
  if (!items) return <p className="text-muted">Loading memories…</p>;
  if (items.length === 0) {
    return (
      <div className="flex min-h-[70dvh] flex-col justify-center">
        <h2 className="text-4xl font-extrabold tracking-tight">No memories yet</h2>
        <p className="mt-3 text-muted">Save a photo from the camera to see it here.</p>
        <button
          type="button"
          onClick={() => bag.go({ name: "camera", mode: "memory" })}
          className="mt-8 flex h-14 w-full items-center justify-center rounded-full bg-cream font-semibold text-cream-fg"
        >
          Open camera
        </button>
        <p className="mt-4 text-sm text-muted">Saving a photo here does not share it.</p>
      </div>
    );
  }
  const shown = items.filter((item) => !day || dayKey(item.createdAt) === day);
  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted">
        {["S", "M", "T", "W", "T", "F", "S"].map((label, index) => (
          <span key={`${label}${index}`}>{label}</span>
        ))}
        {month.cells.map((cell, index) => (
          <button
            key={index}
            type="button"
            disabled={!cell.day}
            onClick={() => cell.iso && setDay(cell.iso === day ? "" : cell.iso)}
            className={`h-10 rounded-full ${cell.iso === day ? "bg-sun text-ink" : ""} ${cell.count ? "font-bold text-fg" : ""}`}
          >
            {cell.day || ""}
          </button>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-1">
        {shown.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              void openMemory({ data: item.id })
                .then(setOpen)
                .catch((caught) => bag.say(errText(caught)));
            }}
          >
            <img src={item.thumbData} alt={item.caption || "Private memory"} className="aspect-square w-full rounded-xl object-cover" />
          </button>
        ))}
      </div>
      {open?.imageData ? (
        <div className="mt-4">
          <img src={open.imageData} alt={open.caption || "Private memory"} className="w-full rounded-card" />
          {open.caption ? <p className="mt-2">{open.caption}</p> : null}
          <button
            type="button"
            className="mt-3 text-sm text-danger"
            onClick={() => {
              void deleteMemory({ data: open.id }).then(() => {
                setOpen(null);
                load();
              });
            }}
          >
            Delete memory
          </button>
        </div>
      ) : null}
    </div>
  );
}

function buildMonth(anchor: Date, items: MemoryItem[]) {
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  const first = new Date(year, month, 1).getDay();
  const count = new Date(year, month + 1, 0).getDate();
  const cells: { day: number; iso: string; count: number }[] = [];
  for (let i = 0; i < first; i += 1) cells.push({ day: 0, iso: "", count: 0 });
  for (let day = 1; day <= count; day += 1) {
    const iso = `${year}-${`${month + 1}`.padStart(2, "0")}-${`${day}`.padStart(2, "0")}`;
    cells.push({
      day,
      iso,
      count: items.filter((item) => dayKey(item.createdAt) === iso).length,
    });
  }
  return { cells };
}
