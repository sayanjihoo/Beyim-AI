import { describe, it, expect, afterAll } from "vitest";
import { writeFileSync, mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  bank,
  categories,
  subgroups,
  members,
  groupLabel,
  recognize,
  type Category,
} from "../src/lib/lesson/bank";
import {
  additionPlan,
  effectiveSkill,
  localMaterial,
  cardTopic,
  parentCardFor,
} from "../src/lib/lesson/offline";
import { adapt } from "../src/lib/adaptation/engine";
import { profiles } from "../src/lib/fixtures";
import { countingObjects, rowsOfFive } from "../src/components/CountingBoard";
import { cases } from "./topic-cases";
import { holdout, type Holdout } from "./holdout-topics";
import type { Skill } from "../src/lib/adaptation/types";

const base = adapt(profiles[0], "COUNT", []).params;
const params = { ...base, answerFormat: "CHOOSE" as const };
const strip = (s: string) => s.replace(/^[^\p{L}\d]+/u, "");
type Verdict = "верно" | "неверно" | "не распознано";
interface Row {
  group: string;
  topic: string;
  lang: "kk" | "ru";
  skill: Skill;
  shown: string;
  verdict: Verdict;
  problems: string[];
}
const rows: Row[] = [];
function judge(h: Holdout, group: string): Row {
  const r = localMaterial({ skill: h.input, topic: h.topic }, params);
  const l = h.lang;
  const skill = effectiveSkill(h.input, h.topic);
  const tasks = r.material.tasks;
  const text = JSON.stringify(
    tasks.map((t) => [t.visual[l], t.steps[0][l], t.answer[l], t.options.map((o) => o[l])]),
  );
  const notice = r.notice?.[l] ?? "";
  const problems: string[] = [];
  if (skill !== h.wanted) problems.push("навык " + skill + " вместо " + h.wanted);
  if (tasks.length) {
    (h.first ?? []).forEach((w, i) => {
      if (strip(tasks[i]?.visual[l] ?? "") !== w)
        problems.push("задание " + (i + 1) + ": «" + tasks[i]?.visual[l] + "» вместо «" + w + "»");
    });
    for (const w of h.contains ?? [])
      if (!text.includes(w)) problems.push("нет «" + w + "»");
    if (h.anyOf && !h.anyOf.some((w) => text.includes(w)))
      problems.push("нет ни одного из " + h.anyOf.join(", "));
    for (const w of h.forbid ?? [])
      if (text.includes(w)) problems.push("лишнее «" + w + "»");
    if (h.notice && !notice.includes(h.notice)) problems.push("нет пометки о «" + h.notice + "»");
    if (h.sum) {
      const [a, b, s] = h.sum;
      if (!tasks[0].steps[0][l].startsWith(a + "+" + b) || tasks[0].answer[l] !== String(s))
        problems.push("первое задание не " + a + "+" + b + "=" + s);
    }
  }
  const verdict: Verdict = !tasks.length
    ? "не распознано"
    : problems.length
      ? "неверно"
      : "верно";
  const shown = tasks.length
    ? tasks
        .map((t) =>
          skill === "ADD"
            ? t.steps[0][l].split(".")[0] + "=" + t.answer[l]
            : skill === "COUNT"
              ? t.visual[l]
              : t.visual[l] + "→" + t.answer[l],
        )
        .join("; ") + (notice ? " | педагогу: " + notice : "")
    : r.material.summary[l];
  return { group, topic: h.topic, lang: l, skill, shown, verdict, problems };
}

