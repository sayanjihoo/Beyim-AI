import { describe, it, expect, afterAll } from "vitest";
import { writeFileSync, mkdirSync } from "node:fs";
import { bank, categories, recognize } from "../src/lib/lesson/bank";
import {
  parentCardFor,
  cardTopic,
  effectiveSkill,
  localMaterial,
  kkPluralAcc,
  kkAcc,
  refusalReason,
  suggestions,
} from "../src/lib/lesson/offline";
import { adapt } from "../src/lib/adaptation/engine";
import { profiles } from "../src/lib/fixtures";
import { countingObjects } from "../src/components/CountingBoard";
import { cases } from "./topic-cases";
const p = adapt(profiles[0], "COUNT", []).params;
const params = { ...p, answerFormat: "CHOOSE" as const };
const records: unknown[] = [];
describe("offline topic acceptance", () => {
  for (const c of cases)
    it(c.topic, () => {
      const actual = effectiveSkill(c.input, c.topic);
      expect(actual).toBe(c.wanted);
      const r = localMaterial({ skill: c.input, topic: c.topic }, params);
      const evidence = r.material.tasks.map((t) => ({
        visual: t.visual[c.lang],
        question: t.steps[0][c.lang],
        answer: t.answer[c.lang],
        options: t.options.map((o) => o[c.lang]),
      }));
      const shown = JSON.stringify(evidence);
      for (const term of c.evidence) expect(shown).toContain(term);
      for (const term of c.forbid ?? []) expect(shown).not.toContain(term);
      expect(r.source).toBe(c.evidence.length ? "demo" : "fallback");
      if (c.evidence.length === 0) {
        expect(evidence).toHaveLength(0);
        expect(r.material.summary[c.lang]).toBe(
          c.lang === "kk" ? "Тақырып танылмады." : "Тема не распознана.",
        );
        expect(suggestions(actual, c.topic)).toHaveLength(4);
      } else {
        expect(r.material.tasks).toHaveLength(params.tasksPerLesson);
        for (const t of r.material.tasks)
          expect(t.options.map((o) => o.ru)).toContain(t.answer.ru);
      }
      records.push({
        topic: c.topic,
        language: c.lang,
        skill: actual,
        status: r.source,
        expected: c.evidence,
        observed: evidence,
        notice: c.evidence.length ? undefined : r.material.summary,
      });
    });
  afterAll(() => {
    mkdirSync("review/evidence", { recursive: true });
    writeFileSync(
      "review/evidence/topic-report.json",
      JSON.stringify(
        {
          expectedCases: cases.length,
          passedCases: records.length,
          cases: records,
        },
        null,
        2,
      ) + "\n",
    );
  });
});
const forms = [
  ["алмаларды", "алма"],
  ["алмасымен", "алма"],
  ["әкесі", "әке"],
  ["әкемнің", "әке"],
  ["атамыз", "ата"],
  ["әжесіне", "әже"],
  ["балаларға", "бала"],
  ["қояндардың", "қоян"],
  ["мысығым", "мысық"],
  ["кітабым", "кітап"],
  ["дәптерлерде", "дәптер"],
  ["қаламмен", "қалам"],
  ["қарындаштар", "қарындаш"],
  ["ұшағымен", "ұшақ"],
  ["автобустардан", "автобус"],
  ["сәбіздерді", "сәбіз"],
  ["қиярмен", "қияр"],
  ["қызанағы", "қызанақ"],
  ["көйлектер", "көйлек"],
  ["қолғабым", "қолғап"],
  ["яблоками", "алма"],
  ["грушах", "алмұрт"],
  ["апельсины", "апельсин"],
  ["морковью", "сәбіз"],
  ["огурцами", "қияр"],
  ["помидорами", "қызанақ"],
  ["картофелем", "картоп"],
  ["папой", "әке"],
  ["мамы", "ана"],
  ["бабушке", "әже"],
  ["детей", "бала"],
  ["книгами", "кітап"],
  ["тетрадях", "дәптер"],
  ["карандашей", "қарындаш"],
  ["автобусах", "автобус"],
  ["самолётом", "ұшақ"],
  ["красные", "қызыл"],
  ["белого", "ақ"],
  ["зелёная", "жасыл"],
  ["перчатками", "қолғап"],
];
it.each(forms)("recognizes %s as %s", (word, lemma) =>
  expect(recognize(word).items.map((c) => c.kk)).toContain(lemma),
);
it("covers the eight categories and avoids substring and duplicate IDs", () => {
  for (const k of Object.keys(categories))
    expect(bank.filter((x) => x.category === k).length).toBeGreaterThanOrEqual(
      15,
    );
  expect(new Set(bank.map((x) => x.id)).size).toBe(bank.length);
  expect(recognize("көкөністер").groups).toContain("vegetable");
  expect(recognize("фруктами").groups).toContain("fruit");
  expect(recognize("китобой алмастыру архитектор").items).toEqual([]);
  // 1.4: a hyphenated compound is one word, not two concepts.
  expect(recognize("Ыдыс-аяқ").items).toEqual([]);
  expect(recognize("Эмоции: радость и грусть").items.map((c) => c.ru)).toEqual(["радость", "грусть"]);
  expect(recognize("Көңіл-күй").named).toContain("emotion");
  expect(recognize("Құстар").named).toContain("bird");
  expect(recognize("Считаем пальчики").items.map((c) => c.ru)).toEqual(["палец"]);
  expect(recognize("голубой").items.map((c) => c.category)).toEqual(["color"]);
});
it("counts ten touch targets and clips answers to the requested range", () => {
  const r = localMaterial(
    { skill: "COUNT", topic: "Счёт яблок до 10" },
    params,
  );
  expect(countingObjects(r.material.tasks.at(-1)!.visual.ru)).toHaveLength(10);
  expect(
    localMaterial({ skill: "COUNT", topic: "Счёт до 11" }, params).material
      .tasks,
  ).toHaveLength(0);
});
it("checks each arithmetic result including zero and rejects out-of-range sums", () => {
  for (const topic of ["0 + 10", "10 + 0", "2 + 3"]) {
    const r = localMaterial({ skill: "ADD", topic }, params);
    for (const t of r.material.tasks) {
      const parts = t.visual.ru
        .split(" + ")
        .map((s) =>
          s === "0" ? 0 : (s.match(/\p{Extended_Pictographic}/gu) ?? []).length,
        );
      const total = parts[0] + parts[1];
      expect(t.steps[0].ru).toContain(parts.join("+"));
      expect(t.answer.ru).toBe(String(total));
      expect(total).toBeLessThanOrEqual(10);
    }
    expect(r.material.home).toEqual(
      localMaterial(
        { skill: "ADD", topic: cardTopic("ADD", r.variant) },
        params,
      ).material.home,
    );
  }
  expect(
    localMaterial({ skill: "ADD", topic: "8 + 9" }, params).material.tasks,
  ).toEqual([]);
});
it("preserves generated and shared home cards for all eight categories", () => {
  for (const item of bank)
    for (const skill of ["READ", "COUNT", "CLASSIFY"] as const) {
      const r = localMaterial({ skill, topic: item.kk }, params);
      expect(r.material.tasks.length).toBeGreaterThan(0);
      // The saved lesson keeps the skill it was actually built with (an emotion word under
      // «Санау» becomes an emotion lesson), and its card is rebuilt with that skill.
      const used = effectiveSkill(skill, item.kk);
      const home = localMaterial(
        { skill: used, topic: cardTopic(used, r.variant) },
        params,
      );
      expect(home.material.home).toEqual(r.material.home);
    }
});

