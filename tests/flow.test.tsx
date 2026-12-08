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
