import {
  bank,
  categories,
  recognize,
  members,
  inGroup,
  groupLabel,
  siblings,
  isSubgroup,
  type Category,
  type Concept,
  type Group,
} from "./bank";
import { legacyMaterial, legacyCardTopic } from "./legacy";
import {
  emotionMaterial,
  routineMaterial,
  emotionCardTopic,
  routineCardTopic,
  lifeSuggestions,
  lifeSkillOf,
} from "./life";
import {
  pair,
  skillNames,
  isGenericTopic,
  template,
  validateMaterial,
  lessonWords,
  type Bi,
  type BasicSkill,
  type Input,
  type Material,
} from "./material";
import type { AdaptationParams, Skill } from "../adaptation/types";

type Topic = Pick<Input, "skill" | "topic">;
// "Other" is the second group when the teacher names only one group without a natural pair.
type Side = Group | "other";
export interface Local {
  material: Material;
  source: "demo" | "fallback";
  variant: string;
  // Shown to the teacher only: what was recognised and what was filled in.
  notice?: Bi;
}
const defaultItem = bank.find((c) => c.kk === "алма")!;
// The profile's interest picks the object of a lesson whose topic names none.
const interestItem = (theme: AdaptationParams["interestTheme"]) =>
  bank.find((c) => c.kk === ({ ANIMALS: "мысық", NATURE: "алма", SPACE: "ғарышкер" } as const)[theme]) ?? defaultItem;
const numbers = (digits: number[]) =>
  digits.map((n) => pair(String(n), String(n)));

// Addition: "N + M", "N плюс M", "N қосу M", objects may stand between the numbers.
const operator =
  /(\d+)\s*(?:[\p{L}]+\s+){0,2}?(?:\+|плюс|қосу|қосқанда|прибавить|прибавь)\s*(\d+)/iu;
// "N и M", "N және M" mean addition only in an addition context.
const conjunction =
  /(\d+)\s*(?:[\p{L}]+\s+){0,2}?(?:и|және|мен|пен|бен)\s+(\d+)/iu;
const additionWords =
  /қосу|қос(?=[\s:.,!?]|$)|сложени|слож|прибав|есеп|задач|барлығы|всего|сумм/iu;
export function parseSum(topic: string, skill: Skill): [number, number] | null {
  // "Прибавить 1", "1-ді қосу": adding one number to small amounts.
  const plus = /^\s*(?:прибав\p{L}*|добав\p{L}*)\s+(?:по\s+)?(\d+)\s*$|^\s*(\d+)\s*-?(?:ді|ні|ты|ті|ны|ен|ын|ін)?\s+қос\p{L}*\s*$/iu.exec(topic);
  if (plus) {
    const n = Number(plus[1] ?? plus[2]);
    if (n >= 1 && n <= 8) return [2, n];
  }
  const m =
    topic.match(operator) ??
    (skill === "ADD" || additionWords.test(topic)
      ? topic.match(conjunction)
      : null);
  return m ? [Number(m[1]), Number(m[2])] : null;
}
const countWords = /сана|сч[еиё]|посчит/iu;
const letterA = /^(?:(?:чтение|оқу|ана тілі)\s*:\s*)?(?:буква\s+(?:[аa]|«[аa]»|"[аa]")|(?:[аa]|«[аa]»|"[аa]")\s+әрпі)[.!?]*$/iu;
const letterAVariant = "letter-a";
const letterATopic = "А әрпі";
const syllablesA = /^(?:(?:чтение|оқу|ана тілі)\s*:\s*)?(?:слоги\s+с\s+(?:[аa]|«[аa]»|"[аa]")|(?:[аa]|«[аa]»|"[аa]")\s+әрпі\s+бар\s+буындар)[.!?]*$/iu;
const syllablesAVariant = "syllables-a";
export const syllablesATopic = pair("А әрпі бар буындар", "Слоги с А");

