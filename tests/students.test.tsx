// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeAll, expect, it } from "vitest";
import { render, screen, cleanup, fireEvent, within, waitFor } from "@testing-library/react";
import { App } from "../src/components/App";
import {
  allStudents,
  exportBackup,
  importBackup,
  nextCode,
  ownStudents,
  removeStudent,
  resetDemoStory,
  saveStudent,
  blankStudent,
} from "../src/lib/students";
import { setPin } from "../src/lib/pin";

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
  sessionStorage.clear();
});

it("adds an own student, prepares a lesson for them and shows it on their card", async () => {
  render(<App offline />);
  fireEvent.click(await screen.findByRole("button", { name: "Оқушылар" }));
  fireEvent.click(screen.getByRole("button", { name: "Жаңа оқушы қосу" }));
  expect((screen.getByLabelText("Оқушы коды") as HTMLInputElement).value).toBe("D-01");
  fireEvent.click(screen.getByRole("button", { name: "Буындап оқиды" }));
  fireEvent.click(screen.getByRole("button", { name: "5" }));
  fireEvent.click(screen.getByRole("button", { name: "Көрсету" }));
  fireEvent.click(screen.getByRole("button", { name: "Сақтау" }));
  const card = (await screen.findByRole("heading", { name: "Оқушы D-01" })).closest("li")!;
  expect(within(card).getByText("Буындап оқиды")).toBeTruthy();
  expect(within(card).getByText("Сабақ әлі жоқ")).toBeTruthy();
  expect(ownStudents()[0]).toMatchObject({ code: "D-01", reading: "SYLLABLES", attentionMinutes: 5, answerFormat: "POINT" });

  fireEvent.click(within(card).getByRole("button", { name: "Сабақ дайындау" }));
  expect((screen.getByLabelText("Оқушы") as HTMLSelectElement).value).toBe("D-01");
  fireEvent.change(screen.getByLabelText("Тақырып және мақсат"), { target: { value: "Алмаларды санау" } });
  fireEvent.click(screen.getByRole("button", { name: "Бейімдеу" }));
  fireEvent.click(await screen.findByRole("button", { name: "Оқушы режимін ашу" }));
  for (;;) {
    const done = screen.queryByRole("button", { name: "Аяқтау" });
    if (done) {
      fireEvent.click(done);
      break;
    }
    fireEvent.click(screen.getByRole("button", { name: "Келесі" }));
  }
  for (const field of screen.getAllByRole("group"))
    fireEvent.click(within(field).getByRole("button", { name: "Өздігінен" }));
  fireEvent.click(screen.getByRole("button", { name: "Нәтижені сақтау" }));
  await screen.findByRole("heading", { name: "Келесі сабақ" });

  fireEvent.click(screen.getByRole("button", { name: "Оқушылар" }));
  const after = (await screen.findByRole("heading", { name: "Оқушы D-01" })).closest("li")!;
  expect(within(after).getByText(/1 сабақ/)).toBeTruthy();
  // One lesson: the share is a number (bars appear from the second lesson), and the last lesson is listed.
  expect(within(after).getByText("100%")).toBeTruthy();
  expect(within(after).getByText(/Соңғы сабақ/)).toBeTruthy();
  // The class journal lists the past lesson and the next one, already planned and ready.
  const journalBox = screen.getByRole("region", { name: "Сынып журналы" });
  expect(within(journalBox).getAllByText(/Оқушы D-01/).length).toBe(2);
  expect(within(journalBox).getByText("Жоспарланған сабақтар")).toBeTruthy();
  expect(within(journalBox).getByText(/Тақырып: Алмаларды санау/, { selector: ".plans *" })).toBeTruthy();
  // One button: the planned lesson opens with tasks, nothing to type.
  fireEvent.click(within(journalBox).getByRole("button", { name: "Сабақты бастау D-01" }));
  expect(await screen.findByRole("button", { name: "Оқушы режимін ашу" })).toBeTruthy();
  expect(screen.getByText(/Оқушы D-01/, { selector: "p" })).toBeTruthy();
});

it("refuses a taken code and deletes a student only after confirmation", async () => {
  saveStudent({ ...blankStudent("kk"), code: "D-01" });
  render(<App offline />);
  fireEvent.click(await screen.findByRole("button", { name: "Оқушылар" }));
  fireEvent.click(screen.getByRole("button", { name: "Жаңа оқушы қосу" }));
  fireEvent.change(screen.getByLabelText("Оқушы коды"), { target: { value: "d-01" } });
  fireEvent.click(screen.getByRole("button", { name: "Сақтау" }));
  expect(screen.getByRole("alert").textContent).toBe("Бұл код бос емес.");
  fireEvent.change(screen.getByLabelText("Оқушы коды"), { target: { value: "A-07" } });
  fireEvent.click(screen.getByRole("button", { name: "Сақтау" }));
  expect(screen.getByRole("alert").textContent).toMatch(/Демо/);
  fireEvent.click(screen.getByRole("button", { name: "Болдырмау" }));
  fireEvent.click(screen.getByRole("button", { name: "Өшіру D-01" }));
  expect(ownStudents()).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Иә, өшіру" }));
  expect(ownStudents()).toHaveLength(0);
  await waitFor(() => expect(screen.queryByRole("heading", { name: "Оқушы D-01" })).toBeNull());
  // Demo students cannot be edited or deleted.
  expect(screen.queryByRole("button", { name: "Өшіру A-07" })).toBeNull();
});