it("keeps the same summary and exercise on the second device for generic and multi-object lessons", () => {
  for (const topic of [
    "Жемістер",
    "Онға дейін санау",
    "Книги и карандаши",
    "Алма, алмұрт",
  ]) {
    const r = localMaterial({ skill: "COUNT", topic }, params);
    expect(parentCardFor("COUNT", r.variant, params)).toEqual({
      home: r.material.home,
      summary: r.material.summary,
    });
  }
});

describe("QA 9.12: words a teacher really types", () => {
  it("Russian genitive plural with a fleeting vowel and Kazakh dropped vowels are recognised", () => {
    // "қайғы" (sorrow) must stay an emotion, not "қайық" (boat).
    expect(recognize("Қуаныш пен қайғы").items.map((c) => c.kk)).toEqual(["қуаныш", "қайғы"]);
    const of = (t: string) => recognize(t).items.map((c) => c.kk);
    expect(of("Считаем 5 кошек")).toContain("мысық");
    expect(of("Считаем 7 машинок")).toContain("ойыншық көлік");
    expect(of("Считаем кукол")).toContain("қуыршақ");
    expect(of("Мұрныңды көрсет")).toContain("мұрын");
    expect(of("Аузыңды аш")).toContain("ауыз");
  });
});

describe("QA 9.12 round 3: refusals explain themselves, pictures count as words", () => {
  it("a picture-only topic is read as the word it stands for", () => {
    const r = localMaterial({ skill: "COUNT", topic: "🍎🍎🍎" }, params);
    expect(r.variant).not.toBe("unknown");
    expect(r.material.tasks.length).toBeGreaterThan(0);
    expect(recognize("🍎").items.map((c) => c.kk)).toEqual(["алма"]);
  });
  it("a shared picture (one bird emoji for many birds) is not guessed", () => {
    expect(recognize("🐦").items).toEqual([]);
  });
  it("«санау» typed under the addition or reading tab means counting", () => {
    expect(effectiveSkill("ADD", "Мысықтарды санау")).toBe("COUNT");
    expect(effectiveSkill("READ", "Считаем машины")).toBe("COUNT");
    expect(effectiveSkill("ADD", "4 + 1 санау")).toBe("ADD");
  });
  it("a refused sum or range says which limit was crossed", () => {
    expect(refusalReason("ADD", "9 + 9")?.ru).toContain("9 + 9 = 18");
    expect(refusalReason("ADD", "5 - 2")?.ru).toContain("Вычитания");
    expect(refusalReason("COUNT", "7 - 2")?.ru).toContain("Вычитания");
    expect(suggestions("COUNT", "Счёт до 100").map((x) => x.ru)).toContain("Считаем: фрукты");
    expect(refusalReason("COUNT", "Счёт до 100")?.kk).toContain("10");
    expect(refusalReason("COUNT", "Алмаларды санау")).toBeUndefined();
  });
});