export function effectiveSkill(skill: Skill, topic: string): Skill {
  // Life skills are chosen explicitly by the teacher; their topics never turn into arithmetic.
  if (skill === "EMOTION" || skill === "ROUTINE") return skill;
  if (letterA.test(topic.trim()) || syllablesA.test(topic.trim())) return "READ";
  // «Қуаныш пен мұң» or «Қол жуу» typed under «Санау»: a lesson about feelings must not turn
  // into counting smileys. Topics that ask to count or add keep their arithmetic skill;
  // under «Оқу» an emotion word is simply a word to read.
  if ((skill === "COUNT" || skill === "ADD") && !countWords.test(topic) && !topic.match(operator) && !additionWords.test(topic)) {
    const life = lifeSkillOf(topic);
    if (life) return life;
  }
  if (topic.match(operator) || (skill === "ADD" && parseSum(topic, skill)))
    return "ADD";
  if (additionWords.test(topic) && topic.match(conjunction)) return "ADD";
  if (/^\s*(?:прибав|добав)|қос\p{L}*\s*$/iu.test(topic) && parseSum(topic, "ADD")) return "ADD";
  if (/^(?:қосу|сложение)(?:\s|:|$)/iu.test(topic)) return "ADD";
  if (/^(?:ана тілі|чтение|оқу)(?:\s|:|$)/iu.test(topic)) return "READ";
  if (
    /(?:топтастыр|сұрыпта|классификац|группиров|раздели на группы|сортир)/iu.test(
      topic,
    )
  )
    return "CLASSIFY";
  // "Санау" written under another skill tab: the teacher means counting (short topics only,
  // so a pasted reading text that happens to contain the word stays a reading lesson).
  if (
    (skill === "ADD" || skill === "READ") &&
    countWords.test(topic) &&
    !additionWords.test(topic) &&
    !parseSum(topic, skill) &&
    topic.trim().split(/\s+/).length <= 4
  )
    return "COUNT";
  if (skill === "COUNT" && !countWords.test(topic)) {
    const r = recognize(topic);
    if (r.groups.includes("fruit") && r.groups.includes("vegetable"))
      return "CLASSIFY";
    if (r.named.some((g) => siblings[g] && r.named.includes(siblings[g]!)))
      return "CLASSIFY";
  }
  return skill;
}
const defaults: Record<Skill, Category> = {
  COUNT: "fruit",
  READ: "family",
  ADD: "fruit",
  CLASSIFY: "vegetable",
  EMOTION: "emotion",
  ROUTINE: "home",
};
// Distinct neighbours n−1 and n+1 inside [low, high]; never zero unless it is the answer.
function choices(n: number, low: number, high: number, i: number) {
  const extra = [n - 1, n + 1, n - 2, n + 2]
    .filter((x) => x >= low && x <= high && x !== n)
    .slice(0, 2);
  if (!extra.length) extra.push(n + 1);
  const values = [n, ...extra].sort((a, b) => a - b);
  const r = i % values.length;
  return numbers([...values.slice(r), ...values.slice(0, r)]);
}
/** Why a topic was refused, when the reason is a limit the teacher can fix (range, form of the sum). */
export function refusalReason(skill: Skill, topic: string): Bi | undefined {
  const s = effectiveSkill(skill, topic);
  if (/\d\s*[-−]\s*\d/.test(topic) && !/дейін|до\s/iu.test(topic))
    return pair("Азайту әзірге жоқ — тек қосу, мысалы «4 + 1».", "Вычитания пока нет — только сложение, например «4 + 1».");
  if (s === "ADD") {
    const sum = parseSum(topic, s);
    if (/[-−]\s*\d/.test(topic))
      return pair("Азайту әзірге жоқ — тек қосу, мысалы «4 + 1».", "Вычитания пока нет — только сложение, например «4 + 1».");
    if (/\d[.,]\d|\+.*\+/.test(topic))
      return pair("Тек екі бүтін санды қосу, мысалы «4 + 1».", "Только сложение двух целых чисел, например «4 + 1».");
    if (sum && sum[0] + sum[1] > 10)
      return pair(
        "Қосу 10 көлемінде: " + sum[0] + " + " + sum[1] + " = " + (sum[0] + sum[1]) + " — тым үлкен.",
        "Сложение в пределах 10: " + sum[0] + " + " + sum[1] + " = " + (sum[0] + sum[1]) + " — слишком много.",
      );
  }
  if (!letterA.test(topic.trim()) && !syllablesA.test(topic.trim()) && /букв|слог|әр[і]?п|буын/iu.test(topic))
    return pair(
      "Әзірге «А әрпі» және «А әрпі бар буындар» тақырыптары бар.",
      "Из букв пока доступна тема «Буква А», из слогов — «Слоги с А».",
    );
  if (s === "COUNT") {
    const range = topic.match(/(?:до\s+|дейін\s+)(\d+)|(\d+)\s*(?:-?ға|-?ге|-?қа|-?ке)?\s*дейін/iu);
    const max = range ? Number(range[1] ?? range[2]) : 0;
    if (max > 10) return pair("Санау 10-ға дейін ғана.", "Счёт пока только до 10.");
  }
  return undefined;
}
function unknown(): Local {
  // No child task is offered until the teacher selects a supported alternative.
  const message = pair("Тақырып танылмады.", "Тема не распознана.");
  return {
    source: "fallback",
    variant: "unknown",
    material: { tasks: [], schedule: [], summary: message, home: message },
  };
}
const named = (c: Concept) => pair(c.emoji + " " + c.kk, c.emoji + " " + c.ru);
const label = (g: Side) =>
  g === "other" ? pair("басқа", "другое") : pair(...groupLabel(g));
const quote = (b: Bi) => pair("«" + b.kk + "»", "«" + b.ru + "»");
const list = (cs: Concept[]) =>
  pair(cs.map((c) => c.kk).join(", "), cs.map((c) => c.ru).join(", "));