it("moves own students with their lessons to another device and never the demo ones", () => {
  saveStudent({ ...blankStudent("ru"), code: "D-01" });
  saveStudent({ ...blankStudent("kk"), code: "E-05" });
  localStorage.setItem(
    "qadam.demo.v1",
    JSON.stringify({
      lessons: {},
      results: {},
      history: [
        { studentCode: "D-01", skill: "COUNT", sequence: 1, position: 1, outcome: "ALONE" },
        { studentCode: "A-07", skill: "COUNT", sequence: 1, position: 1, outcome: "ALONE" },
      ],
    }),
  );
  const backup = exportBackup();
  expect(backup.students.map((s) => s.code).sort()).toEqual(["D-01", "E-05"]);
  expect(backup.history.map((m) => m.studentCode)).toEqual(["D-01"]);
  localStorage.clear();
  expect(importBackup(JSON.stringify(backup))).toBe(2);
  // Newest first, as on the original device.
  expect(allStudents().map((s) => s.code)).toEqual(["E-05", "D-01", "A-07", "B-12", "C-03"]);
  const history = JSON.parse(localStorage.getItem("qadam.demo.v1")!).history;
  // The new device keeps the demo story and gains D-01's mark.
  expect(history.some((m: { studentCode: string }) => m.studentCode === "B-12")).toBe(true);
  expect(history.filter((m: { studentCode: string }) => m.studentCode === "D-01")).toHaveLength(1);
  expect(() => importBackup('{"format":"other"}')).toThrow();
  expect(() => importBackup(JSON.stringify({ ...backup, students: [{ ...backup.students[0], name: "Айгерім" }] }))).toThrow();
  removeStudent("D-01");
  expect(JSON.parse(localStorage.getItem("qadam.demo.v1")!).history.some((m: { studentCode: string }) => m.studentCode === "D-01")).toBe(false);
  expect(nextCode()).toBe("D-01");
});

it("asks for the teacher PIN before showing the teacher screens", async () => {
  await setPin("2468");
  sessionStorage.clear();
  render(<App offline />);
  expect(await screen.findByRole("heading", { name: "Педагог кабинеті" })).toBeTruthy();
  expect(screen.queryByLabelText("Оқушы")).toBeNull();
  fireEvent.change(screen.getByLabelText("PIN"), { target: { value: "1111" } });
  fireEvent.click(screen.getByRole("button", { name: "Кіру" }));
  expect((await screen.findByRole("alert")).textContent).toBe("PIN дұрыс емес.");
  fireEvent.change(screen.getByLabelText("PIN"), { target: { value: "2468" } });
  fireEvent.click(screen.getByRole("button", { name: "Кіру" }));
  expect(await screen.findByLabelText("Оқушы")).toBeTruthy();
});

it("QA: five wrong PINs pause the form; a forgotten PIN has an honest way out", async () => {
  await setPin("2468");
  sessionStorage.clear();
  render(<App offline />);
  await screen.findByRole("heading", { name: "Педагог кабинеті" });
  for (let i = 0; i < 5; i++) {
    fireEvent.change(screen.getByLabelText("PIN"), { target: { value: "1111" } });
    fireEvent.click(screen.getByRole("button", { name: "Кіру" }));
    // the field is emptied when the check has finished
    await waitFor(() => expect((screen.getByLabelText("PIN") as HTMLInputElement).value).toBe(""));
  }
  expect((await screen.findByText(/Бес рет қате/)).textContent).toMatch(/[12]?\d секундтан/);
  expect((screen.getByRole("button", { name: "Кіру" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "PIN-ді ұмыттыңыз ба?" }));
  expect(screen.getByText(/қалпына келтіру мүмкін емес/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Құрылғыдағы деректерді өшіру" }));
  expect(screen.getByRole("button", { name: "Иә, бәрін өшіру" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Жоқ" }));
  expect(screen.queryByRole("button", { name: "Иә, бәрін өшіру" })).toBeNull();
});

it("restarting the demo keeps the teacher's own students and their marks", () => {
  saveStudent({ ...blankStudent("kk"), code: "D-01" });
  localStorage.setItem(
    "qadam.demo.v1",
    JSON.stringify({
      lessons: { x: { code: "D-01" }, y: { code: "A-07" } },
      results: { x: { r: 1 }, y: { r: 2 } },
      drafts: { x: { progress: { stage: "prepare" } }, y: { progress: { stage: "child" } } },
      history: [
        { studentCode: "D-01", skill: "COUNT", sequence: 1, position: 1, outcome: "ALONE" },
        { studentCode: "A-07", skill: "COUNT", sequence: 2, position: 1, outcome: "ALONE" },
      ],
    }),
  );
  resetDemoStory();
  const s = JSON.parse(localStorage.getItem("qadam.demo.v1")!);
  expect(Object.keys(s.lessons)).toEqual(["x"]);
  expect(Object.keys(s.results)).toEqual(["x"]);
  expect(Object.keys(s.drafts)).toEqual(["x"]);
  expect(s.history.filter((m: { studentCode: string }) => m.studentCode === "D-01")).toHaveLength(1);
  expect(s.history.some((m: { studentCode: string; sequence: number }) => m.studentCode === "A-07" && m.sequence === 2)).toBe(false);
  expect(ownStudents().map((p) => p.code)).toEqual(["D-01"]);
});

it("QA: a code typed with Cyrillic look-alike letters is accepted as Latin", async () => {
  const { latinCode } = await import("../src/components/Students");
  expect(latinCode("а-07")).toBe("A-07");
  expect(latinCode("С–12")).toBe("C-12");
  expect(latinCode("d-01")).toBe("D-01");
});
