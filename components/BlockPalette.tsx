"use client";

import { useGameStore } from "@/lib/storage";

const COLORS: Record<number, string> = {
  1: "#7cfc00", // grass
  2: "#a0522d", // dirt
  3: "#808080", // stone
  4: "#B5651D", // wood
  5: "#b22222" // brick
};

const NAMES: Record<number, string> = {
  1: "Grass",
  2: "Dirt",
  3: "Stone",
  4: "Wood",
  5: "Brick"
};

export function BlockPalette() {
  const [selected, setSelected] = useGameStore((s) => [s.selectedBlock, s.setSelectedBlock]);

  return (
    <div className="palette" role="group" aria-label="Block palette">
      {([1, 2, 3, 4, 5] as const).map((id) => (
        <button
          key={id}
          className={selected === id ? "active" : ""}
          title={NAMES[id]}
          aria-pressed={selected === id}
          style={{ background: COLORS[id] }}
          onClick={() => setSelected(id)}
        />
      ))}
    </div>
  );
}
