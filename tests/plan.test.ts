// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { nextSchoolDay, savePlan, plans, setPlanDate, removePlan, keepPlansOf, dayLabel } from "../src/lib/plan";

afterEach(() => localStorage.clear());

it("plans the next lesson on the next school day, skipping the weekend", () => {
  expect(nextSchoolDay(new Date(2026, 11, 10))).toBe("2026-12-11"); // Thu → Fri
  expect(nextSchoolDay(new Date(2026, 11, 11))).toBe("2026-12-14"); // Fri → Mon
  expect(nextSchoolDay(new Date(2026, 11, 13))).toBe("2026-12-14"); // Sun → Mon
});

it("keeps one plan per student, earliest day first; the day can be moved", () => {
  savePlan({ code: "D-02", skill: "COUNT", topic: "Алмаларды санау", date: "2026-12-15", after: "a" });
  savePlan({ code: "D-01", skill: "EMOTION", topic: "Қуаныш", date: "2026-12-14", after: "b" });
  savePlan({ code: "D-01", skill: "EMOTION", topic: "Қуаныш пен мұң", date: "2026-12-14", after: "c" });
  expect(plans().map((p) => p.code)).toEqual(["D-01", "D-02"]);
  expect(plans()[0].topic).toBe("Қуаныш пен мұң");
  setPlanDate("D-02", "2026-12-12");
  setPlanDate("D-02", "not a date");
  expect(plans()[0]).toMatchObject({ code: "D-02", date: "2026-12-12" });
  removePlan("D-02");
  keepPlansOf([]);
  expect(plans()).toEqual([]);
});

it("names the day for the teacher", () => {
  const now = new Date(2026, 11, 11);
  expect(dayLabel("2026-12-11", "kk", now)).toBe("11.12 · бүгін");
  expect(dayLabel("2026-12-12", "ru", now)).toBe("12.12 · завтра");
  expect(dayLabel("2026-12-14", "kk", now)).toBe("14.12 · дүйсенбі");
});
