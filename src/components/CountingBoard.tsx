import { useState } from "react";
import { Pics } from "./Pics";
import type { Lang } from "../lib/lesson/material";

// Restrict interaction to strips of repeated pictograms. Provider prose stays readable.
// Graphemes keep joined emoji ("👩‍🏫") as one object.
const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;
export function countingObjects(visual: string) {
  const glyphs = segmenter
    ? [...segmenter.segment(visual)].map((s) => s.segment)
    : (visual.match(/\p{Extended_Pictographic}\uFE0F?/gu) ?? []);
  return glyphs.length >= 1 &&
    glyphs.length <= 10 &&
    glyphs.join("") === visual &&
    glyphs.every((g) => g === glyphs[0] && /\p{Extended_Pictographic}/u.test(g))
    ? glyphs
    : [];
}
// More than five objects: a frame of rows of five, as on a ten-frame.
export function rowsOfFive<T>(items: T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += 5) rows.push(items.slice(i, i + 5));
  return rows;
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
      <div className={objects.length > 5 ? "counters frame" : "counters"}>
        {rowsOfFive(objects.map((symbol, i) => ({ symbol, i }))).map((row, r) => (
          <div className="counter-row" key={r}>
            {row.map(({ symbol, i }) => (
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
                <span aria-hidden="true"><Pics text={symbol} big /></span>
                <strong aria-hidden="true">
                  {selected.includes(i) ? "✓" : ""}
                </strong>
              </button>
            ))}
          </div>
        ))}
      </div>
      <output aria-live="polite">
        {kk ? "Белгіленді" : "Отмечено"}: {selected.length}
      </output>
    </fieldset>
  );
}
