import {
  bank,
  categories,
  recognize,
  type Category,
  type Concept,
} from "./bank";
import { legacyMaterial, legacyCardTopic } from "./legacy";
import {
  pair,
  skillNames,
  template,
  validateMaterial,
  lessonWords,
  type Input,
  type Material,
} from "./material";
import type { AdaptationParams, Skill } from "../adaptation/types";

type Topic = Pick<Input, "skill" | "topic">;
const addition = /([0-9]+)\s*\+\s*([0-9]+)/u;
const defaultItem = bank.find((c) => c.kk === "алма")!;
const numbers = (digits: number[]) =>
  digits.map((n) => pair(String(n), String(n)));
export function effectiveSkill(skill: Skill, topic: string): Skill {
  if (addition.test(topic) || /^(?:қосу|сложение)(?:\s|:|$)/iu.test(topic))
    return "ADD";
  if (/^(?:ана тілі|чтение|оқу)(?:\s|:|$)/iu.test(topic)) return "READ";
  if (
    /(?:топтастыр|сұрыпта|классификац|группиров|раздели на группы)/iu.test(
      topic,
    )
  )
    return "CLASSIFY";
  if (skill === "COUNT" && !/сана|сч[еиё]|посчит/iu.test(topic)) {
    const groups = recognize(topic).groups;
    if (groups.includes("fruit") && groups.includes("vegetable"))
      return "CLASSIFY";
  }
  return skill;
}
const defaults: Record<Skill, Category> = {
  COUNT: "fruit",
  READ: "family",
  ADD: "fruit",
  CLASSIFY: "vegetable",
};
const otherCategory = (group: Category): Category =>
  group === "fruit"
    ? "vegetable"
    : group === "vegetable"
      ? "fruit"
      : group === "school"
        ? "transport"
        : "school";
function choices(correct: number, cap: number, i: number) {
  const values = [
    correct,
    (correct + 1) % (cap + 1),
    (correct + 2) % (cap + 1),
  ];
  return numbers(i % 2 ? values : [values[1], values[0], values[2]]);
}
function unknown() {
  // No child task is offered until the teacher selects a supported alternative.
  const message = pair("Тақырып танылмады.", "Тема не распознана.");
  return {
    source: "fallback" as const,
    variant: "unknown",
    material: {
      tasks: [],
      schedule: [],
      summary: message,
      home: message,
    } satisfies Material,
  };
}
function named(c: Concept) {
  return pair(c.emoji + " " + c.kk, c.emoji + " " + c.ru);
}
const legacyDefault = (v: Topic) =>
  v.topic.trim() === "Беске дейін санау" || v.topic.trim() === "Счёт до пяти";