describe("topic accuracy: old cases, jury topics and holdout topics", () => {
  for (const c of cases) {
    const jury = cases.indexOf(c) >= 20;
    it((jury ? "jury: " : "old: ") + c.topic, () => {
      const row = judge(
        {
          lang: c.lang,
          topic: c.topic,
          input: c.input,
          wanted: c.wanted,
          contains: c.evidence,
          forbid: c.forbid,
          unknown: c.evidence.length ? undefined : true,
        },
        jury ? "жюри" : "старая",
      );
      rows.push(row);
      expect(row.problems).toEqual([]);
      expect(row.verdict).toBe(c.evidence.length ? "верно" : "не распознано");
    });
  }
  for (const h of holdout)
    it("holdout: " + h.topic, () => {
      const row = judge(h, "holdout");
      rows.push(row);
      expect(row.problems).toEqual([]);
      expect(row.verdict).toBe(h.unknown ? "не распознано" : "верно");
    });
  afterAll(() => {
    mkdirSync("review/evidence", { recursive: true });
    const count = (v: Verdict) => rows.filter((r) => r.verdict === v).length;
    const lines = [
      "Бейім AI 1.2 · офлайн-распознавание тем (npm test пишет этот файл)",
      "Профиль A-07, формат ответа CHOOSE. Колонки: № | группа | язык | тема → навык → что показано → вердикт",
      "Группы: старая = 20 тем этапа 1; жюри = 5 тем с ошибками из оценки; holdout = 25 тем, записанных до исправления (tests/holdout-topics.ts).",
      "«не распознано» у тем, для которых в банке нет понятий, — ожидаемый честный ответ.",
      "Честно: holdout-темы закоммичены до исправления, но исправление писалось с ними перед глазами. Это не слепая оценка; слепую проверку новыми темами делает жюри.",
      `Итого: ${rows.length} тем · верно ${count("верно")} · неверно ${count("неверно")} · не распознано ${count("не распознано")}`,
      "",
      ...rows.map(
        (r, i) =>
          `${i + 1} | ${r.group} | ${r.lang} | ${r.topic} → ${r.skill} → ${r.shown} → ${r.verdict}` +
          (r.problems.length ? " (" + r.problems.join("; ") + ")" : ""),
      ),
    ];
    writeFileSync("review/evidence/topics.txt", lines.join("\n") + "\n");
  });
});