describe("QA 9.12 round 3: a one-word topic that only names the skill", () => {
  const cases: [Parameters<typeof localMaterial>[0]["skill"], string][] = [
    ["COUNT", "санау"], ["COUNT", "Счёт"], ["ADD", "қосу"], ["ADD", "Сложение"],
    ["READ", "Оқу"], ["READ", "Чтение"], ["CLASSIFY", "Топтау"], ["CLASSIFY", "Группировка"],
    ["EMOTION", "Эмоции"], ["EMOTION", "Сезімдер"], ["ROUTINE", "Режим дня"],
  ];
  for (const [skill, topic] of cases)
    it(skill + " · " + topic, () => {
      const r = localMaterial({ skill, topic }, adapt(profiles[0], skill, []).params);
      expect(r.variant).not.toBe("unknown");
      expect(r.material.tasks.length).toBeGreaterThan(0);
    });
});

describe("QA 9.12 round 4: a grouping card never repeats its group's name", () => {
  const p4 = adapt(profiles[0], "CLASSIFY", []).params;
  for (const topic of ["Көлік пен жануарлар", "Транспорт и животные", "Үй мен киім", "Дом и одежда", "Заттарды топтау"])
    it(topic, () => {
      const r = localMaterial({ skill: "CLASSIFY", topic }, p4);
      expect(r.variant).not.toBe("unknown");
      for (const task of r.material.tasks) {
        const word = task.visual.kk.replace(/^\S+\s/, "");
        expect(word).not.toBe(task.answer.kk);
      }
    });
});

