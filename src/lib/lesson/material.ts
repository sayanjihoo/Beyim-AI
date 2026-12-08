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
};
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
const medical =
  /диагноз|лечени|лечить|терапи|препарат|лекарств|медикамент|аутизм|зпр\b|емдеу|емдеңіз|дәрі-дәрмек|дозиров|назначьте|расстройств/i;
const personal =
  /[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\s()-]*){8,}|https?:\/\//i;
export function acceptable(text: string) {
  return !medical.test(text) && !personal.test(text);
}
export function validateMaterial(raw: unknown, p: AdaptationParams): Material {
  const m = materialSchema.parse(raw);
  if (
    m.tasks.length !== p.tasksPerLesson ||
    m.schedule.length < 2 ||
    m.schedule.length > 5
  )
    throw Error("count");
  for (const task of m.tasks) {
    if (
      task.format !== p.answerFormat ||
      !task.steps.length ||
      task.steps.length > p.stepsPerTask
    )
      throw Error("steps/format");
    const selectable = ["POINT", "CHOOSE"].includes(task.format);
    if (
      selectable
        ? task.options.length < 2 || task.options.length > 5
        : task.options.length !== 0
    )
      throw Error("options");
    for (const l of ["kk", "ru"] as const) {
      if (
        selectable &&
        (new Set(task.options.map((x) => x[l])).size !== task.options.length ||
          !task.options.some((x) => x[l] === task.answer[l]))
      )
        throw Error("answer");
    }
  }
  const texts = [
    ...m.schedule,
    m.summary,
    m.home,
    ...m.tasks.flatMap((t) => [
      ...t.steps,
      t.visual,
      t.answer,
      t.hint,
      ...t.options,
    ]),
  ];
  for (const entry of texts)
    for (const s of Object.values(entry)) {
      if (!s.trim() || s.length > 220 || !acceptable(s)) throw Error("content");
      if (
        s
          .split(/[.!?\n]+/u)
          .some(
            (sentence) =>
              sentence.trim().split(/\s+/u).length > p.maxSentenceWords,
          )
      )
        throw Error("sentence length");
    }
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
  skill: Exclude<Skill, "ADD">,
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
