import { z } from "zod";
import { answerSchema, skillSchema, profileSchema } from "../adaptation/types";
import type { AdaptationParams, Skill } from "../adaptation/types";

export type Lang = "kk" | "ru";
export const bi = z.object({ kk: z.string(), ru: z.string() }).strict();
export type Bi = z.infer<typeof bi>;
export const pair = (kk: string, ru: string): Bi => ({ kk, ru });
export const skillNames = {
  COUNT: pair("Онға дейін санау", "Счёт до десяти"),
  ADD: pair("Онға дейін қосу", "Сложение до десяти"),
  READ: pair("Сөздерді оқу", "Чтение слов"),
  CLASSIFY: pair("Заттарды топтау", "Группировка предметов"),
  EMOTION: pair("Сезімдерді тану", "Узнаём эмоции"),
  ROUTINE: pair("Күн тәртібі", "Порядок действий"),
};
// A one-word topic that only names the skill ("санау", "Сложение") means the skill's basic lesson.
const bare: Record<keyof typeof skillNames, string[]> = {
  COUNT: ["санау", "сан", "счёт", "счет", "считаем", "числа", "цифры"],
  ADD: ["қосу", "сложение", "плюс"],
  READ: ["оқу", "чтение", "сөздер", "слова"],
  CLASSIFY: ["топтау", "топтастыру", "группировка", "сортировка"],
  EMOTION: ["сезімдер", "эмоции", "чувства"],
  ROUTINE: ["күн тәртібі", "распорядок дня", "режим дня"],
};
export function isGenericTopic(skill: keyof typeof skillNames, topic: string): boolean {
  const t = topic.trim().toLowerCase().replace(/[.!?]+$/, "");
  return Object.values(skillNames[skill]).some((n) => n.toLowerCase() === t) || bare[skill].includes(t);
}
/** Skills built by the classic picture template (ADD and the life skills have their own generators). */
export type BasicSkill = "COUNT" | "READ" | "CLASSIFY";
export const formatNames = {
  POINT: pair("Көрсету", "Показать"),
  CHOOSE: pair("Таңдау", "Выбрать"),
  SAY: pair("Айту", "Сказать"),
  WRITE: pair("Жазу", "Написать"),
};
export const marksNames = {
  ALONE: pair("Өздігінен", "Самостоятельно"),
  WITH_HINT: pair("Көмекпен", "С подсказкой"),
  UNCOMPLETED: pair("Әзірге қиын", "Пока трудно"),
};
export const taskSchema = z
  .object({
    steps: z.array(bi),
    visual: bi,
    options: z.array(bi),
    answer: bi,
    hint: bi,
    format: answerSchema,
  })
  .strict();
export const materialSchema = z
  .object({
    schedule: z.array(bi),
    tasks: z.array(taskSchema),
    summary: bi,
    home: bi,
  })
  .strict();
export type Material = z.infer<typeof materialSchema>;
export const inputSchema = z
  .object({
    code: profileSchema.shape.code,
    skill: skillSchema,
    topic: z.string().trim().min(2).max(1000),
    language: z.enum(["kk", "ru"]),
    mode: z.enum(["demo", "ai"]),
    requestId: z.string().uuid(),
  })
  .strict();
export type Input = z.infer<typeof inputSchema>;
// Diagnoses, treatment and medicines never enter lessons or notes. Abbreviations are matched as
// whole words with Unicode letters (\b does not work for Cyrillic): «ЗПР», «ДЦП», «СДВГ».
const medical =
  /диагноз|лечени|лечить|терапи|препарат|лекарств|медикамент|таблетк|аутизм|аутист|эпилеп|синдром|умственн\p{L}* отстал|расстройств|дозиров|назначьте|емдеу|емдеңіз|дәрі-дәрмек|(?<!\p{L})(?:зпр|дцп|сдвг|овз|дәрі|дәріні|дәрісін|дәріге|дәрілер\p{L}*|ауруы?)(?!\p{L})/iu;
// «РАС» only in capitals: «рас» is an everyday Kazakh word ("true").
const medicalCaps = /(?<!\p{L})РАС(?!\p{L})/u;
const personal = /[\w.+-]+@[\w.-]+\.[a-z]{2,}|https?:\/\/|www\./i;
// A phone number: 10+ digits in one run with at least one group of three ("8 707 123 45 67"),
// so a counted sequence in a note ("1 2 3 4 5 6 7 8 9 10") is not taken for a phone.
const phone = (text: string) =>
  (text.match(/\+?\d[\d\s().-]{7,}\d/g) ?? []).some(
    (run) => run.replace(/\D/g, "").length >= 10 && /\d{3}/.test(run),
  );
