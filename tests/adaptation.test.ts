import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { adapt, maxTasks, startTasks } from "../src/lib/adaptation/engine";
import { rules } from "../src/lib/adaptation/config";
import type { Mark, Profile } from "../src/lib/adaptation/types";

const p: Profile = {
  code: "A-07",
  reading: "WORDS",
  attentionMinutes: 8, // 4 tasks at start, at most 5
  visualSupport: true,
  answerFormat: "SAY",
  quietSound: true,
  calmColors: true,
  interestTheme: "ANIMALS",
  language: "kk",
};
type O = Mark["outcome"];
const A: O = "ALONE",
  H: O = "WITH_HINT",
  U: O = "UNCOMPLETED";
// lessons(["AAAA", "AHAU"]) → marks for consecutive lessons of one skill.
const lessons = (rows: string[], code = p.code): Mark[] =>
  rows.flatMap((row, s) =>
    [...row].map((c, i) => ({
      studentCode: code,
      skill: "COUNT" as const,
      sequence: s + 1,
      position: i + 1,
      outcome: c === "A" ? A : c === "H" ? H : U,
    })),
  );
const run = (rows: string[], profile = p) =>
  adapt(profile, "COUNT", lessons(rows, profile.code));

describe("all thresholds live in one config marked as a pilot hypothesis", () => {
  it("documents the hypothesis", () => {
    expect(rules.note.toLowerCase()).toContain("гипотеза для пилота");
    expect(readFileSync("src/lib/adaptation/config.ts", "utf8")).toContain(
      "Гипотеза для пилота",
    );
    const engine = readFileSync("src/lib/adaptation/engine.ts", "utf8");
    // No numeric threshold is hard-coded in the engine's rules.
    expect(engine).not.toMatch(/0\.75|0\.25|successes < 3|difficulties < 2/);
  });
});

describe("rule: three hints in a row show the hint at once", () => {
  it("raises the hint level by one and keeps the steps", () => {
    // An unfinished lesson isolates the hint rule from the lesson rules.
    const r = run(["HHH"]);
    expect(r.params.hintLevel).toBe(2);
    expect(r.params.stepsPerTask).toBe(3);
    expect(r.decisions).toHaveLength(1);
    expect(r.decisions[0]).toMatchObject({ rule: "hints", sequence: 1, position: 3 });
    expect(r.decisions[0].changes).toEqual([{ field: "hintLevel", before: 1, after: 2 }]);
    expect(r.decisions[0].explanation.kk).toContain("Қатарынан 3 тапсырма көмекпен орындалды");
    expect(r.decisions[0].explanation.kk).toContain("Көмек деңгейі: 1 → 2.");
    expect(r.decisions[0].explanation.ru).toContain("Подсказка теперь видна сразу, шаги не меняются");
  });
  it("needs three in a row; another mark breaks the series", () => {
    expect(run(["HHAH"]).params.hintLevel).toBe(1);
    expect(run(["HHUH"]).decisions.map((d) => d.rule)).not.toContain("hints");
    // Across lessons the series continues (same skill).
    expect(run(["AAHH", "HAAU"]).decisions.map((d) => d.rule)).toContain("hints");
  });
  it("does nothing more at the highest hint level", () => {
    const r = run(["UUHHH"]);
    expect(r.params.hintLevel).toBe(2);
    expect(r.decisions.map((d) => d.rule)).toEqual(["easier"]);
  });
  it("six hints are two series, still capped at level 2", () => {
    const r = run(["HHHHHH"]);
    expect(r.params.hintLevel).toBe(2);
    expect(r.decisions.filter((d) => d.rule === "hints")).toHaveLength(1);
  });
});