// Words that carry the task, not the object ("санау", "до", numerals).
const functionExact = new Set(
  "до и в на по с мен пен бен және плюс ға ге қа ке ер он онға беске".split(" "),
);
const functionStems =
  /^(?:сана|сан|счет|счит|посчит|сосчит|дейін|дейин|шейін|қосу|қос|сложен|слож|прибав|есеп|задач|барлы|всего|скольк|нешеу|неше|қанша|числ|цифр|зат|предмет|урок|сабақ|тақырып|тема|учим|үйрен|один|одн|два|две|три|четыр|пят|шест|сем|восем|девят|десят|бір|екі|үш|төрт|бес|алты|жеті|сегіз|тоғыз)/u;
// Kazakh case suffixes after a number ("1-ден", "5-ке") and "within N" phrases carry no object.
const rangeWords = new Set(
  "ден дан тен тан нен нан ге ке ға қа от пределах предела пределе пределы көлемінде көлемде көлемі шегінде".split(" "),
);
// The topic names only the task ("Счёт предметов", "Сандар 1-10"): every word is a task word.
function onlyTaskWords(topic: string) {
  const words = topic.toLowerCase().replaceAll("ё", "е").match(/\p{L}+/gu) ?? [];
  return words.every((w) => w.length < 3 || functionExact.has(w) || rangeWords.has(w) || functionStems.test(w));
}
function unknownObject(leftovers: string[]) {
  return leftovers.find((raw) => {
    const w = raw.toLowerCase().replaceAll("ё", "е");
    return w.length >= 3 && !functionExact.has(w) && !rangeWords.has(w) && !functionStems.test(w);
  });
}
const unique = (cs: Concept[]) =>
  cs.filter(
    (c, i) =>
      cs.findIndex((d) => d === c || d.kk === c.kk || d.ru === c.ru) === i,
  );
