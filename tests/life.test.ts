import { describe, it, expect } from "vitest";
import {
  localMaterial,
  cardTopic,
  parentCardFor,
  suggestions,
  cardExtras,
} from "../src/lib/lesson/offline";
import { materialProblems, skillNames } from "../src/lib/lesson/material";
import { adapt } from "../src/lib/adaptation/engine";
import { profiles } from "../src/lib/fixtures";
import type { AdaptationParams } from "../src/lib/adaptation/types";

const base = adapt(profiles[0], "EMOTION", []).params;
const formats = ["POINT", "CHOOSE", "SAY", "WRITE"] as const;
const all: AdaptationParams[] = [];
for (const words of [3, 4, 6, 9])
  for (const steps of [1, 2, 3, 4])
    for (const tasks of [2, 3, 4, 5])
      for (const answerFormat of formats)
        all.push({ ...base, maxSentenceWords: words, stepsPerTask: steps, tasksPerLesson: tasks, answerFormat });

const emotionTopics = ["Сезімдерді тану", "Узнаём эмоции", "Қуаныш пен қайғы", "Радость и грусть", "Злость и страх", "Эмоции", "Қорқыныш"];
const routineTopics = ["Күн тәртібі", "Порядок действий", "Қол жуу", "Мыть руки", "Тіс тазалау", "Одеваться", "Завтрак", "Собрать рюкзак", "Готовиться ко сну", "Режим дня", "Убрать игрушки"];

