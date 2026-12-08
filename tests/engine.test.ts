import { describe, expect, it } from "vitest";
import { adapt } from "../src/lib/adaptation/engine";
import type { Mark, Profile } from "../src/lib/adaptation/types";

const p: Profile = {
  code: "A-07",
  reading: "WORDS",
  attentionMinutes: 8,
  visualSupport: true,
  answerFormat: "SAY",
  quietSound: true,
  calmColors: true,
  interestTheme: "ANIMALS",
  language: "kk",
};
const marks = (...results: Mark["outcome"][]): Mark[] =>
  results.map((outcome, i) => ({
    studentCode: p.code,
    skill: "COUNT",
    sequence: 1,
    position: i + 1,
    outcome,
  }));
const hard = marks("UNCOMPLETED", "UNCOMPLETED");
const run = (history: Mark[]) => adapt(p, "COUNT", history);

describe("adapt", () => {
  it("maps the complete starting profile", () => {
    expect(run([])).toEqual({
      params: {
        maxSentenceWords: 6,
        stepsPerTask: 3,
        tasksPerLesson: 4,
        answerFormat: "SAY",
        usePictograms: true,
        fontScale: 1.35,
        interestTheme: "ANIMALS",
        hintLevel: 1,
      },
      decisions: [],
    });
  });
  it.each([
    [1, 3],
    [5, 3],
    [6, 4],
    [11, 4],
    [12, 5],
    [120, 5],
  ])("attention %i gives %i tasks", (attentionMinutes, n) => {
    expect(
      adapt({ ...p, attentionMinutes }, "COUNT", []).params.tasksPerLesson,
    ).toBe(n);
  });
  it.each([0, 121, 1.5, NaN])(
    "rejects invalid attention %s",
    (attentionMinutes) => {
      expect(() => adapt({ ...p, attentionMinutes }, "COUNT", [])).toThrow();
    },
  );
  it("reduces the steps and explains all changes in both languages", () => {
    const { params, decisions } = run(hard);
    expect(params).toMatchObject({
      stepsPerTask: 2,
      hintLevel: 2,
      answerFormat: "CHOOSE",
    });
    expect(decisions).toHaveLength(1);
    expect(decisions[0].changes.map((c) => c.field)).toEqual([
      "stepsPerTask",
      "hintLevel",
      "answerFormat",
    ]);
    expect(decisions[0].explanation.kk).toContain("Қадам саны: 3 → 2");
    expect(decisions[0].explanation.ru).toContain("Шагов в задании: 3 → 2");
  });
  it("restores the preferred format after three independent responses", () => {
    expect(
      run(marks("UNCOMPLETED", "UNCOMPLETED", "ALONE", "ALONE", "ALONE"))
        .params,
    ).toEqual(run([]).params);
  });
  it("a hint breaks both streaks", () => {
    expect(
      run(
        marks(
          "ALONE",
          "ALONE",
          "WITH_HINT",
          "ALONE",
          "UNCOMPLETED",
          "WITH_HINT",
          "UNCOMPLETED",
        ),
      ).decisions,
    ).toEqual([]);
  });
  it("separates students and skills", () => {
    expect(
      run([
        hard[0],
        { ...hard[1], skill: "READ" },
        { ...hard[1], studentCode: "B-12" },
      ]),
    ).toEqual(run([]));
  });
  it("replays across lessons in stable order without modifying history", () => {
    const rows = [{ ...hard[1], sequence: 2, position: 1 }, hard[0]];
    expect(run(rows)).toEqual(run([...rows].reverse()));
    expect(run(rows).decisions[0].sequence).toBe(2);
    expect(rows[0].sequence).toBe(2);
  });
  it("rejects two ratings for the same task", () => {
    expect(() => run([hard[0], hard[0]])).toThrow("Duplicate");
  });
  it("consumes streaks only once", () => {
    expect(
      run(marks("UNCOMPLETED", "UNCOMPLETED", "UNCOMPLETED")).params
        .stepsPerTask,
    ).toBe(2);
  });
  it("keeps accessibility supports at either difficulty limit", () => {
    const profile: Profile = {
      ...p,
      reading: "NONE",
      visualSupport: false,
      answerFormat: "POINT",
      attentionMinutes: 3,
    };
    for (const result of ["ALONE", "UNCOMPLETED"] as const) {
      const r = adapt(profile, "COUNT", marks(...Array(24).fill(result)));
      expect(r.params).toMatchObject({
        stepsPerTask: 1,
        answerFormat: "POINT",
        fontScale: 1.6,
        usePictograms: true,
      });
      expect(r.decisions).toHaveLength(1);
      expect(r.params.hintLevel).toBe(result === "ALONE" ? 0 : 2);
    }
  });
  it("extends steps only within reading and attention limits", () => {
    for (const [reading, limit] of [
      ["NONE", 1],
      ["SYLLABLES", 2],
      ["WORDS", 3],
      ["TEXT", 4],
    ] as const) {
      const responses = marks(...Array(12).fill("ALONE"));
      expect(
        adapt(
          { ...p, reading },
          "READ",
          responses.map((m) => ({ ...m, skill: "READ" })),
        ).params.stepsPerTask,
      ).toBe(limit);
      expect(
        adapt({ ...p, reading, attentionMinutes: 3 }, "COUNT", responses).params
          .stepsPerTask,
      ).toBe(1);
    }
  });
  it("rejects extra fields at the profile boundary", () => {
    const input = { ...p, fullName: "test" };
    expect(() => adapt(input, "COUNT", [])).toThrow();
  });
});