describe("QA 9.12 round 5: a cut or edited parent link asks for a new one", () => {
  const p5 = adapt(profiles[0], "COUNT", []).params;
  for (const [skill, variant] of [["COUNT", "item-fruit-99"], ["READ", "word-99"], ["ADD", "sum-9-9"], ["ADD", "sum-0-0"], ["CLASSIFY", "group-foo-bar"]] as const)
    it(skill + " " + variant, () => {
      const c = parentCardFor(skill, variant, p5);
      expect(c.broken).toBe(true);
      expect(c.home.ru).toBe("Попросите у педагога новую ссылку.");
    });
  it("a real link still works", () => {
    expect(parentCardFor("COUNT", "item-animal-0", p5).broken).toBeUndefined();
    expect(parentCardFor("ADD", "sum-3-2", p5).home.kk).toContain("3+2");
  });
});

describe("QA 9.12 round 6: teachers' everyday counting and adding topics", () => {
  const pc = adapt(profiles[0], "COUNT", []).params;
  it.each(["Счёт предметов", "Сандар 1-10", "Числа 1-5", "Санау 1-ден 5-ке дейін"])("%s gives a counting lesson without a false «not in the bank» note", (topic) => {
    const r = localMaterial({ skill: "COUNT", topic }, pc);
    expect(r.variant).not.toBe("unknown");
    expect(r.notice?.ru ?? "").not.toContain("нет в банке");
  });
  it("«Счёт до 5» no longer says «Счёт» is missing from the bank", () => {
    expect(localMaterial({ skill: "COUNT", topic: "Счёт до 5" }, pc).notice?.ru ?? "").not.toContain("«Счёт»");
  });
  it.each([["Прибавить 1", 1], ["1-ді қосу", 1], ["Прибавляем по 2", 2]] as const)("%s: every task adds %i", (topic, n) => {
    const r = localMaterial({ skill: "ADD", topic }, adapt(profiles[0], "ADD", []).params);
    expect(r.variant).toBe("plus-" + n);
    for (const t of r.material.tasks) expect(t.visual.ru.split(" + ")[1]).toHaveLength(2 * n);
    expect(parentCardFor("ADD", r.variant, pc).broken).toBeUndefined();
    expect(effectiveSkill("COUNT", topic)).toBe("ADD");
  });
  it("keeps the refusal for other letters and syllables", () => {
    for (const topic of ["Буква Б", "Слоги", "Әріптер", "А және Б әрпі"]) {
      expect(localMaterial({ skill: "READ", topic }, pc).variant).toBe("unknown");
      expect(refusalReason("READ", topic)?.ru).toContain("Из букв пока доступна тема «Буква А»");
    }
  });
});

it("recognises letter A in both languages and keeps exercises and homework about the letter", () => {
  for (const topic of ["Буква А", "буква a", "«А» әрпі", "Оқу: А әрпі."]) {
    expect(effectiveSkill("COUNT", topic)).toBe("READ");
    expect(refusalReason("READ", topic)).toBeUndefined();
    expect(localMaterial({ skill: "COUNT", topic }, p).variant).toBe("letter-a");
  }
  for (const answerFormat of ["CHOOSE", "POINT", "SAY", "WRITE"] as const) {
    const params = { ...p, answerFormat, maxSentenceWords: 3, stepsPerTask: 4, tasksPerLesson: 5 };
    const { material, variant } = localMaterial({ skill: "READ", topic: "Буква А" }, params);
    expect(material.tasks).toHaveLength(params.tasksPerLesson);
    for (const [i, task] of material.tasks.entries()) {
      const answer = i === 0 ? "А" : "а";
      expect(task.answer).toEqual({ kk: answer, ru: answer });
      expect(task.visual.kk.startsWith(answer) && task.visual.ru.startsWith(answer)).toBe(true);
      if (answerFormat === "CHOOSE" || answerFormat === "POINT") {
        expect(task.options).toHaveLength(3);
        expect(task.options).toContainEqual(task.answer);
      } else {
        expect(task.options).toEqual([]);
      }
    }
    expect(parentCardFor("READ", variant, params)).toEqual({
      summary: material.summary,
      home: material.home,
    });
  }
});