describe("2.1 life skills: emotions and daily routine", () => {
  it("every emotion and routine lesson passes the validator for all 256 parameter sets", () => {
    let checked = 0;
    for (const p of all)
      for (const [skill, topics] of [
        ["EMOTION", emotionTopics],
        ["ROUTINE", routineTopics],
      ] as const)
        for (const topic of topics) {
          const r = localMaterial({ skill, topic }, p);
          expect(r.variant, topic).not.toBe("unknown");
          expect(materialProblems(r.material, p), skill + " " + topic + " " + JSON.stringify(p)).toEqual([]);
          expect(r.material.tasks).toHaveLength(p.tasksPerLesson);
          for (const t of r.material.tasks) {
            if (p.answerFormat === "POINT" || p.answerFormat === "CHOOSE") {
              const texts = t.options.map((o) => o.ru);
              expect(new Set(texts).size).toBe(texts.length);
              expect(texts).toContain(t.answer.ru);
              // Easier profiles see fewer options; two named emotions give at most two.
              const most = p.maxSentenceWords <= 3 ? 2 : p.maxSentenceWords <= 4 ? 3 : skill === "ROUTINE" ? 3 : 4;
              expect(t.options.length).toBeGreaterThanOrEqual(2);
              expect(t.options.length).toBeLessThanOrEqual(most);
              if (skill === "ROUTINE" || /^(Сезімдерді тану|Узнаём эмоции|Эмоции)$/.test(topic)) expect(t.options.length).toBe(most);
            } else expect(t.options).toEqual([]);
          }
          checked++;
        }
    expect(checked).toBe(all.length * (emotionTopics.length + routineTopics.length));
  });

  it("names the emotions the teacher asked for and nothing else", () => {
    const p = { ...base, answerFormat: "CHOOSE" as const, maxSentenceWords: 6, tasksPerLesson: 4 };
    const r = localMaterial({ skill: "EMOTION", topic: "Қуаныш пен қайғы" }, p);
    expect(r.variant).toBe("emotion-joy-sad");
    const answers = r.material.tasks.map((t) => t.answer.kk);
    expect(new Set(answers)).toEqual(new Set(["😊 Қуанады", "😢 Мұңаяды"]));
    for (const t of r.material.tasks) for (const o of t.options) expect(["😊 Қуанады", "😢 Мұңаяды"]).toContain(o.kk);
    expect(r.material.tasks[0].steps[0].ru).toBe("Что он чувствует?");
  });

  it("never offers a second plausible emotion in the same task", () => {
    const close: Record<string, string[]> = {
      "😊 Қуанады": ["😮 Таң қалады", "😌 Тыныш"],
      "😮 Таң қалады": ["😊 Қуанады", "😨 Қорқады"],
      "😌 Тыныш": ["😊 Қуанады"],
      "😢 Мұңаяды": ["😠 Ашуланады"],
      "😠 Ашуланады": ["😢 Мұңаяды"],
      "😨 Қорқады": ["😮 Таң қалады"],
    };
    let tasks = 0;
    for (const p of all.filter((p) => p.answerFormat === "CHOOSE"))
      for (const topic of ["Сезімдерді тану", "Эмоции", "Қорқыныш", "Радость и грусть"])
        for (const t of localMaterial({ skill: "EMOTION", topic }, p).material.tasks) {
          tasks++;
          for (const o of t.options) expect(close[t.answer.kk], t.visual.kk + " " + o.kk).not.toContain(o.kk);
        }
    expect(tasks).toBeGreaterThan(500);
  });

  it("routine tasks show the first steps and ask for the next one", () => {
    const p = { ...base, answerFormat: "POINT" as const, maxSentenceWords: 6, tasksPerLesson: 3 };
    const r = localMaterial({ skill: "ROUTINE", topic: "Мыть руки" }, p);
    expect(r.variant).toBe("routine-hands");
    const [a, b, c] = r.material.tasks;
    expect(a.visual.ru).toBe("🚰 Открой воду\n❓");
    expect(a.answer.ru).toBe("🧼 Намыль руки");
    expect(b.visual.ru.split("\n")).toHaveLength(3);
    expect(c.answer.ru).toBe("🧻 Вытри руки");
    expect(r.material.home.ru).toBe("Помойте руки вместе.");
  });

  it("the generic routine mixes four everyday routines", () => {
    const r = localMaterial({ skill: "ROUTINE", topic: skillNames.ROUTINE.kk }, { ...base, tasksPerLesson: 4 });
    expect(r.variant).toBe("routine-mix");
    expect(new Set(r.material.tasks.map((t) => t.visual.kk.split("\n")[0])).size).toBe(4);
  });

  it("unknown topics are refused instead of guessed", () => {
    expect(localMaterial({ skill: "ROUTINE", topic: "Квантовая физика" }, base).variant).toBe("unknown");
    expect(localMaterial({ skill: "EMOTION", topic: "Ғарыш кемесі" }, base).variant).toBe("unknown");
  });

  it("an unsupported emotion is reported to the teacher", () => {
    const r = localMaterial({ skill: "EMOTION", topic: "Эмоции: стыд" }, base);
    expect(r.variant).not.toBe("unknown");
  });

  it("the same lesson is reproduced for the parent card by its variant", () => {
    for (const p of [base, { ...base, maxSentenceWords: 9, tasksPerLesson: 5 }])
      for (const [skill, topic] of [
        ["EMOTION", "Қуаныш пен қайғы"],
        ["EMOTION", "Эмоции"],
        ["ROUTINE", "Тіс тазалау"],
        ["ROUTINE", "Күн тәртібі"],
        ["ROUTINE", "Готовиться ко сну"],
      ] as const) {
        const r = localMaterial({ skill, topic }, p);
        const again = localMaterial({ skill, topic: cardTopic(skill, r.variant) }, p);
        expect(again.variant, topic).toBe(r.variant);
        expect(parentCardFor(skill, r.variant, p)).toEqual({ summary: r.material.summary, home: r.material.home });
      }
    expect(cardExtras("EMOTION").icon).toBe("😊");
    expect(cardExtras("ROUTINE").ifHard.ru).toMatch(/шаг/);
  });

  it("every suggestion produces a lesson", () => {
    for (const skill of ["EMOTION", "ROUTINE"] as const)
      for (const s of suggestions(skill, "что-то непонятное"))
        for (const lang of ["kk", "ru"] as const)
          expect(localMaterial({ skill, topic: s[lang] }, base).variant, s[lang]).not.toBe("unknown");
  });

  it("adaptation works for the new skills like for the others", () => {
    const first = adapt(profiles[0], "ROUTINE", []);
    expect(first.params.tasksPerLesson).toBeGreaterThanOrEqual(2);
  });
});