// The group a lesson's words come from: the first named group, else the most frequent one.
function mainGroup(items: Concept[], namedGroups: Group[]): Group | undefined {
  if (namedGroups.length) return namedGroups[0];
  if (!items.length) return undefined;
  const subs = new Set(items.map((c) => c.sub));
  if (subs.size === 1 && items[0].sub) return items[0].sub;
  const counts = new Map<Category, number>();
  for (const c of items) counts.set(c.category, (counts.get(c.category) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
}
// Two groups for a grouping lesson, both taken from the topic.
function pairOf(items: Concept[], namedGroups: Group[]): [Side, Side] | null {
  const animalSubs = [
    ...new Set(items.map((c) => c.sub).filter((s) => s !== undefined)),
  ];
  let list: Group[] = [];
  for (const g of [...namedGroups, ...items.map((c) => c.sub ?? c.category)])
    if (g === "animal") list.push(...(animalSubs.length ? animalSubs : ["animal" as const]));
    else list.push(g);
  list = [...new Set(list)];
  if (list.some(isSubgroup)) list = list.filter((g) => g !== "animal");
  if (list.length >= 2) return [list[0], list[1]];
  if (list.length === 1) {
    const g = list[0];
    if (g === "animal") return ["domestic", "wild"];
    return [g, siblings[g] ?? "other"];
  }
  return null;
}
// Objects that clearly belong to neither named group.
function otherPool(first: Side): Concept[] {
  const from: Category =
    first === "fruit" || first === "vegetable" || first === "food"
      ? "clothing"
      : "fruit";
  return members(from);
}
const legacyDefault = (v: Topic) =>
  v.topic.trim() === "Беске дейін санау" || v.topic.trim() === "Счёт до пяти";
function sayOnce(m: Material, skill: Skill, p: AdaptationParams) {
  // Reading aloud already is the spoken answer; no extra "say the answer" step.
  if (skill === "READ" && p.answerFormat === "SAY")
    for (const t of m.tasks)
      if (t.steps[0].kk === "Сөзді оқы.")
        t.steps = t.steps.filter((s) => s.kk !== "Жауапты айт.");
  return m;
}
function letterAMaterial(p: AdaptationParams): Local {
  const material = template("READ", p);
  const examples = [
    pair("А а", "А а"),
    pair("алма", "арбуз"),
    pair("ат", "аист"),
    pair("ай", "автобус"),
    pair("ағаш", "ананас"),
  ];
  const instructions = {
    POINT: pair("Бірінші әріпті көрсет.", "Покажи первую букву."),
    CHOOSE: pair("Бірінші әріпті таңда.", "Выбери первую букву."),
    SAY: pair("Бірінші әріпті ата.", "Назови первую букву."),
    WRITE: pair("Бірінші әріпті жаз.", "Запиши первую букву."),
  };
  material.tasks.forEach((task, i) => {
    const example = examples[i];
    const answer = pair(example.kk[0], example.ru[0]);
    task.visual = example;
    task.answer = answer;
    if (task.options.length) {
      const options = i === 0 ? [pair("О", "О"), pair("М", "М")] : [pair("о", "о"), pair("м", "м")];
      options.splice((i + 1) % 3, 0, answer);
      task.options = options;
    }
    task.steps = [
      ...(p.stepsPerTask >= 2
        ? [i === 0 ? pair("Әріптерге қара.", "Посмотри на буквы.") : pair("Сөзге қара.", "Посмотри на слово.")]
        : []),
      ...(p.stepsPerTask >= 4 ? [pair("Сол жақтан баста.", "Начни слева.")] : []),
      instructions[task.format],
      ...(p.stepsPerTask >= 3 ? [pair("Жауабыңды тексер.", "Проверь свой ответ.")] : []),
    ];
    task.hint = pair("Мына әріп: " + answer.kk + ".", "Вот буква: " + answer.ru + ".");
  });
  material.summary = pair("«А» әрпін таныдық.", "Узнавали букву «А».");
  material.home = pair("«алма». «а» әрпін тап.", "«арбуз». Найди букву «а».");
  return { material: validateMaterial(material, p), source: "demo", variant: letterAVariant };
}
function syllablesAMaterial(p: AdaptationParams): Local {
  const material = template("READ", p);
  const syllables = ["ма", "па", "ба", "та", "са"];
  const instructions = {
    POINT: pair("Буын құрап, көрсет.", "Покажи готовый слог."),
    CHOOSE: pair("Буын құрап, таңда.", "Выбери готовый слог."),
    SAY: pair("Буын құрап, айт.", "Произнеси слог слитно."),
    WRITE: pair("Буын құрап, жаз.", "Запиши готовый слог."),
  };
  material.tasks.forEach((task, i) => {
    const syllable = syllables[i];
    const letters = [...syllable].join(" + ");
    task.visual = pair(letters, letters);
    task.answer = pair(syllable, syllable);
    if (task.options.length) {
      const options = syllables.filter((value) => value !== syllable).slice(0, 2);
      options.splice((i + 1) % 3, 0, syllable);
      task.options = options.map((value) => pair(value, value));
    }
    task.steps = [
      ...(p.stepsPerTask >= 2 ? [pair("Әріптерді қос.", "Соедини две буквы.")] : []),
      ...(p.stepsPerTask >= 4 ? [pair("Сол жақтан баста.", "Начни слева.")] : []),
      instructions[task.format],
      ...(p.stepsPerTask >= 3 ? [pair("Жауабыңды тексер.", "Проверь свой ответ.")] : []),
    ];
    task.hint = pair("Буын: «" + syllable + "».", "Слог: «" + syllable + "».");
  });
  material.summary = pair("Буын құрап оқыдық.", "Мы читали слоги.");
  material.home = pair("Бірге оқыңдар: «ма».", "Прочитайте вместе: «ма».");
  return { material: validateMaterial(material, p), source: "demo", variant: syllablesAVariant };
}
export function localMaterial(v: Topic, p: AdaptationParams): Local {
  const skill = effectiveSkill(v.skill, v.topic);
  if (skill === "EMOTION" || skill === "ROUTINE") {
    const generic = isGenericTopic(skill, v.topic);
    const life = (skill === "EMOTION" ? emotionMaterial : routineMaterial)(v.topic, p, generic);
    return life ? { ...life, source: "demo" } : unknown();
  }
  if (skill === "READ" && letterA.test(v.topic.trim())) return letterAMaterial(p);
  if (skill === "READ" && syllablesA.test(v.topic.trim())) return syllablesAMaterial(p);
  const parsed = recognize(v.topic);
  const sum = parseSum(v.topic, skill);
  const invalidSum =
    sum &&
    (sum[0] + sum[1] > 10 || sum[0] + sum[1] === 0 || /[-−]\s*\d|\d[.,]\d|\+.*\+/.test(v.topic));
  if (skill === "ADD" && invalidSum) return unknown();
  const range =
    v.topic.match(/(?:до\s+|дейін\s+)(\d+)|(\d+)\s*(?:-?ға|-?ге|-?қа|-?ке)?\s*дейін/iu) ??
    (skill === "COUNT" ? v.topic.match(/(?<!\d)1\s*[-–—]\s*(\d+)(?!\d)/u) : null);
  const max = range ? Number(range[1] ?? range[2]) : legacyDefault(v) ? 5 : 10;
  if (skill === "COUNT" && (max > 10 || max < 1)) return unknown();
  const generic =
    isGenericTopic(skill, v.topic) ||
    legacyDefault(v);
  const spoons = /қасық|ложк/iu.test(v.topic);
  if (skill === "READ" && !parsed.groups.length) {
    const old = legacyMaterial({ ...v, skill }, p);
    if (old.variant.startsWith("word-"))
      return { ...old, material: sayOnce(old.material, skill, p) };
  }
  if (
    !parsed.groups.length &&
    !generic &&
    !(skill === "ADD" && (sum || /қосу|сложени/iu.test(v.topic))) &&
    !(
      skill === "COUNT" &&
      (range ||
        spoons ||
        /сч[её]т до десяти|онға дейін санау/iu.test(v.topic) ||
        // "Счёт предметов", "Сандар": only task words, no object named and none unknown.
        (countWords.test(v.topic) || /сандар|числа|цифры/iu.test(v.topic)) && onlyTaskWords(v.topic))
    )
  )
    return unknown();
  const namedGroups = parsed.named;
  // When the teacher names a group, words from other groups are incidental.
  const focus = namedGroups.length
    ? parsed.items.filter((c) => namedGroups.some((g) => inGroup(c, g)))
    : parsed.items;
  const group = mainGroup(focus, namedGroups) ?? defaults[skill];
  const base = template(skill === "ADD" ? "COUNT" : (skill as BasicSkill), p);
  const selectable = ["CHOOSE", "POINT"].includes(p.answerFormat);
  const source = "demo" as const;
  let notice: Bi | undefined;
  let variant = "";
  const missing = () => {
    const word = unknownObject(parsed.leftovers);
    return word
      ? pair(
          "«" + word + "» сөзі банкте жоқ — " + defaultItem.emoji + " " + defaultItem.kk + " көрсетілді.",
          "Слова «" + word + "» нет в банке — показано: " + defaultItem.emoji + " " + defaultItem.ru + ".",
        )
      : undefined;
  };
  if (skill === "COUNT" || skill === "ADD") {
    // One object for the whole lesson: the one the teacher named. A bare skill name
    // ("Онға дейін санау") takes the child's interest from the profile instead of apples.
    const subject =
      focus[0] ??
      (namedGroups.length
        ? members(group)[0]
        : (generic || (!parsed.items.length && onlyTaskWords(v.topic))) &&
            !spoons &&
            !legacyDefault(v) &&
            !sum
          ? interestItem(p.interestTheme)
          : undefined);
    if (!subject && !spoons) notice = missing();
    else if (!focus.length && !namedGroups.length && subject)
      notice = pair(
        "Оқушының қызығушылығы бойынша: " + subject.emoji + " " + subject.kk + ".",
        "По интересу ученика: " + subject.emoji + " " + subject.ru + ".",
      );
    else if (!focus.length && subject)
      notice = pair(
        "Тақырыптан танылды: «" + groupLabel(group)[0] + "» тобы; " + subject.emoji + " " + subject.kk + " көрсетілді.",
        "Из темы распознана группа «" + groupLabel(group)[1] + "»; показано: " + subject.emoji + " " + subject.ru + ".",
      );
    const icon = spoons ? "🥄" : (subject ?? defaultItem).emoji;
    if (skill === "COUNT") {
      variant = spoons
        ? "spoon"
        : focus.length === 1 && subject?.kk === "алма"
          ? "apple"
          : "item-" + (subject ?? defaultItem).id;
      // With an explicit upper limit the final activity reaches it; the old five-object demo keeps its sequence.
      const bounded = !!range || /десяти|онға/iu.test(v.topic);
      base.tasks.forEach((task, i) => {
        const n = bounded
          ? Math.max(1, Math.round(1 + (i * (max - 1)) / (base.tasks.length - 1)))
          : Math.min(i + 1, max);
        task.visual = pair(icon.repeat(n), icon.repeat(n));
        task.answer = numbers([n])[0];
        task.options = selectable ? choices(n, 1, Math.max(max, 2), i) : [];
      });
    } else {
      const [a, b] = sum ?? [2, 3];
      // "Прибавить 1": every task adds the same number, the first addend grows.
      const plusOnly = /^\s*(?:прибав|добав)|^\s*\d+\s*-?\p{L}*\s+қос\p{L}*\s*$/iu.test(v.topic);
      variant = (plusOnly ? "plus-" : "sum-") + (plusOnly ? b : a + "-" + b);
      const sums = plusOnly
        ? Array.from({ length: base.tasks.length }, (_, i): [number, number] => [
            1 + (i % Math.max(1, 10 - b)),
            b,
          ])
        : additionPlan(a, b, base.tasks.length);
      base.tasks.forEach((task, i) => {
        const [x, y] = sums[i];
        const show = (n: number) => (n ? icon.repeat(n) : "0");
        const visual = show(x) + " + " + show(y);
        task.visual = pair(visual, visual);
        task.answer = numbers([x + y])[0];
        task.steps[0] = pair(
          x + "+" + y + ". Барлығы нешеу?",
          x + "+" + y + ". Сколько всего?",
        );
        task.hint = pair("Екі топты қос.", "Соедини обе группы.");
        task.options = selectable
          ? choices(x + y, x + y === 0 ? 0 : 1, 10, i)
          : [];
      });
    }
  } else if (skill === "READ") {
    // The child sees the teacher's words first; a shortage is filled from the same group.
    const own = unique(focus);
    const fill = unique([...own, ...members(group)]).slice(own.length);
    const words = [...own, ...fill];
    // Each word at most twice per lesson.
    for (let k = 0; words.length < base.tasks.length && k < own.length; k++)
      words.push(own[k]);
    const shown = words.slice(0, base.tasks.length);
    const first = shown[0];
    variant = "item-" + first.id;
    if (own.length < base.tasks.length) {
      const g = quote(pair(...groupLabel(group)));
      notice = own.length
        ? pair(
            "Тақырыптан танылды: " + list(own).kk + "; қалғаны " + g.kk + " тобынан.",
            "Из темы распознано: " + list(own).ru + "; остальное — из группы " + g.ru + ".",
          )
        : pair(
            "Тақырыптан танылды: " + g.kk + " тобы.",
            "Из темы распознана группа " + g.ru + ".",
          );
    }
    base.tasks.forEach((task, i) => {
      const item = shown[i];
      const focusWord = pair(item.kk, item.ru);
      task.visual = focusWord;
      task.steps[0] =
        p.maxSentenceWords === 3
          ? pair("Тыңда: " + item.kk + ".", "Послушай: " + item.ru + ".")
          : pair("Сөзді оқы.", "Прочитай слово.");
      task.answer = selectable ? named(item) : focusWord;
      task.hint = pair(item.emoji, item.emoji);
      const near = item.sub && isSubgroup(group) ? members(item.sub) : members(item.category);
      // Distractors differ from the answer and from each other by word and by picture.
      const extras = unique([item, ...near])
        .filter((c, k, all) => all.findIndex((d) => d.emoji === c.emoji) === k)
        .filter((c) => c !== item)
        .slice(0, 2)
        .map(named);
      task.options = selectable
        ? i % 2
          ? [named(item), ...extras]
          : [...extras, named(item)]
        : [];
    });
    if (first.kk.includes(" ") || first.ru.includes(" "))
      base.home = pair("Оқы: «" + first.kk + "».", "Прочитай: «" + first.ru + "».");
    else
      base.home = pair(
        "Бірге оқыңдар: «" + first.kk + "».",
        "Прочитайте вместе: «" + first.ru + "».",
      );
  } else {
    const sides =
      pairOf(focus, namedGroups) ??
      (generic ? (["vegetable", "fruit"] as [Side, Side]) : null);
    if (!sides) return unknown();
    const [primary, secondary] = sides;
    variant = "group-" + primary + "-" + secondary;
    // An item named exactly like its group ("көлік" in "көлік", "үй" in "үй") gives the answer
    // away: it is never shown as a card to sort.
    const notLabel = (g: Group) => (c: Concept) => c.kk !== label(g).kk && c.ru !== label(g).ru;
    const pools = sides.map((g) => {
      if (g === "other") return otherPool(primary);
      const own = focus.filter((c) => inGroup(c, g));
      const all = unique([...own, ...members(g)]);
      const clean = all.filter(notLabel(g));
      return clean.length ? clean : all;
    });
    base.tasks.forEach((task, i) => {
      const side = i % 2;
      const pool = pools[side];
      task.visual = named(pool[Math.floor(i / 2) % pool.length]);
      task.steps[0] = pair("Қай топқа жатады?", "К какой группе?");
      // Long group names go on two lines so each line fits the sentence limit.
      const join = (a: string, b: string) =>
        (a + " / " + b).split(" ").length <= p.maxSentenceWords
          ? a + " / " + b
          : a + "\n" + b;
      task.hint = pair(
        join(label(primary).kk, label(secondary).kk),
        join(label(primary).ru, label(secondary).ru),
      );
      task.answer = label(sides[side]);
      task.options = selectable ? [label(primary), label(secondary)] : [];
    });
    const headGroup: Group = primary === "other" ? "fruit" : primary;
    const head = members(headGroup).find(notLabel(headGroup)) ?? members(headGroup)[0];
    base.summary = pair("Заттарды топтадық.", "Мы группировали предметы.");
    base.home = pair("Тобын ата: " + head.kk + ".", "Назови группу: " + head.ru + ".");
  }
  if (skill === "COUNT") {
    if (variant === "apple" || variant === "spoon") {
      const m = legacyMaterial(
        { skill, topic: variant === "apple" ? "алма" : "қасық" },
        p,
      ).material;
      base.home = m.home;
      base.summary = m.summary;
    } else {
      const c = bank.find((c) => "item-" + c.id === variant) ?? defaultItem;
      Object.assign(base, itemCard(c));
    }
  }
  if (skill === "ADD") {
    const [a, b] = sum ?? [2, 3];
    base.summary = pair("Сандарды қостық.", "Мы складывали числа.");
    base.home = pair("Қос: " + a + "+" + b + ".", "Сложи: " + a + "+" + b + ".");
  }
  return {
    material: validateMaterial(sayOnce(base, skill, p), p),
    source,
    variant,
    ...(notice ? { notice } : {}),
  };
}
// The teacher's example first, then nearby sums within 10 without "+0".
export function additionPlan(a: number, b: number, n: number) {
  const out: [number, number][] = [[a, b]];
  const ok = (x: number, y: number) =>
    x >= 1 && y >= 1 && x + y <= 10 && !out.some(([p, q]) => p === x && q === y);
  const steps = [
    [1, 0], [0, 1], [-1, 0], [0, -1], [1, -1], [-1, 1],
    [2, 0], [0, 2], [-2, 0], [0, -2], [1, 1], [-1, -1],
  ];
  for (const [dx, dy] of steps) {
    if (out.length >= n) break;
    if (ok(a + dx, b + dy)) out.push([a + dx, b + dy]);
  }
  for (let d = 1; out.length < n && d < 20; d++)
    for (let x = 1; x <= 9 && out.length < n; x++)
      for (let y = 1; x + y <= 10 && out.length < n; y++)
        if (Math.abs(x - a) + Math.abs(y - b) === d && ok(x, y)) out.push([x, y]);
  return out;
}
export function cardTopic(skill: Skill, variant: string) {
  if (skill === "READ" && variant === letterAVariant) return letterATopic;
  if (skill === "READ" && variant === syllablesAVariant) return syllablesATopic.kk;
  if (skill === "EMOTION") {
    const keys = variant.replace(/^emotion-/, "");
    return keys === "base" ? skillNames.EMOTION.kk : emotionCardTopic(keys.split("-")) || skillNames.EMOTION.kk;
  }
  if (skill === "ROUTINE") {
    const key = variant.replace(/^routine-/, "");
    return key === "mix" ? skillNames.ROUTINE.kk : routineCardTopic(key);
  }
  if (variant.startsWith("item-"))
    return bank.find((c) => c.id === variant.slice(5))?.kk ?? "";
  if (/^sum-\d+-\d+$/.test(variant)) return variant.slice(4).replace("-", "+");
  if (/^plus-\d+$/.test(variant)) return "прибавить " + variant.slice(5);
  if (variant.startsWith("group-")) {
    const keys = variant.slice(6).split("-");
    return keys
      .filter((k) => k === "other" || Object.hasOwn(categories, k) || isSubgroup(k))
      .map((k) => label(k as Side).kk)
      .join(" / ");
  }
  return skill === "ADD" ? "2+3" : legacyCardTopic(skill as BasicSkill, variant);
}
const classifyPairs: [Group, Group][] = [
  ["fruit", "vegetable"],
  ["domestic", "wild"],
  ["clothing", "toy"],
  ["school", "food"],
];
export function suggestions(skill: Skill, topic: string) {
  if (skill === "EMOTION" || skill === "ROUTINE") return lifeSuggestions[skill];
  // Counting needs countable things: fruit, toys, transport, animals — not "family" or "school".
  const order: Category[] =
    skill === "COUNT" ? ["fruit", "toy", "transport", "animal"] : ["family", "fruit", "school", "transport"];
  const tokens = topic.toLowerCase().match(/[\p{L}]{3,}/gu) ?? [];
  const related = bank
    .filter((c) =>
      tokens.some((w) => [c.kk, c.ru].some((s) => s.startsWith(w.slice(0, 3)))),
    )
    .map((c) => c.category);
  const groups = [...new Set([...related, ...order])].slice(0, 4);
  if (skill === "CLASSIFY") {
    const pairs = [
      ...related.map((g): [Group, Group] => [g, siblings[g] ?? (g === "fruit" ? "vegetable" : "fruit")]),
      ...classifyPairs,
    ];
    const seen = new Set<string>();
    return pairs
      .filter(([a, b]) => a !== b && !seen.has(a + b) && !!seen.add(a + b))
      .slice(0, 4)
      .map(([a, b]) =>
        pair(groupLabel(a)[0] + " / " + groupLabel(b)[0], groupLabel(a)[1] + " / " + groupLabel(b)[1]),
      );
  }
  return groups.map((g, i) =>
    skill === "ADD"
      ? pair(i + 1 + " + 2", i + 1 + " + 2")
      : skill === "COUNT"
        ? pair("Санау: " + categories[g][0], "Считаем: " + categories[g][1])
        : pair(categories[g][0], categories[g][1]),
  );
}

export function parentCardFor(
  skill: Skill,
  variant: string,
  params: AdaptationParams,
): { summary: Bi; home: Bi; broken?: true } {
  // A cut or edited link must not show the parent "Тақырып танылмады" as homework.
  const word = /^word-(\d+)$/.exec(variant);
  if (word && !lessonWords[Number(word[1])]) return { ...brokenCard };
  if (skill === "COUNT" && variant.startsWith("item-") && !bank.some((c) => "item-" + c.id === variant))
    return { ...brokenCard };
  if (
    (skill === "COUNT" || skill === "READ" || skill === "CLASSIFY") &&
    /^(base|spoon|apple|word-\d+)$/.test(variant)
  ) {
    const legacy = legacyMaterial(
      { skill, topic: legacyCardTopic(skill, variant) },
      params,
    ).material;
    return { summary: legacy.summary, home: legacy.home };
  }
  if (skill === "COUNT" && variant.startsWith("item-")) {
    const c = bank.find((c) => "item-" + c.id === variant);
    if (c) return itemCard(c);
  }
  const m = localMaterial({ skill, topic: cardTopic(skill, variant) }, params).material;
  if (!m.tasks.length) return { ...brokenCard };
  return { summary: m.summary, home: m.home };
}
// Kazakh endings for the parent card: «мысық» → «мысықтарды» (we counted cats), «екі мысықты».
const kkVowels = "аәеиоөұүуыіэяюё";
// The last clear vowel decides (я = йа is back; и, у, ю are ambiguous and skipped; «ит» → front).
function harmony(word: string): "back" | "front" {
  const v = [...word.toLowerCase()].filter((ch) => "аоұыяәеөүіэ".includes(ch));
  const last = v.at(-1);
  if (!last) return /[ию]/.test(word) && !/у/.test(word) ? "front" : "back";
  return "әеөүіэ".includes(last) ? "front" : "back";
}
const voiceless = "пфкқтсшщхцч";
function lastLetter(word: string) {
  return word.toLowerCase().at(-1) ?? "а";
}
/** «мысық» → «мысықтарды», «алма» → «алмаларды», «көлік» → «көліктерді». */
export function kkPluralAcc(word: string) {
  const front = harmony(word) === "front",
    end = lastLetter(word);
  const plural = kkVowels.includes(end) || "руй".includes(end) ? (front ? "лер" : "лар") : voiceless.includes(end) ? (front ? "тер" : "тар") : front ? "дер" : "дар";
  return word + plural + (front ? "ді" : "ды");
}
/** «мысық» → «мысықты», «алма» → «алманы», «сиыр» → «сиырды». */
export function kkAcc(word: string) {
  const front = harmony(word) === "front",
    end = lastLetter(word);
  if (kkVowels.includes(end) && !"уй".includes(end)) return word + (front ? "ні" : "ны");
  if (voiceless.includes(end)) return word + (front ? "ті" : "ты");
  return word + (front ? "ді" : "ды");
}
function itemCard(c: Concept): { summary: Bi; home: Bi } {
  // At most three words a sentence: the easiest profile's limit applies to the card too.
  const single = !c.kk.includes(" ");
  const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
  return {
    summary: single
      ? pair(c.emoji + " " + cap(kkPluralAcc(c.kk)) + " санадық.", "Считали: " + c.emoji + " " + c.ru.split(" ")[0] + ".")
      : pair("Заттарды санадық.", "Мы считали предметы."),
    home: single
      ? pair("Екі " + kkAcc(c.kk) + " сана.", "Посчитай: " + c.emoji.repeat(2) + ".")
      : pair("Сана: " + c.emoji.repeat(2) + ".", "Посчитай: " + c.emoji.repeat(2) + "."),
  };
}
const brokenCard = {
  summary: pair("Сілтеме толық емес.", "Ссылка неполная."),
  home: pair("Педагогтан жаңа сілтеме сұраңыз.", "Попросите у педагога новую ссылку."),
  broken: true as const,
};

// Parent card extras: a picture of the exercise and one line for a hard moment.
const ifHard: Record<Skill, Bi> = {
  COUNT: pair(
    "Егер қиын болса, әр затты саусақпен түртіп, бірге санаңыз.",
    "Если трудно, считайте вместе и касайтесь каждого предмета пальцем.",
  ),
  ADD: pair(
    "Егер қиын болса, алдымен әр топты бөлек санаңыз.",
    "Если трудно, сначала посчитайте каждую группу отдельно.",
  ),
  READ: pair(
    "Егер қиын болса, сөзді бірге буындап айтыңыз.",
    "Если трудно, произнесите слово вместе по слогам.",
  ),
  CLASSIFY: pair(
    "Егер қиын болса, бір топтан ғана бастаңыз.",
    "Если трудно, начните только с одной группы.",
  ),
  EMOTION: pair(
    "Егер қиын болса, сол бет-әлпетті айнаға қарап бірге жасаңыз.",
    "Если трудно, покажите это лицо вместе перед зеркалом.",
  ),
  ROUTINE: pair(
    "Егер қиын болса, әр қадамды істеп жатқанда атаңыз.",
    "Если трудно, называйте каждый шаг, пока делаете его.",
  ),
};
export function cardExtras(skill: Skill, variant = "base") {
  if (skill === "READ" && variant === syllablesAVariant)
    return {
      icon: "м + а",
      ifHard: pair(
        "Қиын болса, екі әріпті қосып, буынды бірге айтыңыз.",
        "Если трудно, соедините звуки и произнесите слог вместе.",
      ),
    };
  if (skill === "READ" && variant === letterAVariant)
    return {
      icon: "А а",
      ifHard: pair(
        "Қиын болса, сөздің бірінші әрпін бірге көрсетіңіз.",
        "Если трудно, вместе покажите первую букву слова.",
      ),
    };
  const item = variant.startsWith("item-")
    ? bank.find((c) => "item-" + c.id === variant)
    : undefined;
  const word = /^word-(\d+)$/.exec(variant);
  const icon =
    item?.emoji ??
    (word ? lessonWords[Number(word[1])]?.[0] : undefined) ??
    (variant === "apple" ? "🍎" : variant === "spoon" ? "🥄" : undefined) ??
    ({ COUNT: "🔢", ADD: "➕", READ: "📖", CLASSIFY: "🗂️", EMOTION: "😊", ROUTINE: "📋" } as Record<Skill, string>)[skill];
  return { icon, ifHard: ifHard[skill] };
}
