// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import {
  render,
  screen,
  cleanup,
  fireEvent,
  within,
  waitFor,
} from "@testing-library/react";
import { App } from "../src/components/App";
import { profiles } from "../src/lib/fixtures";
// Lesson pictures are images with the emoji as alt text: read them as the child sees them.
const shown = (el: Element | null) => {
  if (!el) return null;
  const c = el.cloneNode(true) as Element;
  c.querySelectorAll("img.emo").forEach((i) => i.replaceWith(i.getAttribute("alt") ?? ""));
  return c.textContent;
};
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
it.each([
  { lang: "kk", action: "Демо сабақты дайындау", ready: "Сабақ дайын", topic: "Алмаларды санау" },
  { lang: "ru", action: "Подготовить демоурок", ready: "Занятие готово", topic: "Считаем яблоки" },
])("prepares the A-07 demo in one action ($lang)", async ({ lang, action, ready, topic }) => {
  render(<App offline />);
  fireEvent.change(await screen.findByLabelText("Оқушы"), { target: { value: "B-12" } });
  if (lang === "ru") fireEvent.click(screen.getByRole("button", { name: "Русский" }));
  fireEvent.click(screen.getByRole("button", { name: action }));
  const heading = await screen.findByRole("heading", { name: ready });
  expect(document.activeElement).toBe(heading);
  const history = JSON.parse(localStorage.getItem("qadam.demo.v1")!);
  expect(Object.values(history.lessons)).toEqual([
    expect.objectContaining({ code: "A-07", skill: "COUNT", topic, variant: "apple" }),
  ]);
  expect(localStorage.getItem("qadam.welcome.v1")).toBe("1");
});

