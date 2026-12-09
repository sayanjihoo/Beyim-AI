// @vitest-environment jsdom
// 2.5: registration of the teacher on the device, «Менің сыныбым», the account in the backup.
import React from "react";
import { afterEach, beforeAll, expect, it } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { App } from "../src/components/App";
import { exportBackup, importBackup, wipeDevice, saveStudent, blankStudent } from "../src/lib/students";
import { teacher, saveTeacher, teacherProblem, TEACHER_KEY } from "../src/lib/teacher";
import { classSummary } from "../src/lib/client";
import { hasPin } from "../src/lib/pin";

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    value: () => ({ createImageData: () => ({ data: new Uint8ClampedArray(208 * 208 * 4) }), putImageData() {}, clearRect() {} }),
  });
  HTMLCanvasElement.prototype.toDataURL = () => "data:image/png;base64,test";
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

it("registration: role, name, school, class → PIN → «Менің сыныбым» with the first student", async () => {
  render(<App offline />);
  fireEvent.click(await screen.findByRole("button", { name: "Тіркелу және өз оқушымды қосу" }));
  expect(screen.getByText("Тіркелу · 1 / 3")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Дефектолог" }));
  fireEvent.change(screen.getByLabelText("Атыңыз (міндетті емес)"), { target: { value: "Айгүл Серікқызы" } });
  fireEvent.change(screen.getByLabelText("Сынып немесе топ (міндетті емес)"), { target: { value: "2 «Б» инклюзив" } });
  fireEvent.click(screen.getByRole("button", { name: "Әрі қарай" }));
  fireEvent.change(await screen.findByLabelText("PIN (4–6 сан)"), { target: { value: "2580" } });
  fireEvent.change(screen.getByLabelText("PIN-ді қайталаңыз"), { target: { value: "2580" } });
  fireEvent.click(screen.getByRole("button", { name: "PIN орнату" }));
  await screen.findByText(/Кабинет дайын/);
  expect(hasPin()).toBe(true);
  expect(teacher()).toMatchObject({ role: "DEFECTOLOGIST", name: "Айгүл Серікқызы", group: "2 «Б» инклюзив" });
  fireEvent.click(screen.getByRole("button", { name: "Бірінші оқушыны қосу" }));
  // the header greets the teacher by first name
  expect(screen.getByRole("button", { name: "Менің сыныбым: Айгүл" })).toBeTruthy();
  fireEvent.change(await screen.findByLabelText("Оқушы коды"), { target: { value: "D-01" } });
  fireEvent.click(screen.getByRole("button", { name: "Сақтау" }));
  expect(await screen.findByRole("heading", { name: "Менің сыныбым" })).toBeTruthy();
  expect(screen.getByText("Дефектолог · Айгүл Серікқызы · 2 «Б» инклюзив")).toBeTruthy();
});

it("registration refuses a phone or a diagnosis in the profile, and «Кейінірек» skips the PIN", async () => {
  expect(teacherProblem({ name: "Айгүл +7 707 123 45 67", school: "", group: "" })).toBe("unsafe");
  expect(teacherProblem({ name: "", school: "", group: "ЗПР тобы" })).toBe("unsafe");
  render(<App offline />);
  fireEvent.click(await screen.findByRole("button", { name: "Тіркелу және өз оқушымды қосу" }));
  fireEvent.change(screen.getByLabelText("Сынып немесе топ (міндетті емес)"), { target: { value: "ДЦП тобы" } });
  fireEvent.click(screen.getByRole("button", { name: "Әрі қарай" }));
  expect((await screen.findByRole("alert")).textContent).toMatch(/диагноз/);
  fireEvent.change(screen.getByLabelText("Сынып немесе топ (міндетті емес)"), { target: { value: "1 «А»" } });
  fireEvent.click(screen.getByRole("button", { name: "Әрі қарай" }));
  fireEvent.click(await screen.findByRole("button", { name: "Кейінірек" }));
  await screen.findByText(/Кабинет дайын/);
  expect(hasPin()).toBe(false);
});

it("the class summary counts this week's lessons, answers from home and who needs a lesson", () => {
  saveStudent({ ...blankStudent("kk"), code: "D-01" });
  saveStudent({ ...blankStudent("kk"), code: "D-02" });
  const now = Date.parse("2026-12-09T10:00:00Z");
  const day = 86_400_000;
  localStorage.setItem(
    "qadam.demo.v1",
    JSON.stringify({
      history: [],
      lessons: {
        a: { id: "a", code: "D-01", createdAt: new Date(now - day).toISOString() },
        b: { id: "b", code: "D-02", createdAt: new Date(now - 10 * day).toISOString() },
      },
      results: {
        a: { v: { marks: [] }, r: { decisions: [] }, home: { outcome: "DONE", at: new Date(now - day / 2).toISOString() } },
        b: { v: { marks: [] }, r: { decisions: [] } },
      },
    }),
  );
  const c = classSummary(now);
  expect(c.codes.sort()).toEqual(["D-01", "D-02"]);
  expect(c.lessonsWeek).toBe(1);
  expect(c.homeWeek).toBe(1);
  expect(c.waitingHome).toBe(1);
  expect(c.due).toEqual(["D-02"]);
});

it("the account travels in the backup file to a new device, and «delete everything» removes it", () => {
  saveStudent({ ...blankStudent("kk"), code: "D-01" });
  saveTeacher({ role: "TUTOR", name: "Дана", school: "", group: "" });
  const file = JSON.stringify(exportBackup());
  localStorage.clear();
  importBackup(file);
  expect(teacher()).toMatchObject({ role: "TUTOR", name: "Дана" });
  wipeDevice();
  expect(localStorage.getItem(TEACHER_KEY)).toBeNull();
});

it("Settings: the teacher's profile can be removed while students stay", async () => {
  saveTeacher({ role: "SPEECH", name: "Ғалия", school: "", group: "" });
  saveStudent({ ...blankStudent("kk"), code: "D-01" });
  render(<App offline />);
  fireEvent.click(await screen.findByRole("button", { name: "Баптаулар" }));
  expect(screen.getAllByText("Ғалия").length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole("button", { name: "Профильді өшіру" }));
  fireEvent.click(screen.getByRole("button", { name: "Иә, өшіру" }));
  await waitFor(() => expect(teacher()).toBeNull());
  expect(screen.getByRole("button", { name: "Тіркелу" })).toBeTruthy();
  expect(localStorage.getItem("qadam.students.v1")).toContain("D-01");
});

it("backup reminder after five own lessons; downloading a copy resets it", async () => {
  const { backupDue, downloadBackup } = await import("../src/lib/students");
  saveStudent({ ...blankStudent("kk"), code: "D-01" });
  const lessons: Record<string, unknown> = {},
    results: Record<string, unknown> = {};
  for (let i = 0; i < 5; i++) {
    lessons["l" + i] = { id: "l" + i, code: "D-01", createdAt: new Date().toISOString() };
    results["l" + i] = { v: { marks: ["ALONE"] }, r: { decisions: [] } };
  }
  localStorage.setItem("qadam.demo.v1", JSON.stringify({ history: [], lessons, results }));
  expect(backupDue()).toEqual({ lessons: 5, since: null });
  URL.createObjectURL = () => "blob:x";
  URL.revokeObjectURL = () => {};
  downloadBackup();
  expect(backupDue()).toBeNull();
});

it("«Менің сыныбым»: weekly report table, and the feedback link carries no child data", async () => {
  saveTeacher({ role: "TEACHER", name: "Дана", school: "", group: "1 «А»" });
  saveStudent({ ...blankStudent("kk"), code: "D-01" });
  localStorage.setItem(
    "qadam.demo.v1",
    JSON.stringify({
      history: [],
      lessons: { a: { id: "a", code: "D-01", skill: "COUNT", sequence: 1, createdAt: new Date().toISOString() } },
      results: { a: { v: { marks: ["ALONE", "WITH_HINT"] }, r: { decisions: [] } } },
    }),
  );
  render(<App offline />);
  fireEvent.click(await screen.findByRole("button", { name: "Оқушылар" }));
  fireEvent.click(await screen.findByRole("button", { name: "Апталық есеп" }));
  const row = (await screen.findByRole("rowheader", { name: "D-01" })).closest("tr")!;
  expect(row.textContent).toContain("50%");
  fireEvent.click(screen.getByRole("button", { name: "Артқа" }));
  const fb = screen.getByRole("link", { name: /пікір жазу/i }).getAttribute("href")!;
  expect(decodeURIComponent(fb)).toBe("https://wa.me/?text=Бейім AI туралы пікір: ");
});

it("a registered teacher with an own class: own student first, demo folded, no «Демо режимі»", async () => {
  saveTeacher({ role: "TEACHER", name: "Дана", school: "", group: "1 «А»" });
  saveStudent({ ...blankStudent("kk"), code: "D-01" });
  render(<App offline />);
  await waitFor(() => expect((screen.getByLabelText("Оқушы") as HTMLSelectElement).value).toBe("D-01"));
  expect(screen.queryByText("Демо режимі")).toBeNull();
  expect(screen.getByText("Педагог кабинеті · 1 «А»")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Оқушылар" }));
  expect(screen.getByText("Демо-оқушыларды көрсету")).toBeTruthy();
});

it("pilot measurement: Бейім AI preparation time is recorded, manual minutes are logged and compared", async () => {
  const { recordPrep, pilotReport, addManualPrep } = await import("../src/lib/client");
  render(<App offline />);
  fireEvent.click(await screen.findByRole("button", { name: "Демо-оқушымен байқау" }).catch(() => screen.findByRole("button", { name: "Бейімдеу" })));
  fireEvent.change(screen.getByLabelText("Тақырып және мақсат"), { target: { value: "Алмаларды санау" } });
  fireEvent.click(screen.getByRole("button", { name: "Бейімдеу" }));
  await screen.findByRole("button", { name: "Оқушы режимін ашу" });
  const id = Object.keys(JSON.parse(localStorage.getItem("qadam.demo.v1")!).lessons)[0];
  recordPrep(id, 150);
  recordPrep(id, 999); // only the first opening counts
  addManualPrep(20);
  const r = pilotReport();
  expect(r.rows).toHaveLength(1);
  expect(r.rows[0].prepSeconds).toBe(150);
  expect(r.medianQadamMin).toBe(2.5);
  expect(r.medianManualMin).toBe(20);
  expect(() => addManualPrep(0)).toThrow();
  cleanup();
  render(<App offline />);
  fireEvent.click(await screen.findByRole("button", { name: "Баптаулар" }));
  expect(screen.getByText("Пилот өлшемі")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Қолмен дайындау, минут"), { target: { value: "30" } });
  fireEvent.click(screen.getByRole("button", { name: "Жазу" }));
  expect(await screen.findByText("Жазылды.")).toBeTruthy();
  expect(pilotReport().medianManualMin).toBe(25);
});
