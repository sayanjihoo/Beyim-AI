// @vitest-environment jsdom
// 2.3: the teacher decides on each change, the student's journal, the parent's answer from home.
import React from "react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { render, screen, cleanup, fireEvent, within } from "@testing-library/react";
import { adapt } from "../src/lib/adaptation/engine";
import { profiles } from "../src/lib/fixtures";
import { start, finish, decide, recordHome, journal, setNote, homeToken } from "../src/lib/client";
import { App } from "../src/components/App";
import type { Mark } from "../src/lib/adaptation/types";

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    value: () => ({
      createImageData: () => ({ data: new Uint8ClampedArray(208 * 208 * 4) }),
      putImageData() {},
      clearRect() {},
    }),
  });
  HTMLCanvasElement.prototype.toDataURL = () => "data:image/png;base64,test";
});
afterEach(() => {
  cleanup();
  location.hash = "";
  localStorage.clear();
});

const A07 = profiles[0];
let n = 0;
const uuid = () => "00000000-0000-4000-8000-" + String(++n).padStart(12, "0");
async function lessonWith(marks: Mark["outcome"][]) {
  const l = await start(true, { code: "A-07", skill: "COUNT", topic: "Алмаларды санау", language: "kk", mode: "demo", requestId: uuid() });
  const r = await finish(true, { id: l.id, marks: marks.slice(0, l.material.tasks.length) });
  return { l, r };
}

describe("engine: a declined change is shown but not applied", () => {
  const history: Mark[] = [1, 2, 3].map((position) => ({ studentCode: "A-07", skill: "COUNT", sequence: 5, position, outcome: "ALONE" }));
  it("keeps the parameters and marks the decision", () => {
    const plain = adapt(A07, "COUNT", history);
    expect(plain.decisions[0].rule).toBe("harder");
    const d = plain.decisions[0];
    const vetoed = adapt(A07, "COUNT", history, [{ studentCode: "A-07", skill: "COUNT", sequence: d.sequence, position: d.position, rule: d.rule }]);
    expect(vetoed.decisions[0].vetoed).toBe(true);
    expect(vetoed.params.stepsPerTask).toBe(adapt(A07, "COUNT", []).params.stepsPerTask);
    // A veto for another student or skill changes nothing.
    expect(adapt(A07, "COUNT", history, [{ studentCode: "B-12", skill: "COUNT", sequence: 5, position: 3, rule: "harder" }]).params).toEqual(plain.params);
    expect(adapt(A07, "COUNT", history, [{ studentCode: "A-07", skill: "READ", sequence: 5, position: 3, rule: "harder" }]).params).toEqual(plain.params);
  });
});