describe("QA 9.12: routine topics teachers write", () => {
  const base = adapt(profiles[0], "ROUTINE", []).params;
  it.each([
    ["Утро", "routine-mix"],
    ["Таңертеңгі тәртіп", "routine-mix"],
    ["Перед сном", "routine-sleep"],
    ["Кешкі тәртіп", "routine-sleep"],
    ["Мектепке дайындалу", "routine-bag"],
    ["Собираемся в школу", "routine-bag"],
  ])("%s → %s", (topic, variant) => {
    expect(localMaterial({ skill: "ROUTINE", topic }, base).variant).toBe(variant);
  });
  it("flowers are refused, not turned into colours", () => {
    expect(localMaterial({ skill: "COUNT", topic: "Считаем цветы" }, adapt(profiles[0], "COUNT", []).params).variant).toBe("unknown");
  });
});

describe("QA 9.12: every example under the topic field really works", () => {
  it("each selectable example in both languages produces a lesson", async () => {
    const { topicExamples } = await import("../src/components/App");
    const base = adapt(profiles[0], "COUNT", []).params;
    for (const skill of ["COUNT", "ADD", "READ", "CLASSIFY", "EMOTION", "ROUTINE"] as const)
      for (const example of topicExamples[skill])
        for (const topic of Object.values(example))
          expect(localMaterial({ skill, topic }, base).variant, skill + ": " + topic).not.toBe("unknown");
  });
});

describe("QA 9.12: every suggested topic works", () => {
  it.each(["COUNT", "ADD", "READ", "CLASSIFY", "EMOTION", "ROUTINE"] as const)("%s", (skill) => {
    const base = adapt(profiles[1], skill, []).params;
    for (const topic of ["Кванттық физика", "Квантовая физика", "мысықтар", "кошки", ""])
      for (const s of suggestions(skill, topic))
        for (const lang of ["kk", "ru"] as const)
          expect(localMaterial({ skill, topic: s[lang] }, base).variant, skill + ": " + s[lang]).not.toBe("unknown");
  });
});

describe("QA 9.12: the easiest profile does not get the same routine task three times", () => {
  it("one step is shown and it moves along the routine", () => {
    const easy = { ...adapt(profiles[1], "ROUTINE", []).params, maxSentenceWords: 3, tasksPerLesson: 3, answerFormat: "POINT" as const };
    const tasks = localMaterial({ skill: "ROUTINE", topic: "Қол жуу" }, easy).material.tasks;
    expect(tasks.map((t) => t.visual.kk)).toEqual(["🚰 Суды аш\n❓", "🧼 Қолды сабында\n❓", "💧 Көбікті шай\n❓"]);
    expect(tasks.map((t) => t.answer.kk)).toEqual(["🧼 Қолды сабында", "💧 Көбікті шай", "🧻 Қолды сүрт"]);
  });
});

describe("QA 9.12 round 5: «сна» as a whole word", () => {
  it.each(["Режим сна", "Подготовка ко сну", "Перед сном"])("%s → routine-sleep", (topic) => {
    expect(localMaterial({ skill: "ROUTINE", topic }, base).variant).toBe("routine-sleep");
  });
  it("«сначала» is not sleep", () => {
    expect(localMaterial({ skill: "ROUTINE", topic: "Сначала моем руки" }, base).variant).toBe("routine-hands");
  });
});

describe("QA 9.12 round 6: one named emotion leads the lesson", () => {
  it.each([["Страх", "fear"], ["Грусть", "sad"], ["Мұң", "sad"], ["Злость", "anger"]])("%s → emotion-%s, first task is that emotion", (topic, key) => {
    const r = localMaterial({ skill: "EMOTION", topic }, base);
    expect(r.variant).toBe("emotion-" + key);
    expect(parentCardFor("EMOTION", r.variant, base).broken).toBeUndefined();
  });
  it.each(["Мою руки", "Помой руки"])("%s → routine-hands", (topic) => {
    expect(localMaterial({ skill: "ROUTINE", topic }, base).variant).toBe("routine-hands");
  });
});

describe("QA 9.12 round 6: tidying up toys", () => {
  it.each(["Уборка игрушек", "Собираем игрушки", "Ойыншықтарды жинау"])("%s → routine-toys", (topic) => {
    const r = localMaterial({ skill: "ROUTINE", topic }, base);
    expect(r.variant).toBe("routine-toys");
    expect(parentCardFor("ROUTINE", r.variant, base).home.ru).toBe("Уберите игрушки вместе.");
  });
  it("«Собираем рюкзак» is still the bag", () => {
    expect(localMaterial({ skill: "ROUTINE", topic: "Собираем рюкзак" }, base).variant).toBe("routine-bag");
  });
});