export function acceptable(text: string) {
  return !medical.test(text) && !medicalCaps.test(text) && !personal.test(text) && !phone(text);
}
// Every concrete problem, in words a model (or a teacher) can act on.
export function materialProblems(raw: unknown, p: AdaptationParams): string[] {
  const parsed = materialSchema.safeParse(raw);
  if (!parsed.success)
    return parsed.error.issues
      .slice(0, 8)
      .map((i) => "JSON field " + (i.path.join(".") || "(root)") + ": " + i.message);
  const m = parsed.data;
  const out: string[] = [];
  if (m.tasks.length !== p.tasksPerLesson)
    out.push(`tasks: need exactly ${p.tasksPerLesson} tasks, got ${m.tasks.length}`);
  if (m.schedule.length < 2 || m.schedule.length > 5)
    out.push(`schedule: need 2-5 entries, got ${m.schedule.length}`);
  m.tasks.forEach((task, n) => {
    const at = `task ${n + 1}`;
    if (task.format !== p.answerFormat)
      out.push(`${at}: format must be ${p.answerFormat}, got ${task.format}`);
    if (!task.steps.length || task.steps.length > p.stepsPerTask)
      out.push(`${at}: needs 1-${p.stepsPerTask} steps, got ${task.steps.length}`);
    const selectable = ["POINT", "CHOOSE"].includes(task.format);
    if (selectable && (task.options.length < 2 || task.options.length > 5))
      out.push(`${at}: needs 2-5 options for ${task.format}, got ${task.options.length}`);
    if (!selectable && task.options.length !== 0)
      out.push(`${at}: options must be empty for ${task.format}`);
    for (const l of ["kk", "ru"] as const) {
      if (!selectable) continue;
      if (new Set(task.options.map((x) => x[l])).size !== task.options.length)
        out.push(`${at}: options repeat in ${l}`);
      if (!task.options.some((x) => x[l] === task.answer[l]))
        out.push(`${at}: answer "${task.answer[l]}" is not among the ${l} options`);
    }
  });
  const texts: [string, Bi][] = [
    ...m.schedule.map((b, i): [string, Bi] => [`schedule ${i + 1}`, b]),
    ["summary", m.summary],
    ["home", m.home],
    ...m.tasks.flatMap((t, n): [string, Bi][] => [
      ...t.steps.map((b, i): [string, Bi] => [`task ${n + 1} step ${i + 1}`, b]),
      [`task ${n + 1} visual`, t.visual],
      [`task ${n + 1} answer`, t.answer],
      [`task ${n + 1} hint`, t.hint],
      ...t.options.map((b, i): [string, Bi] => [`task ${n + 1} option ${i + 1}`, b]),
    ]),
  ];
  for (const [where, entry] of texts)
    for (const l of ["kk", "ru"] as const) {
      const s = entry[l];
      if (!s.trim()) out.push(`${where} (${l}): empty`);
      else if (s.length > 220) out.push(`${where} (${l}): longer than 220 characters`);
      else if (!acceptable(s))
        out.push(`${where} (${l}): medical words, contacts or links are not allowed`);
      const long = s
        .split(/[.!?\n]+/u)
        .map((x) => x.trim().split(/\s+/u).length)
        .find((n) => n > p.maxSentenceWords);
      if (long)
        out.push(`${where} (${l}): a sentence has ${long} words, limit ${p.maxSentenceWords}`);
    }
  return out;
}
export function validateMaterial(raw: unknown, p: AdaptationParams): Material {
  const m = materialSchema.parse(raw);
  const problems = materialProblems(m, p);
  if (problems.length) throw Error(problems[0]);
  return m;
}
const lexicon = {
  ANIMALS: [
    ["🐈", "мысық", "кот"],
    ["🐕", "ит", "пёс"],
    ["🐇", "қоян", "заяц"],
    ["🐎", "ат", "конь"],
    ["🐐", "ешкі", "коза"],
  ],
  NATURE: [
    ["🍃", "жапырақ", "лист"],
    ["🌸", "гүл", "цветок"],
    ["🌳", "ағаш", "дерево"],
    ["🍎", "алма", "яблоко"],
    ["🍐", "алмұрт", "груша"],
  ],
  SPACE: [
    ["⭐", "жұлдыз", "звезда"],
    ["🌙", "ай", "луна"],
    ["☀️", "күн", "солнце"],
    ["🚀", "зымыран", "ракета"],
    ["🌍", "жер", "земля"],
  ],
};
// Keep this order stable. Shared demo cards refer to these public dictionary entries.
export const lessonWords = [
  ...lexicon.ANIMALS,
  ...lexicon.NATURE,
  ...lexicon.SPACE,
];
const groups = [
  ["🍎", "🍐", "🚗"],
  ["🐈", "🐕", "🍎"],
  ["🚗", "🚌", "🍃"],
  ["🍐", "🍎", "⭐"],
  ["🌳", "🌲", "🚗"],
];
export function template(
  skill: BasicSkill,
  p: AdaptationParams,
  readingWords: number[] = [],
): Material {
  const vocab = lexicon[p.interestTheme];
  const tasks = Array.from({ length: p.tasksPerLesson }, (_, i) => {
    const first = readingWords.length
      ? lessonWords[readingWords[i % readingWords.length]]
      : vocab[i];
    const distractors = [
      vocab[(i + 1) % 5],
      vocab[(i + 2) % 5],
      vocab[(i + 3) % 5],
    ].filter((word) => word[0] !== first[0]);
    const entries = [first, ...distractors.slice(0, 2)];
    let visual: Bi, answer: Bi, options: Bi[], instruction: Bi, hint: Bi;
    if (skill === "COUNT") {
      const icons = Array(i + 1)
        .fill(entries[0][0])
        .join(" ");
      visual = pair(icons, icons);
      answer = pair(String(i + 1), String(i + 1));
      options = [0, 1, 2].map((n) => {
        const s = String(((i + n) % 5) + 1);
        return pair(s, s);
      });
      instruction = pair("Нешеу?", "Сколько предметов?");
      hint = pair("Бір-бірлеп сана.", "Считай по одному.");
    } else if (skill === "READ") {
      visual = pair(entries[0][1], entries[0][2]);
      answer = pair(entries[0][1], entries[0][2]);
      options = entries.map((e) => pair(e[0], e[0]));
      if (p.answerFormat === "POINT" || p.answerFormat === "CHOOSE")
        answer = options[0];
      instruction =
        p.maxSentenceWords === 3
          ? pair("Тыңда: " + first[1] + ".", "Послушай: " + first[2] + ".")
          : pair("Сөзді оқы.", "Прочитай слово.");
      hint = pair(entries[0][0], entries[0][0]);
    } else {
      const [example, match, other] = groups[i];
      visual = pair(example, example);
      answer = pair(match, match);
      options = [match, other].map((x) => pair(x, x));
      instruction = pair("Жұбын тап.", "Найди пару.");
      hint = pair("Тобын ойла.", "Подумай о группе.");
    }
    const selectable =
      p.answerFormat === "POINT" || p.answerFormat === "CHOOSE";
    if (!selectable && skill === "CLASSIFY") {
      visual = pair(
        visual.kk + " · " + options.map((o) => o.kk).join(" / "),
        visual.ru + " · " + options.map((o) => o.ru).join(" / "),
      );
      // Symbols form one compact visual rather than a sentence.
      visual = pair(
        visual.kk.replaceAll(" ", ""),
        visual.ru.replaceAll(" ", ""),
      );
    }
    if (selectable && i % 2 === 0) options.push(options.shift()!);
    const prompt = {
      POINT: pair("Жауапты көрсет.", "Покажи ответ."),
      CHOOSE: pair("Жауапты таңда.", "Выбери ответ."),
      SAY: pair("Жауапты айт.", "Скажи ответ."),
      WRITE: pair("Жауапты жаз.", "Запиши ответ."),
    }[p.answerFormat];
    return {
      steps: [
        instruction,
        ...(p.stepsPerTask >= 3
          ? [
              {
                COUNT: pair("Бір-бірлеп сана.", "Посчитай по одному."),
                READ: pair("Сөзді қайтала.", "Повтори слово."),
                CLASSIFY: pair("Ортақ белгісін тап.", "Найди общий признак."),
              }[skill],
            ]
          : []),
        ...(p.stepsPerTask >= 2 ? [prompt] : []),
        ...(p.stepsPerTask >= 4
          ? [pair("Жауабыңды тексер.", "Проверь свой ответ.")]
          : []),
      ],
      visual,
      format: p.answerFormat,
      options: selectable ? options : [],
      answer,
      hint,
    };
  });
  // Numeric pictograms are visual units; avoid spaces inside a count strip.
  if (skill === "COUNT")
    for (const t of tasks)
      t.visual = pair(
        t.visual.kk.replaceAll(" ", ""),
        t.visual.ru.replaceAll(" ", ""),
      );
  const homes = {
    COUNT: pair("Үш қасықты сана.", "Посчитай три ложки."),
    READ: pair("«Ат» сөзін оқы.", "Прочитай слово «кот»."),
    CLASSIFY: pair("Екі жемісті тап.", "Найди два фрукта."),
  };
  if (readingWords.length) {
    const [, kk, ru] = lessonWords[readingWords[0]];
    homes.READ = pair(
      "Бірге оқыңдар: «" + kk + "».",
      "Прочитайте вместе: «" + ru + "».",
    );
  }
  const summaries = {
    COUNT: pair("Заттарды санадық.", "Мы считали предметы."),
    READ: pair("Сөздерді оқыдық.", "Мы читали слова."),
    CLASSIFY: pair("Заттарды топтадық.", "Мы группировали предметы."),
  };
  return validateMaterial(
    {
      schedule: [
        pair("Қара", "Посмотри"),
        pair("Орында", "Выполни"),
        pair("Аяқта", "Заверши"),
      ],
      tasks,
      summary: summaries[skill],
      home: homes[skill],
    },
    p,
  );
}
// Validator problems in the teacher's language (the model receives the English original).
export function teacherProblem(problem: string, lang: Lang): string {
  const kk = lang === "kk";
  const place = (w: string) =>
    w
      .replace(/^task (\d+) step (\d+)/, kk ? "$1-тапсырма, $2-қадам" : "Задание $1, шаг $2")
      .replace(/^task (\d+) option (\d+)/, kk ? "$1-тапсырма, $2-нұсқа" : "Задание $1, вариант $2")
      .replace(/^task (\d+) visual/, kk ? "$1-тапсырма, көрнекі бөлігі" : "Задание $1, наглядная часть")
      .replace(/^task (\d+) answer/, kk ? "$1-тапсырма, жауап" : "Задание $1, ответ")
      .replace(/^task (\d+) hint/, kk ? "$1-тапсырма, көмек" : "Задание $1, подсказка")
      .replace(/^task (\d+)/, kk ? "$1-тапсырма" : "Задание $1")
      .replace(/^schedule (\d+)/, kk ? "Сабақ реті, $1" : "Расписание, $1")
      .replace(/^summary/, kk ? "Қорытынды" : "Итог")
      .replace(/^home/, kk ? "Үй тапсырмасы" : "Задание домой")
      .replace(/ \((kk|ru)\)$/, (_, l) =>
        l === "kk" ? (kk ? " (қаз.)" : " (каз.)") : kk ? " (орыс.)" : " (рус.)",
      );
  const [where, what = ""] = problem.split(/: (.*)/s);
  const rules: [RegExp, string, string][] = [
    [/^empty$/, "мәтін бос", "пустой текст"],
    [/^longer than 220 characters$/, "220 таңбадан ұзын", "длиннее 220 символов"],
    [/^medical words, contacts or links are not allowed$/, "медициналық сөздер, байланыс деректері мен сілтемелерге болмайды", "нельзя медицинские слова, контакты и ссылки"],
    [/^a sentence has (\d+) words, limit (\d+)$/, "сөйлемде $1 сөз, шегі $2", "в предложении $1 слов, предел $2"],
    [/^needs 1-(\d+) steps, got (\d+)$/, "қадам саны 1–$1 болуы керек, қазір $2", "шагов должно быть 1–$1, сейчас $2"],
    [/^needs 2-5 options for \w+, got (\d+)$/, "2–5 жауап нұсқасы керек, қазір $1", "нужно 2–5 вариантов, сейчас $1"],
    [/^options must be empty for \w+$/, "бұл жауап тәсілінде нұсқалар болмайды", "в этом формате ответа вариантов нет"],
    [/^options repeat in (kk|ru)$/, "нұсқалар қайталанады", "варианты повторяются"],
    [/^answer "(.*)" is not among the (kk|ru) options$/, "«$1» жауабы нұсқалар ішінде жоқ", "ответа «$1» нет среди вариантов"],
    [/^format must be (\w+), got (\w+)$/, "жауап тәсілі өзгермеуі керек", "формат ответа менять нельзя"],
  ];
  for (const [re, k, r] of rules)
    if (re.test(what)) return place(where) + ": " + what.replace(re, kk ? k : r);
  return problem;
}