describe("rule: tasks per lesson follow complete lessons", () => {
  it("adds a task after two lessons in a row with at least 75% alone", () => {
    expect(run(["AAAA"]).params.tasksPerLesson).toBe(4);
    const r = run(["AAAH", "AAAH"]); // 75% exactly, twice
    expect(r.params.tasksPerLesson).toBe(5);
    const d = r.decisions.find((d) => d.rule === "moreTasks")!;
    expect(d).toMatchObject({ sequence: 2, position: 4 });
    expect(d.explanation.ru).toContain("2 урока подряд не меньше 75% заданий");
    expect(d.explanation.kk).toContain("Сабақтағы тапсырма саны: 4 → 5.");
  });
  it("needs the two good lessons to be consecutive", () => {
    expect(run(["AAAA", "AAHU", "AAAA"]).params.tasksPerLesson).toBe(4);
    expect(run(["AAAA", "AAHU", "AAAA", "AAAA"]).params.tasksPerLesson).toBe(5);
  });
  it("stays within the attention limit", () => {
    expect(run(["AAAA", "AAAA", "AAAAA", "AAAAA"]).params.tasksPerLesson).toBe(5);
    const c: Profile = { ...p, code: "C-03", attentionMinutes: 14 };
    expect(run(["AAAAA", "AAAAA"], c).params.tasksPerLesson).toBe(5);
    expect(run(["AAAAA", "AAAAA"], c).decisions.map((d) => d.rule)).not.toContain(
      "moreTasks",
    );
  });
  it("removes a task after a lesson with at most 25% alone, never below two", () => {
    const r = run(["AHHU"]); // 25% exactly
    expect(r.params.tasksPerLesson).toBe(3);
    expect(r.decisions.at(-1)).toMatchObject({ rule: "fewerTasks", position: 4 });
    expect(r.decisions.at(-1)!.explanation.ru).toContain(
      "В уроке самостоятельно выполнено 25% заданий или меньше.",
    );
    expect(run(["AHHU", "HHU", "HU", "HU"]).params.tasksPerLesson).toBe(2);
    expect(run(["AHAU"]).params.tasksPerLesson).toBe(4); // 50%: no change
  });
  it("ignores lessons that were not completely marked", () => {
    expect(run(["HU"]).params.tasksPerLesson).toBe(4);
    expect(run(["AAA", "AAA"]).params.tasksPerLesson).toBe(4);
  });
  it("counts the shorter lesson after a reduction as complete", () => {
    const r = run(["UHHU", "AAA", "AAA"]);
    expect(r.decisions.map((d) => d.rule)).toEqual(
      expect.arrayContaining(["fewerTasks", "moreTasks"]),
    );
    expect(r.params.tasksPerLesson).toBe(4);
  });
});

describe("profile boundaries", () => {
  it.each([
    [1, 3, 4],
    [5, 3, 4],
    [6, 4, 5],
    [11, 4, 5],
    [12, 5, 5],
    [120, 5, 5],
  ])("attention %i: start %i, limit %i", (attentionMinutes, start, limit) => {
    expect(startTasks(attentionMinutes)).toBe(start);
    expect(maxTasks(attentionMinutes)).toBe(limit);
    const profile = { ...p, attentionMinutes };
    const good = Array(6).fill("A".repeat(start));
    // Lessons grow by one task at most and stay at the limit.
    const rows = [...good.slice(0, 2), ...Array(4).fill("A".repeat(limit))];
    expect(run(rows, profile).params.tasksPerLesson).toBe(limit);
  });
  it("one-step profiles keep one step while hints and tasks still adapt", () => {
    const b: Profile = { ...p, code: "B-12", reading: "NONE", answerFormat: "POINT", attentionMinutes: 4 };
    const r = run(["HHH", "HHH"], b);
    expect(r.params).toMatchObject({ stepsPerTask: 1, hintLevel: 2, answerFormat: "POINT", tasksPerLesson: 2 });
  });
});

describe("combinations", () => {
  it("a hard lesson triggers the mark rule and the lesson rule with separate reasons", () => {
    const r = run(["AUUU"]);
    expect(r.decisions.map((d) => d.rule)).toEqual(["easier", "fewerTasks"]);
    expect(r.params).toMatchObject({ stepsPerTask: 2, hintLevel: 2, answerFormat: "CHOOSE", tasksPerLesson: 3 });
  });
  it("an excellent pair of lessons raises steps and tasks", () => {
    const r = run(["AAAA", "AAAA"]);
    // Steps are already at the reading limit (3), so the second series changes nothing.
    expect(r.decisions.map((d) => d.rule)).toEqual(["harder", "moreTasks"]);
    expect(r.decisions[0].changes).toEqual([{ field: "hintLevel", before: 1, after: 0 }]);
    expect(r.params).toMatchObject({ stepsPerTask: 3, hintLevel: 0, tasksPerLesson: 5 });
  });
  it("hints then independence: hint shown at once, then lowered again", () => {
    const r = run(["HHH", "AAA"]);
    expect(r.decisions.map((d) => d.rule)).toEqual(["hints", "harder"]);
    expect(r.params.hintLevel).toBe(1);
  });
  it("replays the same decisions whatever the input order", () => {
    const rows = lessons(["AHHH", "AAAA", "UUAH"]);
    expect(adapt(p, "COUNT", [...rows].reverse())).toEqual(adapt(p, "COUNT", rows));
  });
});