export function localMaterial(v: Topic, p: AdaptationParams) {
  const skill = effectiveSkill(v.skill, v.topic);
  const parsed = recognize(v.topic);
  const digits = v.topic.match(addition);
  const invalidSum =
    digits &&
    (+digits[1] + +digits[2] > 10 || /[-−]\s*\d|\d[.,]\d|\+.*\+/.test(v.topic));
  if (skill === "ADD" && invalidSum) return unknown();
  const range = v.topic.match(
    /(?:до\s+|дейін\s+)(\d+)|(\d+)\s*(?:-?ға|-?ге|-?қа|-?ке)?\s*дейін/iu,
  );
  const max = range ? Number(range[1] ?? range[2]) : legacyDefault(v) ? 5 : 10;
  if (skill === "COUNT" && (max > 10 || max < 1)) return unknown();
  const generic =
    Object.values(skillNames[skill]).includes(v.topic.trim()) ||
    legacyDefault(v);
  const spoons = /қасық|ложк/iu.test(v.topic);
  if (skill === "READ" && !parsed.groups.length) {
    const old = legacyMaterial({ ...v, skill }, p);
    if (old.variant.startsWith("word-")) return old;
  }
  if (
    !parsed.groups.length &&
    !generic &&
    !(skill === "ADD" && (digits || /қосу|сложени/iu.test(v.topic))) &&
    !(
      skill === "COUNT" &&
      (range || spoons || /сч[её]т до десяти|онға дейін санау/iu.test(v.topic))
    )
  )
    return unknown();
  const primary = parsed.groups[0] ?? defaults[skill];
  const secondary =
    parsed.groups.find((g) => g !== primary) ?? otherCategory(primary);
  const all = bank.filter((c) => c.category === primary);
  const pool = parsed.items.length ? parsed.items : all;
  const first = pool[0] ?? defaultItem;
  const base = template(skill === "ADD" ? "COUNT" : skill, p);
  const selectable = ["CHOOSE", "POINT"].includes(p.answerFormat);
  const sum = digits ? [Number(digits[1]), Number(digits[2])] : [2, 3];
  let variant = "item-" + first.id;
  const source = "demo" as const;
  if (skill === "COUNT")
    variant = spoons
      ? "spoon"
      : parsed.items.length === 1 && first.kk === "алма"
        ? "apple"
        : variant;
  if (skill === "CLASSIFY") variant = "group-" + primary + "-" + secondary;
  if (skill === "ADD") variant = "sum-" + sum.join("-");
  const label = (g: Category) => pair(categories[g][0], categories[g][1]);
  base.tasks.forEach((task, i) => {
    const item = pool[i % pool.length];
    const focus = pair(item.kk, item.ru);
    if (skill === "COUNT" || skill === "ADD") {
      // With an explicit upper limit the final activity reaches it; the old five-object demo keeps its sequence.
      const bounded = !!range || /десяти|онға/iu.test(v.topic);
      const n = bounded
        ? Math.max(1, Math.round(1 + (i * (max - 1)) / (base.tasks.length - 1)))
        : Math.min(i + 1, max);
      const icon = spoons ? "🥄" : item.emoji;
      let answer = n;
      if (skill === "COUNT") task.visual = pair(icon.repeat(n), icon.repeat(n));
      else {
        const a = i === 0 ? sum[0] : (sum[0] + i) % 11,
          b = i === 0 ? sum[1] : Math.min(sum[1], 10 - a);
        const group = (n: number) => (n ? icon.repeat(n) : "0");
        const visual = group(a) + " + " + group(b);
        task.visual = pair(visual, visual);
        answer = a + b;
        task.steps[0] = pair(
          a + "+" + b + ". Барлығы нешеу?",
          a + "+" + b + ". Сколько всего?",
        );
        task.hint = pair("Екі топты қос.", "Соедини обе группы.");
      }
      task.answer = numbers([answer])[0];
      task.options = selectable
        ? choices(answer, skill === "COUNT" ? max : 10, i)
        : [];
      if (max === 1 && skill === "COUNT" && selectable)
        task.options = numbers([0, 1]);
    } else if (skill === "READ") {
      task.visual = focus;
      task.steps[0] =
        p.maxSentenceWords === 3
          ? pair("Тыңда: " + item.kk + ".", "Послушай: " + item.ru + ".")
          : pair("Сөзді оқы.", "Прочитай слово.");
      task.answer = selectable ? named(item) : focus;
      task.hint = pair(item.emoji, item.emoji);
      const extras = bank
        .filter((c) => c.category === item.category && c.id !== item.id)
        .slice(0, 2)
        .map(named);
      task.options = selectable
        ? i % 2
          ? [named(item), ...extras]
          : [...extras, named(item)]
        : [];
    } else {
      const group = i % 2 ? secondary : primary;
      const targets = parsed.items.filter((c) => c.category === group);
      const candidates = targets.length
        ? targets
        : bank.filter((c) => c.category === group);
      task.visual = named(candidates[Math.floor(i / 2) % candidates.length]);
      task.steps[0] = pair("Қай топқа жатады?", "К какой группе?");
      task.hint = pair(
        categories[primary][0] + " / " + categories[secondary][0],
        categories[primary][1] + " / " + categories[secondary][1],
      );
      task.answer = label(group);
      task.options = selectable ? [label(primary), label(secondary)] : [];
    }
  });
  if (skill === "READ" && (first.kk.includes(" ") || first.ru.includes(" ")))
    base.home = pair(
      "Оқы: «" + first.kk + "».",
      "Прочитай: «" + first.ru + "».",
    );
  else if (skill === "READ")
    base.home = pair(
      "Бірге оқыңдар: «" + first.kk + "».",
      "Прочитайте вместе: «" + first.ru + "».",
    );
  if (skill === "COUNT") {
    if (variant === "apple" || variant === "spoon") {
      const m = legacyMaterial(
        { skill, topic: variant === "apple" ? "алма" : "қасық" },
        p,
      ).material;
      base.home = m.home;
      base.summary = m.summary;
    } else
      base.home = pair(
        "Сана: " + first.emoji.repeat(2) + ".",
        "Посчитай: " + first.emoji.repeat(2) + ".",
      );
  }
  if (skill === "CLASSIFY") {
    base.summary = pair("Заттарды топтадық.", "Мы группировали предметы.");
    base.home = pair(
      "Тобын ата: " + all[0].kk + ".",
      "Назови группу: " + all[0].ru + ".",
    );
  }
  if (skill === "ADD") {
    base.summary = pair("Сандарды қостық.", "Мы складывали числа.");
    base.home = pair(
      "Қос: " + sum.join("+") + ".",
      "Сложи: " + sum.join("+") + ".",
    );
  }
  return { material: validateMaterial(base, p), source, variant };
}
export function cardTopic(skill: Skill, variant: string) {
  if (variant.startsWith("item-"))
    return bank.find((c) => c.id === variant.slice(5))?.kk ?? "";
  if (/^sum-\d+-\d+$/.test(variant)) return variant.slice(4).replace("-", "+");
  if (variant.startsWith("group-")) {
    const keys = variant.slice(6).split("-") as Category[];
    return keys
      .filter((k) => Object.hasOwn(categories, k))
      .map((k) => categories[k][0])
      .join(" / ");
  }
  return skill === "ADD" ? "2+3" : legacyCardTopic(skill, variant);
}
export function suggestions(skill: Skill, topic: string) {
  const order: Category[] =
    skill === "CLASSIFY"
      ? ["fruit", "school", "animal", "clothing"]
      : ["family", "fruit", "school", "transport"];
  const tokens = topic.toLowerCase().match(/[\p{L}]{3,}/gu) ?? [];
  const related = bank
    .filter((c) =>
      tokens.some((w) => [c.kk, c.ru].some((s) => s.startsWith(w.slice(0, 3)))),
    )
    .map((c) => c.category);
  const groups = [...new Set([...related, ...order])].slice(0, 4);
  return groups.map((g, i) =>
    skill === "ADD"
      ? pair(i + 1 + " + 2", i + 1 + " + 2")
      : skill === "CLASSIFY"
        ? pair(
            categories[g][0] + " / " + categories[otherCategory(g)][0],
            categories[g][1] + " / " + categories[otherCategory(g)][1],
          )
        : pair(categories[g][0], categories[g][1]),
  );
}

export function parentCardFor(
  skill: Skill,
  variant: string,
  params: AdaptationParams,
) {
  if (skill !== "ADD" && /^(base|spoon|apple|word-\d+)$/.test(variant)) {
    const legacy = legacyMaterial(
      { skill, topic: legacyCardTopic(skill, variant) },
      params,
    ).material;
    return { summary: legacy.summary, home: legacy.home };
  }
  const input = { skill, topic: cardTopic(skill, variant) };
  const m = localMaterial(input, params).material;
  if (skill === "COUNT" && variant.startsWith("item-")) {
    const c = bank.find((c) => "item-" + c.id === variant);
    if (c)
      return {
        summary: pair("Заттарды санадық.", "Мы считали предметы."),
        home: pair(
          "Сана: " + c.emoji.repeat(2) + ".",
          "Посчитай: " + c.emoji.repeat(2) + ".",
        ),
      };
  }
  return { summary: m.summary, home: m.home };
}