it("builds syllables with A in both languages and shares the same home exercise", () => {
  for (const topic of ["Слоги с А", "Чтение: слоги с «а».", "А әрпі бар буындар"]) {
    expect(effectiveSkill("COUNT", topic)).toBe("READ");
    expect(refusalReason("READ", topic)).toBeUndefined();
    expect(localMaterial({ skill: "COUNT", topic }, p).variant).toBe("syllables-a");
  }
  const parentParams = adapt(profiles[0], "READ", []).params;
  for (const answerFormat of ["CHOOSE", "POINT", "SAY", "WRITE"] as const) {
    const params = { ...p, answerFormat, maxSentenceWords: 3, stepsPerTask: 4, tasksPerLesson: 5 };
    const { material, variant } = localMaterial({ skill: "READ", topic: "А әрпі бар буындар" }, params);
    expect(material.tasks.map((task) => task.answer.kk)).toEqual(["ма", "па", "ба", "та", "са"]);
    for (const task of material.tasks) {
      expect(task.visual.kk.replaceAll(" + ", "")).toBe(task.answer.kk);
      expect(task.answer.ru).toBe(task.answer.kk);
      if (answerFormat === "CHOOSE" || answerFormat === "POINT") {
        expect(task.options).toHaveLength(3);
        expect(task.options).toContainEqual(task.answer);
      } else expect(task.options).toEqual([]);
    }
    expect(parentCardFor("READ", variant, parentParams)).toEqual({
      summary: material.summary,
      home: material.home,
    });
  }
});

describe("QA 9.12: the parent card names the counted object in proper Kazakh", () => {
  const pc = adapt(profiles[0], "COUNT", []).params;
  it("interest cat: «🐈 Мысықтарды санадық.» / «Екі мысықты сана.»", () => {
    const c = parentCardFor("COUNT", "item-animal-0", pc);
    expect(c.summary.kk).toBe("🐈 Мысықтарды санадық.");
    expect(c.home.kk).toBe("Екі мысықты сана.");
    expect(c.summary.ru).toBe("Считали: 🐈 кот.");
  });
  it.each([["көлік", "Көліктерді", "көлікті"], ["қуыршақ", "Қуыршақтарды", "қуыршақты"], ["сиыр", "Сиырларды", "сиырды"], ["қияр", "Қиярларды", "қиярды"], ["ешкі", "Ешкілерді", "ешкіні"]])(
    "%s", (w, plural, acc) => {
      expect(kkPluralAcc(w)).toBe(plural.toLowerCase());
      expect(kkAcc(w)).toBe(acc);
    },
  );
});

it("an emotion or routine topic typed under «Санау» becomes a life-skill lesson, not counting", () => {
  expect(effectiveSkill("COUNT", "Қуаныш пен мұң")).toBe("EMOTION");
  expect(effectiveSkill("COUNT", "Радость и грусть")).toBe("EMOTION");
  expect(effectiveSkill("COUNT", "Қол жуу")).toBe("ROUTINE");
  expect(effectiveSkill("ADD", "Чистим зубы")).toBe("ROUTINE");
  // Counting and sorting objects stays as it was.
  expect(effectiveSkill("COUNT", "Алмаларды санау")).toBe("COUNT");
  expect(effectiveSkill("COUNT", "Ойыншықтар: доп, қуыршақ")).not.toBe("ROUTINE");
  expect(effectiveSkill("READ", "қуаныш")).toBe("READ");
});