describe("stage 1-FIX rules", () => {
  const allTopics = [...cases.map((c) => [c.topic, c.input] as const), ...holdout.map((h) => [h.topic, h.input] as const)];
  it("family words are separate concepts and the child sees the teacher's word", () => {
    for (const w of ["апа", "әже", "ата", "аға", "әпке", "іні", "қарындас", "сіңлі", "ана", "әке"]) {
      const items = recognize(w).items;
      expect(items).toHaveLength(1);
      expect(items[0].kk).toBe(w);
    }
    expect(recognize("апамның").items[0].kk).toBe("апа");
    expect(recognize("отец").items[0].ru).toBe("отец");
    expect(recognize("собака").items[0].ru).toBe("собака");
    // A generic Russian word without a Kazakh equivalent is not replaced by a narrower one.
    expect(recognize("сестра").items).toEqual([]);
  });
  it("shows a word at most twice per lesson for every profile", () => {
    for (const p of profiles)
      for (const [topic, input] of [...allTopics, ...bank.map((c) => [c.kk, "READ"] as const)]) {
        const skill = effectiveSkill(input, topic);
        if (skill !== "READ" && skill !== "CLASSIFY") continue;
        const a = adapt(p, skill, []).params;
        const tasks = localMaterial({ skill: input, topic }, a).material.tasks;
        const seen = new Map<string, number>();
        for (const t of tasks) seen.set(t.visual.kk, (seen.get(t.visual.kk) ?? 0) + 1);
        for (const [w, n] of seen) expect(n, topic + ": " + w).toBeLessThanOrEqual(2);
      }
  });
  it("tells the teacher which words came from the topic and which from the group", () => {
    const r = localMaterial({ skill: "READ", topic: "Ойыншықтар: доп" }, params);
    expect(r.notice?.kk).toContain("Тақырыптан танылды: доп");
    expect(r.notice?.kk).toContain("«ойыншық» тобынан");
    expect(r.material.tasks[0].visual.kk).toBe("доп");
  });
  it("counts the named object for the whole lesson or says it is missing", () => {
    const r = localMaterial({ skill: "COUNT", topic: "Текшелерді 8-ге дейін санау" }, params);
    expect(new Set(r.material.tasks.flatMap((t) => countingObjects(t.visual.kk)))).toEqual(new Set(["🧱"]));
    expect(countingObjects(r.material.tasks.at(-1)!.visual.kk)).toHaveLength(8);
    const m = localMaterial({ skill: "COUNT", topic: "Считаем облачка до 4" }, params);
    expect(m.notice?.ru).toContain("«облачка» нет в банке");
    // A bare skill name takes the object from the child's interest and says so.
    const g = localMaterial({ skill: "COUNT", topic: "Онға дейін санау" }, params);
    expect(g.notice?.ru).toMatch(/^По интересу ученика: /);
    for (const [theme, emoji] of [["ANIMALS", "🐈"], ["NATURE", "🍎"], ["SPACE", "👩‍🚀"]] as const)
      expect(countingObjects(localMaterial({ skill: "COUNT", topic: "Санау" }, { ...params, interestTheme: theme }).material.tasks[0].visual.kk)).toEqual([emoji]);
  });
  it("offers counting options without zero, with neighbours inside 1..max", () => {
    for (const topic of ["Санау 1-ге дейін", "Счёт до 2", "Счёт до 5", "Счёт до 10", "Алмаларды санау"]) {
      const r = localMaterial({ skill: "COUNT", topic }, params);
      const max = Number(topic.match(/\d+/)?.[0] ?? 10);
      for (const t of r.material.tasks) {
        const n = Number(t.answer.ru);
        const values = t.options.map((o) => Number(o.ru));
        expect(values).not.toContain(0);
        expect(values).toContain(n);
        for (const x of values) if (x !== n) expect(Math.abs(x - n)).toBeLessThanOrEqual(2);
        if (max >= 2) for (const x of values) expect(x).toBeLessThanOrEqual(max);
      }
    }
  });
  it("lays out more than five counters as rows of five", () => {
    expect(countingObjects("👩‍🏫👩‍🏫👩‍🏫")).toHaveLength(3);
    expect(rowsOfFive(countingObjects("🎈".repeat(7))).map((r) => r.length)).toEqual([5, 2]);
    expect(rowsOfFive(countingObjects("🎈".repeat(10))).map((r) => r.length)).toEqual([5, 5]);
    expect(rowsOfFive(countingObjects("🎈".repeat(4)))).toHaveLength(1);
  });
  it("parses addition forms and keeps the teacher's example first", () => {
    const forms: [string, Skill, number, number][] = [
      ["3 + 4", "COUNT", 3, 4],
      ["Есеп: 2 қосу 5", "COUNT", 2, 5],
      ["Сложение: 1 плюс 6", "READ", 1, 6],
      ["Сложи 3 и 3", "COUNT", 3, 3],
      ["Қосу: 4 және 2", "COUNT", 4, 2],
      ["2 банана плюс 2 банана", "COUNT", 2, 2],
      ["5 и 4", "ADD", 5, 4],
    ];
    for (const [topic, input, a, b] of forms) {
      expect(effectiveSkill(input, topic), topic).toBe("ADD");
      const t = localMaterial({ skill: input, topic }, params).material.tasks;
      expect(t[0].steps[0].ru.startsWith(a + "+" + b), topic).toBe(true);
      expect(t[0].answer.ru).toBe(String(a + b));
    }
    expect(effectiveSkill("COUNT", "Санау 1 мен 5 арасында")).toBe("COUNT");
    for (const [a, b] of [[2, 3], [9, 1], [1, 1], [5, 5], [0, 10]]) {
      const plan = additionPlan(a, b, 5);
      expect(plan[0]).toEqual([a, b]);
      expect(new Set(plan.map((x) => x.join("+"))).size).toBe(5);
      for (const [x, y] of plan.slice(1)) {
        expect(x).toBeGreaterThanOrEqual(1);
        expect(y).toBeGreaterThanOrEqual(1);
        expect(x + y).toBeLessThanOrEqual(10);
      }
    }
  });
  it("classifies only into groups taken from the topic", () => {
    const check = (topic: string, want: string[]) => {
      const r = localMaterial({ skill: "CLASSIFY", topic }, params);
      expect(r.material.tasks.length, topic).toBeGreaterThan(0);
      expect(r.material.tasks[0].options.map((o) => o.kk).sort(), topic).toEqual([...want].sort());
    };
    check("Үй және жабайы жануарларды топтастыр", ["үй жануарлары", "жабайы аңдар"]);
    check("Жануарларды топтастыр", ["үй жануарлары", "жабайы аңдар"]);
    check("Көкөністерді топтастыр", ["көкөніс", "жеміс"]);
    check("Көліктерді топтастыр", ["көлік", "басқа"]);
    check("Ауа райы мен жыл мезгілдері", ["ауа райы", "жыл мезгілі"]);
    expect(localMaterial({ skill: "CLASSIFY", topic: "Геометриялық фигуралар" }, params).material.tasks).toEqual([]);
    // The "other" side never shows an object of the named group.
    const r = localMaterial({ skill: "CLASSIFY", topic: "Мектеп заттары" }, params);
    for (const t of r.material.tasks)
      if (t.answer.kk === "басқа") expect(members("school").map((c) => c.emoji)).not.toContain(t.visual.kk.split(" ")[0]);
  });
  it("drops the extra 'say the answer' step after 'read the word' in the SAY format", () => {
    const a = adapt(profiles[0], "READ", []).params;
    expect(a.answerFormat).toBe("SAY");
    const r = localMaterial({ skill: "READ", topic: "Отбасы: әке, ана" }, a);
    for (const t of r.material.tasks) {
      expect(t.steps[0].kk).toBe("Сөзді оқы.");
      expect(t.steps.map((s) => s.kk)).not.toContain("Жауапты айт.");
    }
    const legacy = localMaterial({ skill: "READ", topic: "Ай мен жұлдыз" }, a);
    for (const t of legacy.material.tasks) expect(t.steps.map((s) => s.kk)).not.toContain("Жауапты айт.");
  });
  it("has at least 12 bilingual concepts with a picture in every new group", () => {
    const groups = [
      ...(["toy", "home", "job", "season", "weather", "body", "food", "emotion", "bird"] as Category[]),
      ...(Object.keys(subgroups) as (keyof typeof subgroups)[]),
    ];
    for (const g of groups) {
      const list = members(g);
      expect(list.length, g).toBeGreaterThanOrEqual(12);
      for (const c of list) {
        expect(c.kk.trim()).not.toBe("");
        expect(c.ru.trim()).not.toBe("");
        expect(c.emoji).toMatch(/\p{Extended_Pictographic}/u);
      }
      expect(groupLabel(g).every((s) => s.length > 0)).toBe(true);
    }
    expect(Object.keys(categories)).toHaveLength(17);
  });
  it("keeps every shared card reproducible for subgroups and 'other'", () => {
    for (const topic of ["Жабайы және үй жануарлары", "Киімдерді топтастыр", "Үй жануарлары"]) {
      const r = localMaterial({ skill: "CLASSIFY", topic }, params);
      expect(parentCardFor("CLASSIFY", r.variant, params)).toEqual({
        summary: r.material.summary,
        home: r.material.home,
      });
      expect(cardTopic("CLASSIFY", r.variant).length).toBeGreaterThan(0);
    }
  });
});

describe("law 2: no test topic is written into src/", () => {
  const files: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx|json|css)$/.test(f)) files.push(p);
    }
  };
  walk("src");
  const source = files.map((f) => readFileSync(f, "utf8")).join("\n").toLowerCase();
  // Subject names drive skill detection ("Ана тілі" = reading lesson); they are not topics.
  const subjects = ["ана тілі"];
  const dictionary = new Set(
    [
      ...subjects,
      ...bank.flatMap((c) => [c.kk, c.ru]),
      ...Object.values(categories).flatMap((c) => [c[0], c[1]]),
      ...Object.values(subgroups).flatMap((s) => [...s.label]),
    ].map((s) => s.toLowerCase()),
  );
  const topics = [...cases.map((c) => c.topic), ...holdout.map((h) => h.topic)];
  const fragments = topics.flatMap((t) => [
    t,
    ...t.split(/[:.,;!?=]/u).map((s) => s.trim()).filter((s) => s.split(/\s+/).length >= 2),
  ]);
  it.each(fragments)("%s is absent from src/ (dictionary words excepted)", (f) => {
    const s = f.toLowerCase();
    if (dictionary.has(s)) return;
    expect(source.includes(s)).toBe(false);
  });
});
