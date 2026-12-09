import { describe, it, expect, vi } from "vitest";
import { profiles } from "../src/lib/fixtures";
import { adapt } from "../src/lib/adaptation/engine";
import {
  validateMaterial,
  acceptable,
  template,
  type Input,
} from "../src/lib/lesson/material";
import { generate } from "../src/lib/lesson/generate";
import { localMaterial } from "../src/lib/lesson/offline";

const params = adapt(profiles[0], "COUNT", []).params;
const input: Input = {
  code: "A-07",
  topic: "Считаем яблоки",
  language: "ru",
  requestId: crypto.randomUUID(),
  skill: "COUNT",
  mode: "ai",
};
describe("materials", () => {
  it.each(profiles)("all skills have valid local materials for $code", (p) => {
    for (const skill of ["COUNT", "READ", "CLASSIFY"] as const) {
      const a = adapt(p, skill, []).params;
      expect(validateMaterial(template(skill, a), a).tasks.length).toBe(
        a.tasksPerLesson,
      );
    }
  });
  it("uses the topic and carries it into the home exercise", () => {
    const m = localMaterial(input, params);
    expect(m.material.tasks[0].visual.ru).toBe("🍎");
    expect(m.material.home.ru).toContain("яблока");
    expect(m.source).toBe("demo");
    expect(
      localMaterial({ ...input, topic: "Старинная архитектура" }, params)
        .source,
    ).toBe("fallback");
  });
  it.each(["medical", "words", "steps", "format", "answer", "count"])(
    "rejects %s",
    (kind) => {
      const p = { ...params, answerFormat: "CHOOSE" as const },
        m = template("COUNT", p),
        t = m.tasks[0];
      if (kind === "medical") m.home.kk = "дәрі-дәрмек";
      if (kind === "words")
        t.steps[0].ru = "один два три четыре пять шесть семь";
      if (kind === "steps") t.steps = Array(8).fill(t.steps[0]);
      if (kind === "format") t.format = "WRITE";
      if (kind === "answer") t.answer.ru = "30";
      if (kind === "count") m.tasks.pop();
      expect(() => validateMaterial(m, p)).toThrow();
    },
  );
  it("accepts repaired JSON on the final attempt", async () => {
    const ask = vi
      .fn()
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce(template("COUNT", params));
    expect((await generate(input, params, ask)).source).toBe("ai");
    expect(ask).toHaveBeenCalledTimes(3);
  });
  it("falls back after exactly two retries", async () => {
    const ask = vi.fn().mockResolvedValue({});
    expect((await generate(input, params, ask)).source).toBe("fallback");
    expect(ask).toHaveBeenCalledTimes(3);
  });
  it("demo has zero provider calls", async () => {
    const ask = vi.fn();
    expect(
      (await generate({ ...input, mode: "demo" }, params, ask)).source,
    ).toBe("demo");
    expect(ask).not.toHaveBeenCalled();
  });
});

describe("visible adaptation", () => {
  it.each([1, 2, 3, 4])(
    "builds %i distinct actions within the task budget",
    (stepsPerTask) => {
      for (const skill of ["COUNT", "READ", "CLASSIFY"] as const) {
        const lesson = template(skill, { ...params, stepsPerTask });
        for (const task of lesson.tasks) {
          expect(task.steps.length).toBe(stepsPerTask);
          expect(new Set(task.steps.map((s) => s.ru)).size).toBe(stepsPerTask);
        }
      }
    },
  );
  it.each(["Луна и звезда. В небе ракета.", "Ай мен жұлдыз. Зымыран ұшты."])(
    "selects bilingual reading words in input order",
    (topic) => {
      const { material, variant } = localMaterial(
        { skill: "READ", topic },
        params,
      );
      expect(material.tasks.slice(0, 3).map((t) => t.visual.ru)).toEqual([
        "луна",
        "звезда",
        "ракета",
      ]);
      expect(material.tasks[0].visual.kk).toBe("ай");
      expect(material.home.ru).toContain("луна");
      expect(variant).toBe("word-11");
    },
  );
  it("keeps unknown passages out of shared content", () => {
    const v = localMaterial(
      { skill: "READ", topic: "Архитектурный ансамбль" },
      params,
    );
    expect(v.source).toBe("fallback");
    expect(JSON.stringify(v.material)).not.toContain("Архитектурный");
  });
});

describe("QA 9.12 round 5: diagnoses in notes and lessons are caught in both languages", () => {
  it.each(["у ребёнка ЗПР", "ДЦП, рука слабая", "СДВГ, отвлекается", "синдром Дауна", "эпилепсия", "РАС", "Ол дәрі ішті", "дәрілерін ұмытты", "таблетку выпил", "ОВЗ"])(
    "refuses «%s»",
    (t) => expect(acceptable(t)).toBe(false),
  );
  it.each(["+7 707 123 45 67", "87071234567", "8 (707) 123-45-67", "www.example.kz", "мама: a@b.kz"])(
    "refuses contacts «%s»",
    (t) => expect(acceptable(t)).toBe(false),
  );
  it.each(["Санады: 1 2 3 4 5 6 7 8 9 10", "Саусағымен көрсетті.", "Рас, бүгін жақсы оқыды.", "Раскраска понравилась", "Дәрісте отырды", "3 из 4 сам", "Устал к концу, нужна пауза"])(
    "keeps «%s»",
    (t) => expect(acceptable(t)).toBe(true),
  );
});