describe("client: decide, journal, answer from home", () => {
  it("a declined change carries into the next lesson and can be accepted again", async () => {
    const { l, r } = await lessonWith(["ALONE", "ALONE", "ALONE", "ALONE"]);
    const d = r.decisions.find((x) => x.rule === "harder")!;
    expect(d).toBeTruthy();
    const declined = await decide(true, l.id, d, false);
    expect(declined.decisions.find((x) => x.rule === "harder")!.vetoed).toBe(true);
    expect(declined.params.stepsPerTask).toBe(l.params.stepsPerTask);
    const again = await decide(true, l.id, d, true);
    expect(again.params).toEqual(r.params);
    await decide(true, l.id, d, false);
    const next = await start(true, { code: "A-07", skill: "COUNT", topic: "Алмаларды санау", language: "kk", mode: "demo", requestId: uuid() });
    expect(next.params.stepsPerTask).toBe(l.params.stepsPerTask);
    // Once the next lesson exists, the decision is fixed, like the marks.
    await expect(decide(true, l.id, d, true)).rejects.toThrow("409");
  });

  it("new marks clear earlier decisions of that lesson", async () => {
    const { l, r } = await lessonWith(["ALONE", "ALONE", "ALONE", "ALONE"]);
    await decide(true, l.id, r.decisions[0], false);
    const corrected = await finish(true, { id: l.id, marks: ["ALONE", "ALONE", "ALONE", "WITH_HINT"] });
    expect(corrected.decisions.every((x) => !x.vetoed)).toBe(true);
  });

  it("files the parent's WhatsApp answer by its code and shows it in the journal", async () => {
    const { l, r } = await lessonWith(["ALONE", "WITH_HINT", "ALONE", "ALONE"]);
    expect(r.token).toBe(homeToken(l.id));
    expect(() => recordHome("Сәлеметсіз бе")).toThrow("no-code");
    expect(() => recordHome("Бейім · H-ABCDEF шықты ✅")).toThrow("unknown");
    expect(() => recordHome("Бейім · H-" + r.token)).toThrow("no-outcome");
    // Typed by hand: a negation is the hard case, not "done".
    expect(recordHome("H-" + r.token + " не получилось").outcome).toBe("HARD");
    expect(recordHome("H-" + r.token + " шықпады").outcome).toBe("HARD");
    expect(recordHome("H-" + r.token + " получилось!").outcome).toBe("DONE");
    // the code retyped on a Cyrillic keyboard: Н, А, В, С, Е look like Latin letters
    const cyr = r.token!.replace(/[ABCE]/g, (c) => ({ A: "А", B: "В", C: "С", E: "Е" })[c as "A"]);
    expect(recordHome("Н-" + cyr + " шықты").outcome).toBe("DONE");
    expect(recordHome("Бейім · үй жаттығуы: қиын болды ⚠️ · H-" + r.token)).toEqual({ code: "A-07", skill: "COUNT", outcome: "HARD" });
    const [latest] = journal("A-07");
    expect(latest.id).toBe(l.id);
    expect(latest.home?.outcome).toBe("HARD");
    expect(latest.topic).toBe("Алмаларды санау");
    expect(latest.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("the journal keeps the demo story and the teacher's notes, without diagnoses or phones", async () => {
    const before = journal("A-07");
    expect(before).toHaveLength(1);
    expect(before[0].id).toBeNull();
    expect(before[0].decisions[0].rule).toBe("easier");
    const { l } = await lessonWith(["ALONE", "ALONE", "ALONE", "ALONE"]);
    setNote(l.id, "Санағанда саусағымен көрсетті.");
    expect(journal("A-07")[0].note).toBe("Санағанда саусағымен көрсетті.");
    expect(() => setNote(l.id, "Диагноз: ...")).toThrow("unsafe");
    expect(() => setNote(l.id, "Анасының телефоны 8 777 123 45 67")).toThrow("unsafe");
    setNote(l.id, "  ");
    expect(journal("A-07")[0].note).toBeNull();
  });
});

describe("screens", () => {
  it("the teacher declines a change on the result screen; the diff disappears", async () => {
    render(<App offline />);
    fireEvent.change(await screen.findByLabelText("Оқушы"), { target: { value: "A-07" } });
    fireEvent.change(screen.getByLabelText("Тақырып және мақсат"), { target: { value: "Алмаларды санау" } });
    fireEvent.click(screen.getByRole("button", { name: "Бейімдеу" }));
    fireEvent.click(await screen.findByRole("button", { name: "Оқушы режимін ашу" }));
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole("button", { name: i === 3 ? "Аяқтау" : "Келесі" }));
    for (const field of screen.getAllByRole("group")) fireEvent.click(within(field).getByRole("button", { name: "Өздігінен" }));
    fireEvent.click(screen.getByRole("button", { name: "Нәтижені сақтау" }));
    const decline = await screen.findByRole("button", { name: "Өзгертпеу" });
    expect(screen.getByRole("list", { name: "Өзгерістер" })).toBeTruthy();
    fireEvent.click(decline);
    await screen.findByText("Сіз бұл өзгерісті қабылдамадыңыз: келесі сабақта бұрынғыдай қалады.");
    expect(screen.queryByRole("list", { name: "Өзгерістер" })).toBeNull();
    expect(screen.getByRole("button", { name: "Өзгертпеу" }).getAttribute("aria-pressed")).toBe("true");
    // The parent link carries the lesson code for the answer from home.
    const link = screen.getByRole("link", { name: "Карточканы ашу" }).getAttribute("href")!;
    expect(link).toMatch(/#home\/COUNT\/apple\/kk\/h-[0-9A-F]{6}$/);
  });

  it("the parent card offers two answers that go to WhatsApp with the code", async () => {
    location.hash = "home/COUNT/apple/ru/h-1A2B3C";
    render(<App offline />);
    const done = await screen.findByRole("link", { name: "✅ Получилось" });
    expect(decodeURIComponent(done.getAttribute("href")!)).toContain("получилось ✅ · H-1A2B3C");
    expect(decodeURIComponent(screen.getByRole("link", { name: "⚠️ Было трудно" }).getAttribute("href")!)).toContain("H-1A2B3C");
    cleanup();
    location.hash = "home/COUNT/apple/ru";
    render(<App offline />);
    await screen.findByText("Посчитай два яблока.");
    expect(screen.queryByRole("link", { name: "✅ Получилось" })).toBeNull();
  });

  it("the teacher pastes the parent's message and finds it in the student's journal", async () => {
    const { r } = await lessonWith(["ALONE", "ALONE", "WITH_HINT", "ALONE"]);
    render(<App offline />);
    fireEvent.click(await screen.findByRole("button", { name: "Оқушылар" }));
    fireEvent.change(await screen.findByLabelText(/WhatsApp-та жіберген хабарламаны/), {
      target: { value: "Бейім · үй жаттығуы: шықты ✅ · H-" + r.token },
    });
    fireEvent.click(screen.getByRole("button", { name: "Журналға жазу" }));
    await screen.findByText(/Журналға жазылды: оқушы A-07/);
    fireEvent.click(screen.getByRole("button", { name: "Журнал A-07" }));
    await screen.findByRole("heading", { name: "Журнал · Оқушы A-07" });
    expect(screen.getByText("✅ шықты")).toBeTruthy();
    expect(screen.getByText("Демо-тарих · Онға дейін санау")).toBeTruthy();
  });
});

describe("QA 9.12", () => {
  it("Russian plural for the number of lessons", async () => {
    const { ruLessons } = await import("../src/components/Students");
    expect([1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 111].map(ruLessons)).toEqual([
      "занятие", "занятия", "занятия", "занятий", "занятий", "занятий", "занятий", "занятие", "занятия", "занятий", "занятие", "занятий",
    ]);
  });
});
