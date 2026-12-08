import { useState } from "react";
import type { Lang } from "../lib/lesson/material";

// Restrict interaction to strips of repeated pictograms. Provider prose stays readable.
export function countingObjects(visual: string) {
  const glyphs = visual.match(/\p{Extended_Pictographic}\uFE0F?/gu) ?? [];
  return glyphs.length >= 1 &&
    glyphs.length <= 10 &&
    glyphs.join("") === visual &&
    glyphs.every((g) => g === glyphs[0])
    ? glyphs
    : [];
}
export function CountingBoard({
  objects,
  lang,
}: {
  objects: string[];
  lang: Lang;
}) {
  const [selected, set] = useState<number[]>([]);
  const kk = lang === "kk";
  return (
    <fieldset className="count-board">
      <legend>
        {kk ? "Санаған затыңды белгіле" : "Отметь предметы при счёте"}
      </legend>
      <div className="counters">
        {objects.map((symbol, i) => (
          <button
            type="button"
            key={i}
            aria-label={(kk ? "Зат " : "Предмет ") + (i + 1)}
            aria-pressed={selected.includes(i)}
            onClick={() =>
              set((previous) =>
                previous.includes(i)
                  ? previous.filter((x) => x !== i)
                  : [...previous, i],
              )
            }
          >
            <span aria-hidden="true">{symbol}</span>
            <strong aria-hidden="true">
              {selected.includes(i) ? "✓" : ""}
            </strong>
          </button>
        ))}
      </div>
      <output aria-live="polite">
        {kk ? "Белгіленді" : "Отмечено"}: {selected.length}
      </output>
    </fieldset>
  );
}