it("fills a reading example without preparing it and localizes the example when switching language", async () => {
  render(<App offline />);
  fireEvent.click(await screen.findByRole("button", { name: "Оқу" }));
  fireEvent.click(screen.getByRole("button", { name: "А әрпі" }));
  expect(screen.getByLabelText("Тақырып және мақсат")).toHaveProperty("value", "А әрпі");
  expect(localStorage.getItem("qadam.demo.v1")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Русский" }));
  const topic = screen.getByLabelText("Тема и цель");
  expect(topic).toHaveProperty("value", "Буква А");
  fireEvent.change(topic, { target: { value: "Читаем слова про семью" } });
  fireEvent.click(screen.getByRole("button", { name: "Қазақша" }));
  expect(screen.getByLabelText("Тақырып және мақсат")).toHaveProperty("value", "Читаем слова про семью");
});

it("continues an offline lesson at preparation, an exercise and partial teacher marks after reopening", async () => {
  let app = render(<App offline />);
  fireEvent.click(await screen.findByRole("button", { name: "Демо сабақты дайындау" }));
  await screen.findByRole("heading", { name: "Сабақ дайын" });

  async function reopen() {
    app.unmount();
    app = render(<App offline />);
    fireEvent.click(await screen.findByRole("button", { name: "Сабақты жалғастыру" }));
  }

  await reopen();
  fireEvent.click(await screen.findByRole("button", { name: "Оқушы режимін ашу" }));
  fireEvent.click(screen.getByRole("button", { name: "2" }));
  fireEvent.click(screen.getByRole("button", { name: "Келесі" }));
  await reopen();
  expect(await screen.findByText("2 / 4")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Келесі" }));
  fireEvent.click(screen.getByRole("button", { name: "Келесі" }));
  fireEvent.click(screen.getByRole("button", { name: "Аяқтау" }));
  fireEvent.click(within(screen.getAllByRole("group")[0]).getByRole("button", { name: "Өздігінен" }));

  await reopen();
  expect(screen.getByText(/әрекет саны: 1/)).toBeTruthy();
  const groups = screen.getAllByRole("group");
  expect(within(groups[0]).getByRole("button", { name: "Өздігінен" }).getAttribute("aria-pressed")).toBe("true");
  for (const [i, group] of groups.entries()) {
    if (i === 0) continue;
    fireEvent.click(within(group).getByRole("button", { name: i === 3 ? "Көмекпен" : "Өздігінен" }));
  }
  fireEvent.click(screen.getByRole("button", { name: "Нәтижені сақтау" }));
  await screen.findByRole("heading", { name: "Келесі сабақ" });
  const state = JSON.parse(localStorage.getItem("qadam.demo.v1")!);
  expect(state.drafts).toEqual({});
  expect(Object.keys(state.results)).toHaveLength(1);
  expect(Object.values(state.results)).toEqual([
    expect.objectContaining({
      v: expect.objectContaining({ checks: expect.arrayContaining([{ firstTry: false, attempts: 1 }]) }),
    }),
  ]);
  app.unmount();
  render(<App offline />);
  await screen.findByLabelText("Оқушы");
  expect(screen.queryByRole("button", { name: "Сабақты жалғастыру" })).toBeNull();
});

it.each(profiles)(
  "complete bilingual demo and open the parent view for $code",
  async (p) => {
    const opened = render(<App offline />);
    const select = await screen.findByLabelText("Оқушы");
    fireEvent.change(select, { target: { value: p.code } });
    fireEvent.click(screen.getByRole("button", { name: "Русский" }));
    fireEvent.change(screen.getByLabelText("Тема и цель"), {
      target: { value: "Считаем яблоки" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Адаптировать" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Открыть режим ребёнка" }),
    );
    const n = p.code === "A-07" ? 4 : p.code === "B-12" ? 3 : 5;
    for (let i = 0; i < n; i++) {
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
        "Сколько предметов?",
      );
      fireEvent.click(
        screen.getByRole("button", {
          name: i === n - 1 ? "Завершить" : "Дальше",
        }),
      );
    }
    const fields = screen.getAllByRole("group");
    expect(fields.length).toBe(n);
    for (const field of fields)
      fireEvent.click(
        within(field).getByRole("button", { name: "Самостоятельно" }),
      );
    fireEvent.click(
      screen.getByRole("button", { name: "Сохранить результат" }),
    );
    const a = await screen.findByRole("link", { name: "Открыть карточку" });
    expect(a.getAttribute("href")).toContain("#home/COUNT/apple/ru");
    await screen.findByAltText("QR-код карточки");
    opened.unmount();
    location.hash = "home/COUNT/apple/ru";
    render(<App offline />);
    await screen.findByText("Посчитай два яблока.");
    expect(screen.queryByText(p.code)).toBeNull();
  },
);

it("supports reversible counting by touch and resets the count on the next task", async () => {
  render(<App offline />);
  fireEvent.click(await screen.findByRole("button", { name: "Бейімдеу" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Оқушы режимін ашу" }),
  );
  const object = screen.getByRole("button", { name: "Зат 1" });
  fireEvent.click(object);
  expect(object.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(object);
  expect(object.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(object);
  fireEvent.click(screen.getByRole("button", { name: "Келесі" }));
  expect(
    screen.getByRole("button", { name: "Зат 1" }).getAttribute("aria-pressed"),
  ).toBe("false");
  expect(screen.getByRole("button", { name: "Зат 2" })).toBeTruthy();
});
it("opens a shared reading exercise without history or account", async () => {
  location.hash = "home/READ/word-11/ru";
  render(<App offline />);
  await screen.findByText("Прочитайте вместе: «луна».");
  fireEvent.click(screen.getByRole("button", { name: "Қазақша" }));
  await screen.findByText("Бірге оқыңдар: «ай».");
  expect(screen.queryByText("A-07")).toBeNull();
});

it("blocks unrecognized topics and lets the teacher select a supported suggestion", async () => {
  render(<App offline />);
  fireEvent.click(await screen.findByRole("button", { name: "Русский" }));
  fireEvent.change(screen.getByLabelText("Тема и цель"), {
    target: { value: "Дни недели и календарь" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Адаптировать" }));
  const notice = await screen.findByRole("alert");
  expect(notice.textContent).toContain("Тема не распознана");
  expect(screen.queryByText("Открыть режим ребёнка")).toBeNull();
  const options = within(notice).getAllByRole("button");
  expect(options).toHaveLength(4);
  fireEvent.click(options[1]);
  fireEvent.click(screen.getByRole("button", { name: "Адаптировать" }));
  expect(
    await screen.findByRole("button", { name: "Открыть режим ребёнка" }),
  ).toBeTruthy();
});

it("names both categories on the child screen for spoken classification",async()=>{
  render(<App offline/>);await screen.findByLabelText("Оқушы");
  fireEvent.change(screen.getByLabelText("Тақырып және мақсат"),{target:{value:"Жемістер мен көкөністер"}});
  fireEvent.click(screen.getByRole("button",{name:"Бейімдеу"}));
  fireEvent.click(await screen.findByRole("button",{name:"Оқушы режимін ашу"}));
  await screen.findByText("Топтар: жеміс / көкөніс");
});

it("lets the teacher edit a task, re-validates it and shows the edit to the child", async () => {
  render(<App offline />);
  fireEvent.click(await screen.findByRole("button", { name: "Русский" }));
  fireEvent.change(screen.getByLabelText("Тема и цель"), {
    target: { value: "Считаем яблоки" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Адаптировать" }));
  await screen.findByRole("button", { name: "Открыть режим ребёнка" });
  fireEvent.click(screen.getAllByRole("button", { name: "Изменить" })[0]);
  const form = screen.getByRole("form", { name: "Редактирование задания 1" });
  const stepRu = within(within(form).getByRole("group", { name: "Шаг 1" })).getByLabelText("Рус");
  fireEvent.change(stepRu, { target: { value: "раз два три четыре пять шесть семь восемь" } });
  fireEvent.click(within(form).getByRole("button", { name: "Проверить и сохранить" }));
  const alert = await within(form).findByRole("alert");
  expect(alert.textContent).toContain("Задание 1, шаг 1 (рус.): в предложении 8 слов, предел 6");
  fireEvent.change(stepRu, { target: { value: "Сосчитай яблоки." } });
  fireEvent.click(within(form).getByRole("button", { name: "Проверить и сохранить" }));
  await screen.findByText(/изменено педагогом/);
  fireEvent.click(screen.getByRole("button", { name: "Открыть режим ребёнка" }));
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Сосчитай яблоки.");
});

it("shows the next-lesson change with its reason after three hinted tasks", async () => {
  render(<App offline />);
  fireEvent.change(await screen.findByLabelText("Оқушы"), { target: { value: "B-12" } });
  fireEvent.change(screen.getByLabelText("Тақырып және мақсат"), {
    target: { value: "Алмаларды санау" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Бейімдеу" }));
  fireEvent.click(await screen.findByRole("button", { name: "Оқушы режимін ашу" }));
  for (let i = 0; i < 3; i++)
    fireEvent.click(screen.getByRole("button", { name: i === 2 ? "Аяқтау" : "Келесі" }));
  for (const field of screen.getAllByRole("group"))
    fireEvent.click(within(field).getByRole("button", { name: "Көмекпен" }));
  fireEvent.click(screen.getByRole("button", { name: "Нәтижені сақтау" }));
  await screen.findByText(/Қатарынан 3 тапсырма көмекпен орындалды/);
  await screen.findByText(/Сабақтағы тапсырма саны: 3 → 2/);
  expect(screen.getByText("Бірден көрсетіледі")).toBeTruthy();
});

it("gives soft feedback, keeps only the service result and lets the teacher correct marks", async () => {
  render(<App offline />);
  fireEvent.change(await screen.findByLabelText("Оқушы"), { target: { value: "B-12" } });
  fireEvent.click(screen.getByRole("button", { name: "Русский" }));
  fireEvent.change(screen.getByLabelText("Тема и цель"), { target: { value: "Считаем яблоки до 3" } });
  fireEvent.click(screen.getByRole("button", { name: "Адаптировать" }));
  fireEvent.click(await screen.findByRole("button", { name: "Открыть режим ребёнка" }));
  // Task 1 has one apple: a wrong choice first, then the right one.
  fireEvent.click(screen.getByRole("button", { name: "2" }));
  const fb = () => document.querySelector(".feedback")!;
  const again = fb();
  expect(again.getAttribute("role")).toBe("status");
  expect(again.textContent).toBe("Давай посмотрим ещё раз.");
  expect(again.className).not.toMatch(/red|error/);
  expect(screen.getByText("Считай по одному.")).toBeTruthy(); // hint appears
  fireEvent.click(screen.getByRole("button", { name: "1" }));
  expect(fb().textContent).toContain("Молодец!");
  fireEvent.click(screen.getByRole("button", { name: "Дальше" }));
  fireEvent.click(screen.getByRole("button", { name: "2" }));
  expect(fb().textContent).toContain("Молодец!");
  fireEvent.click(screen.getByRole("button", { name: "Дальше" }));
  fireEvent.click(screen.getByRole("button", { name: "Завершить" }));
  expect(screen.getByText("С первой попытки неверно · попыток: 2. Отметку ставите вы.")).toBeTruthy();
  expect(screen.getByText("Верно с первой попытки.")).toBeTruthy();
  expect(screen.getByText("В режиме ученика ответ не проверялся.")).toBeTruthy();
  for (const field of screen.getAllByRole("group"))
    fireEvent.click(within(field).getByRole("button", { name: "Самостоятельно" }));
  fireEvent.click(screen.getByRole("button", { name: "Сохранить результат" }));
  await screen.findByText(/Если трудно, считайте вместе/);
  // Correction before the next lesson of this skill.
  fireEvent.click(screen.getByRole("button", { name: "Исправить отметки" }));
  for (const field of screen.getAllByRole("group"))
    fireEvent.click(within(field).getByRole("button", { name: "С подсказкой" }));
  fireEvent.click(screen.getByRole("button", { name: "Сохранить исправление" }));
  await screen.findByText(/3 задания подряд выполнены с подсказкой/);
  const stored = JSON.parse(localStorage.getItem("qadam.demo.v1")!);
  const saved = Object.values(stored.results)[0] as { v: { checks: unknown[] } };
  expect(saved.v.checks).toEqual([
    { firstTry: false, attempts: 2 },
    { firstTry: true, attempts: 1 },
    { firstTry: null, attempts: 0 },
  ]);
  expect(JSON.stringify(stored)).not.toContain('"response"');
  // After the next lesson of the skill has started, a correction is refused clearly.
  // 2.6: the planned next lesson opens ready at once, nothing to type.
  fireEvent.click(screen.getByRole("button", { name: "Подготовить следующее занятие" }));
  await screen.findByRole("button", { name: "Открыть режим ребёнка" });
});

it("shows classification as large cards and a hard-moment line on the parent card", async () => {
  render(<App offline />);
  fireEvent.change(await screen.findByLabelText("Оқушы"), { target: { value: "B-12" } });
  fireEvent.change(screen.getByLabelText("Тақырып және мақсат"), { target: { value: "Жабайы және үй жануарлары" } });
  fireEvent.click(screen.getByRole("button", { name: "Топтау" }));
  fireEvent.change(screen.getByLabelText("Тақырып және мақсат"), { target: { value: "Жабайы және үй жануарлары" } });
  fireEvent.click(screen.getByRole("button", { name: "Бейімдеу" }));
  fireEvent.click(await screen.findByRole("button", { name: "Оқушы режимін ашу" }));
  expect(shown(document.querySelector(".itemcard"))).toBe("🐇 қоян");
  const cards = [...document.querySelectorAll("button.groupcard")].map(shown);
  expect(cards).toEqual(["жабайы аңдар", "үй жануарлары"]);
  cleanup();
  location.hash = "home/CLASSIFY/group-wild-domestic/kk";
  render(<App offline />);
  await screen.findByText("Егер қиын болса, бір топтан ғана бастаңыз.");
});

it("refuses an offline correction with 409 once the next lesson of the skill exists", async () => {
  const { start, finish } = await import("../src/lib/client");
  const base = { code: "C-03", skill: "READ" as const, language: "ru" as const, mode: "demo" as const };
  const a = await start(true, { ...base, topic: "Транспорт: поезд", requestId: crypto.randomUUID() });
  const marks = a.material.tasks.map(() => "ALONE" as const);
  await finish(true, { id: a.id, marks });
  const fixed = await finish(true, { id: a.id, marks: marks.map(() => "WITH_HINT" as const) });
  expect(fixed.points.at(-1)).toMatchObject({ alone: 0 });
  await start(true, { ...base, topic: "Транспорт: автобус", requestId: crypto.randomUUID() });
  await expect(finish(true, { id: a.id, marks })).rejects.toThrow("409");
});

it("one-button mode highlights the answers in turn and a single key selects the highlighted one", async () => {
  render(<App offline />);
  fireEvent.change(await screen.findByLabelText("Оқушы"), { target: { value: "B-12" } });
  fireEvent.click(screen.getByRole("button", { name: "Топтау" }));
  fireEvent.change(screen.getByLabelText("Тақырып және мақсат"), { target: { value: "Жабайы және үй жануарлары" } });
  fireEvent.click(screen.getByRole("button", { name: "Бейімдеу" }));
  fireEvent.click(await screen.findByRole("button", { name: "Оқушы режимін ашу" }));
  vi.useFakeTimers();
  try {
    const toggle = screen.getByRole("button", { name: "Бір батырма" });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(JSON.parse(localStorage.getItem("qadam:scan")!)).toEqual({ on: true, ms: 2000 });
    // Nothing highlighted yet: the key starts the scan instead of scrolling.
    (document.activeElement as HTMLElement | null)?.blur();
    const start = new KeyboardEvent("keydown", { key: " ", cancelable: true });
    window.dispatchEvent(start);
    expect(start.defaultPrevented).toBe(true);
    expect((document.activeElement as HTMLElement).textContent).toBe("жабайы аңдар");
    vi.advanceTimersByTime(2000);
    const second = document.activeElement as HTMLButtonElement;
    expect(second.textContent).toBe("үй жануарлары");
    // The switch sends Space; the browser clicks the focused button.
    fireEvent.keyDown(window, { key: " " });
    fireEvent.click(second);
    expect(second.getAttribute("aria-pressed")).toBe("true");
    // The highlight stays one step after a press, then moves on.
    vi.advanceTimersByTime(2000);
    expect(document.activeElement).toBe(second);
    vi.advanceTimersByTime(2000);
    expect(document.activeElement).not.toBe(second);
    // Slower step is remembered on this device.
    fireEvent.change(screen.getByLabelText(/Қадам/), { target: { value: "3000" } });
    expect(JSON.parse(localStorage.getItem("qadam:scan")!)).toEqual({ on: true, ms: 3000 });
  } finally {
    vi.useRealTimers();
  }
});

it("exports the skill dynamics as an anonymous CSV for the pilot", async () => {
  const blobs: Blob[] = [];
  const create = vi.fn((b: Blob) => (blobs.push(b), "blob:test"));
  Object.assign(URL, { createObjectURL: create, revokeObjectURL: () => {} });
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  render(<App offline />);
  fireEvent.change(await screen.findByLabelText("Оқушы"), { target: { value: "B-12" } });
  fireEvent.change(screen.getByLabelText("Тақырып және мақсат"), { target: { value: "Алмаларды санау" } });
  fireEvent.click(screen.getByRole("button", { name: "Бейімдеу" }));
  fireEvent.click(await screen.findByRole("button", { name: "Оқушы режимін ашу" }));
  for (let i = 0; i < 3; i++)
    fireEvent.click(screen.getByRole("button", { name: i === 2 ? "Аяқтау" : "Келесі" }));
  const fields = screen.getAllByRole("group");
  fireEvent.click(within(fields[0]).getByRole("button", { name: "Өздігінен" }));
  for (const field of fields.slice(1))
    fireEvent.click(within(field).getByRole("button", { name: "Көмекпен" }));
  fireEvent.click(screen.getByRole("button", { name: "Нәтижені сақтау" }));
  fireEvent.click(await screen.findByRole("button", { name: "Пилот үшін CSV жүктеу" }));
  expect(click).toHaveBeenCalled();
  // jsdom's Blob has no .text(); read it the way a browser file reader would.
  const text = await new Promise<string>((ok) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.readAsText(blobs[0]);
  });
  const lines = text.replace(/^\uFEFF/, "").split("\r\n");
  expect(lines[0]).toBe("student;skill;lesson;independent;tasks;independent_pct");
  // The demo student already has earlier lessons; this lesson is the last row.
  expect(lines.at(-1)).toMatch(/^B-12;COUNT;\d+;1;3;33$/);
  for (const l of lines.slice(1)) expect(l).toMatch(/^B-12;(COUNT|ADD|READ|CLASSIFY|EMOTION|ROUTINE);\d+;\d+;\d+;\d+$/);
  click.mockRestore();
});

it("restarts the demo story from the start screen", async () => {
  const reload = vi.fn();
  const loc = window.location;
  Object.defineProperty(window, "location", { configurable: true, value: { ...loc, hash: "", reload } });
  try {
    localStorage.setItem("qadam.demo.v1", "{}");
    localStorage.setItem("qadam:scan", '{"on":true,"ms":2000}');
    localStorage.setItem("qadam.welcome.v1", "1");
    render(<App offline />);
    fireEvent.click(await screen.findByRole("button", { name: "Демоны басынан бастау" }));
    const state = JSON.parse(localStorage.getItem("qadam.demo.v1")!);
    expect(Object.keys(state.lessons)).toEqual([]);
    expect(state.history.length).toBeGreaterThan(0);
    expect(localStorage.getItem("qadam:scan")).toBeNull();
    expect(localStorage.getItem("qadam.welcome.v1")).toBeNull();
    expect(reload).toHaveBeenCalled();
  } finally {
    Object.defineProperty(window, "location", { configurable: true, value: loc });
  }
});

it("2.1: daily routine shows the steps as a numbered strip and checks the next step", async () => {
  render(<App offline />);
  fireEvent.change(await screen.findByLabelText("Оқушы"), { target: { value: "B-12" } });
  fireEvent.click(screen.getByRole("button", { name: "Күн тәртібі" }));
  expect((screen.getByLabelText("Тақырып және мақсат") as HTMLInputElement).value).toBe("Күн тәртібі");
  fireEvent.change(screen.getByLabelText("Тақырып және мақсат"), { target: { value: "Қол жуу" } });
  fireEvent.click(screen.getByRole("button", { name: "Бейімдеу" }));
  fireEvent.click(await screen.findByRole("button", { name: "Оқушы режимін ашу" }));
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Келесі не?");
  const steps = [...document.querySelectorAll(".visual.routine li")].map(shown);
  expect(steps[0]).toBe("🚰 Суды аш");
  expect(steps.at(-1)).toBe("❓");
  fireEvent.click(screen.getByRole("button", { name: "🧼 Қолды сабында" }));
  await screen.findByText("Жарайсың!");
  cleanup();
  location.hash = "home/ROUTINE/routine-hands/kk";
  render(<App offline />);
  await screen.findByText("Бірге қол жуыңыз.");
  await screen.findByText("Егер қиын болса, әр қадамды істеп жатқанда атаңыз.");
});

it("2.1: emotions show a situation and the emotion words as answers", async () => {
  render(<App offline />);
  fireEvent.change(await screen.findByLabelText("Оқушы"), { target: { value: "B-12" } });
  fireEvent.click(screen.getByRole("button", { name: "Сезімдер" }));
  fireEvent.change(screen.getByLabelText("Тақырып және мақсат"), { target: { value: "Қуаныш пен қайғы" } });
  fireEvent.click(screen.getByRole("button", { name: "Бейімдеу" }));
  fireEvent.click(await screen.findByRole("button", { name: "Оқушы режимін ашу" }));
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Ол не сезінеді?");
  expect(shown(document.querySelector(".scene-pic"))).toBe("🎁");
  expect(document.querySelector(".scene-text")?.textContent).toBe("Сыйлық алды.");
  fireEvent.click(screen.getByRole("button", { name: "😢 Мұңаяды" }));
  await screen.findByText(/Тағы/);
  fireEvent.click(screen.getByRole("button", { name: "😊 Қуанады" }));
  await screen.findByText("Жарайсың!");
  cleanup();
  location.hash = "home/EMOTION/emotion-joy-sad/ru";
  render(<App offline />);
  await screen.findByText("Что сегодня порадовало?");
});

it("2.2: the parent card goes to WhatsApp with today's summary, one home exercise and the link", async () => {
  render(<App offline />);
  fireEvent.change(await screen.findByLabelText("Оқушы"), { target: { value: "A-07" } });
  fireEvent.click(screen.getByRole("button", { name: "Русский" }));
  fireEvent.change(screen.getByLabelText("Тема и цель"), { target: { value: "Считаем яблоки" } });
  fireEvent.click(screen.getByRole("button", { name: "Адаптировать" }));
  fireEvent.click(await screen.findByRole("button", { name: "Открыть режим ребёнка" }));
  for (let i = 0; i < 4; i++)
    fireEvent.click(screen.getByRole("button", { name: i === 3 ? "Завершить" : "Дальше" }));
  for (const field of screen.getAllByRole("group"))
    fireEvent.click(within(field).getByRole("button", { name: "Самостоятельно" }));
  fireEvent.click(screen.getByRole("button", { name: "Сохранить результат" }));
  const wa = await screen.findByRole("link", { name: "Отправить в WhatsApp" });
  const href = wa.getAttribute("href")!;
  expect(href.startsWith("https://wa.me/?text=")).toBe(true);
  const text = decodeURIComponent(href.slice("https://wa.me/?text=".length));
  expect(text).toContain("Дома: Посчитай два яблока.");
  expect(text).toContain("Если трудно");
  expect(text).not.toContain("A-07");
});

it("2.4: the big button on any Arduino over USB serial: each 'P' is one press", async () => {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const port = {
    readable: new ReadableStream<Uint8Array>({ start: (c) => void (controller = c) }),
    open: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
  };
  Object.defineProperty(navigator, "serial", { configurable: true, value: { requestPort: async () => port } });
  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
  try {
    render(<App offline />);
    fireEvent.change(await screen.findByLabelText("Оқушы"), { target: { value: "B-12" } });
    fireEvent.click(screen.getByRole("button", { name: "Топтау" }));
    fireEvent.change(screen.getByLabelText("Тақырып және мақсат"), { target: { value: "Жабайы және үй жануарлары" } });
    fireEvent.click(screen.getByRole("button", { name: "Бейімдеу" }));
    fireEvent.click(await screen.findByRole("button", { name: "Оқушы режимін ашу" }));
    expect(screen.queryByRole("button", { name: "Arduino батырмасы" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Бір батырма" }));
    fireEvent.click(screen.getByRole("button", { name: "Arduino батырмасы" }));
    const on = await screen.findByRole("button", { name: "Arduino қосулы" });
    expect(port.open).toHaveBeenCalledWith({ baudRate: 9600 });
    expect(on.getAttribute("aria-pressed")).toBe("true");
    (document.activeElement as HTMLElement | null)?.blur();
    // First press: nothing highlighted yet, so the scan starts on the first answer.
    controller.enqueue(new TextEncoder().encode("P"));
    await waitFor(() => expect((document.activeElement as HTMLElement).textContent).toBe("жабайы аңдар"));
    // Boot noise and a second press inside the guard time are ignored.
    controller.enqueue(new TextEncoder().encode("\r\nP"));
    await pause(50);
    expect((document.activeElement as HTMLElement).getAttribute("aria-pressed")).not.toBe("true");
    await pause(320);
    // Next press selects the highlighted answer, like Space.
    controller.enqueue(new TextEncoder().encode("P"));
    await waitFor(() => expect(screen.getByRole("button", { name: "жабайы аңдар" }).getAttribute("aria-pressed")).toBe("true"));
    // Cable pulled out: the page says so and keeps working with the keyboard.
    controller.error(new Error("unplugged"));
    await screen.findByRole("button", { name: "Arduino батырмасы" });
  } finally {
    delete (navigator as unknown as { serial?: unknown }).serial;
  }
});

it("2.4: a presentation clicker (PageDown) works as the big button", async () => {
  render(<App offline />);
  fireEvent.change(await screen.findByLabelText("Оқушы"), { target: { value: "B-12" } });
  fireEvent.click(screen.getByRole("button", { name: "Топтау" }));
  fireEvent.change(screen.getByLabelText("Тақырып және мақсат"), { target: { value: "Жабайы және үй жануарлары" } });
  fireEvent.click(screen.getByRole("button", { name: "Бейімдеу" }));
  fireEvent.click(await screen.findByRole("button", { name: "Оқушы режимін ашу" }));
  fireEvent.click(screen.getByRole("button", { name: "Бір батырма" }));
  (document.activeElement as HTMLElement | null)?.blur();
  const first = new KeyboardEvent("keydown", { key: "PageDown", cancelable: true });
  window.dispatchEvent(first);
  expect(first.defaultPrevented).toBe(true);
  expect((document.activeElement as HTMLElement).textContent).toBe("жабайы аңдар");
  await new Promise((r) => setTimeout(r, 320));
  fireEvent.keyDown(window, { key: "PageDown" });
  expect(screen.getByRole("button", { name: "жабайы аңдар" }).getAttribute("aria-pressed")).toBe("true");
});

it("QA: a written answer in the daily routine is accepted by its main word", async () => {
  render(<App offline />);
  fireEvent.change(await screen.findByLabelText("Оқушы"), { target: { value: "C-03" } });
  fireEvent.click(screen.getByRole("button", { name: "Қазақша" }));
  fireEvent.click(screen.getByRole("button", { name: "Күн тәртібі" }));
  fireEvent.change(screen.getByLabelText("Тақырып және мақсат"), { target: { value: "Киіну" } });
  fireEvent.click(screen.getByRole("button", { name: "Бейімдеу" }));
  fireEvent.click(await screen.findByRole("button", { name: "Оқушы режимін ашу" }));
  const box = screen.getByRole("textbox");
  fireEvent.change(box, { target: { value: "күрте" } });
  fireEvent.click(screen.getByRole("button", { name: "Тексеру" }));
  await screen.findByText(/Тағы/);
  fireEvent.change(box, { target: { value: "шалбар" } });
  fireEvent.click(screen.getByRole("button", { name: "Тексеру" }));
  await screen.findByText("Жарайсың!");
});

it("QA: a double tap on «Келесі» moves one task, not two", async () => {
  render(<App offline />);
  fireEvent.click(await screen.findByRole("button", { name: "Бейімдеу" }));
  fireEvent.click(await screen.findByRole("button", { name: "Оқушы режимін ашу" }));
  const total = screen.getByText(/^1 \/ \d+$/).textContent!.split("/")[1].trim();
  const next = screen.getByRole("button", { name: "Келесі" });
  fireEvent.click(next, { detail: 1 });
  fireEvent.click(screen.getByRole("button", { name: "Келесі" }), { detail: 2 });
  expect(screen.getByText("2 / " + total)).toBeTruthy();
});

it("QA: the child's screen has no way into the teacher's sections", async () => {
  render(<App offline />);
  fireEvent.click(await screen.findByRole("button", { name: "Бейімдеу" }));
  expect(screen.getByRole("navigation", { name: "Бөлімдер" })).toBeTruthy();
  fireEvent.click(await screen.findByRole("button", { name: "Оқушы режимін ашу" }));
  expect(screen.queryByRole("navigation", { name: "Бөлімдер" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Оқушылар" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Сабаққа" }));
  expect(screen.getByRole("navigation", { name: "Бөлімдер" })).toBeTruthy();
});

it("QA: a written number may be a word — «бір» is 1", async () => {
  render(<App offline />);
  fireEvent.change(await screen.findByLabelText("Оқушы"), { target: { value: "C-03" } });
  fireEvent.click(screen.getByRole("button", { name: "Қазақша" }));
  fireEvent.click(screen.getByRole("button", { name: "Санау" }));
  fireEvent.change(screen.getByLabelText("Тақырып және мақсат"), { target: { value: "Алмаларды санау" } });
  fireEvent.click(screen.getByRole("button", { name: "Бейімдеу" }));
  fireEvent.click(await screen.findByRole("button", { name: "Оқушы режимін ашу" }));
  const box = screen.getByRole("textbox");
  fireEvent.change(box, { target: { value: "екі" } });
  fireEvent.click(screen.getByRole("button", { name: "Тексеру" }));
  await screen.findByText(/Тағы/);
  // typed without a Kazakh keyboard: «бир» for «бір»
  fireEvent.change(box, { target: { value: "Бир" } });
  fireEvent.click(screen.getByRole("button", { name: "Тексеру" }));
  await screen.findByText("Жарайсың!");
});
