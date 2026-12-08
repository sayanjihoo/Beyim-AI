import { markSchema, profileSchema, skillSchema } from "./types";
import type { AdaptationParams, Mark, Profile, Skill } from "./types";

const readingLimits = {
  NONE: { words: 3, steps: 1, scale: 1.6 },
  SYLLABLES: { words: 4, steps: 2, scale: 1.5 },
  WORDS: { words: 6, steps: 3, scale: 1.35 },
  TEXT: { words: 9, steps: 4, scale: 1.2 },
} as const;

function initialParams(p: Profile): AdaptationParams {
  const limits = readingLimits[p.reading];
  return {
    maxSentenceWords: limits.words,
    stepsPerTask: Math.min(3, limits.steps, p.attentionMinutes < 5 ? 1 : 3),
    tasksPerLesson:
      p.attentionMinutes < 6 ? 3 : p.attentionMinutes < 12 ? 4 : 5,
    answerFormat: p.answerFormat,
    usePictograms:
      p.visualSupport || p.reading === "NONE" || p.reading === "SYLLABLES",
    fontScale: limits.scale,
    interestTheme: p.interestTheme,
    hintLevel: 1,
  };
}

type Field = "stepsPerTask" | "hintLevel" | "answerFormat";
type Change = { field: Field; before: number | string; after: number | string };
export interface Decision {
  sequence: number;
  position: number;
  changes: Change[];
  explanation: { kk: string; ru: string };
}

const labels = {
  stepsPerTask: ["Қадам саны", "Шагов в задании"],
  hintLevel: ["Көмек деңгейі", "Уровень подсказки"],
  answerFormat: ["Жауап беру тәсілі", "Формат ответа"],
} as const;
const formats = {
  POINT: ["көрсету", "показать"],
  CHOOSE: ["таңдау", "выбрать"],
  SAY: ["айту", "сказать"],
  WRITE: ["жазу", "написать"],
} as const;

function describe(changes: Change[], easier: boolean, lang: "kk" | "ru") {
  const i = lang === "kk" ? 0 : 1;
  const display = (v: number | string) =>
    typeof v === "string" ? formats[v as Profile["answerFormat"]][i] : v;
  const reason = easier
    ? [
        "Қатарынан екі тапсырманы орындау қиын болды.",
        "Два задания подряд вызвали затруднение.",
      ]
    : [
        "Үш тапсырманы қатарынан өздігінен орындады.",
        "Три задания подряд выполнены самостоятельно.",
      ];
  return [
    reason[i],
    ...changes.map(
      (c) =>
        labels[c.field][i] +
        ": " +
        display(c.before) +
        " → " +
        display(c.after) +
        ".",
    ),
  ].join(" ");
}

export function adapt(
  profile: Profile,
  skill: Skill,
  history: readonly Mark[],
) {
  const p = profileSchema.parse(profile);
  skillSchema.parse(skill);
  const params = initialParams(p);
  const decisions: Decision[] = [];
  const marks = markSchema
    .array()
    .parse(history)
    .filter((m) => m.studentCode === p.code && m.skill === skill)
    .sort((a, b) => a.sequence - b.sequence || a.position - b.position);
  let successes = 0;
  let difficulties = 0;
  for (const [index, mark] of marks.entries()) {
    const last = marks[index - 1];
    if (last?.sequence === mark.sequence && last.position === mark.position) {
      throw new Error("Duplicate task mark");
    }
    successes = mark.outcome === "ALONE" ? successes + 1 : 0;
    difficulties = mark.outcome === "UNCOMPLETED" ? difficulties + 1 : 0;
    if (successes < 3 && difficulties < 2) continue;
    const easier = difficulties === 2;
    const before = { ...params };
    if (easier) {
      params.stepsPerTask = Math.max(1, params.stepsPerTask - 1);
      params.hintLevel = Math.min(2, params.hintLevel + 1) as 1 | 2;
      // Pointing remains available even at the highest support level.
      params.answerFormat = p.answerFormat === "POINT" ? "POINT" : "CHOOSE";
    } else {
      const ceiling =
        p.attentionMinutes < 5 ? 1 : readingLimits[p.reading].steps;
      params.stepsPerTask = Math.min(ceiling, params.stepsPerTask + 1);
      params.hintLevel = Math.max(0, params.hintLevel - 1) as 0 | 1;
      params.answerFormat = p.answerFormat;
    }
    const fields = ["stepsPerTask", "hintLevel", "answerFormat"] as const;
    const changes = fields
      .filter((k) => before[k] !== params[k])
      .map((field) => ({ field, before: before[field], after: params[field] }));
    if (changes.length)
      decisions.push({
        sequence: mark.sequence,
        position: mark.position,
        changes,
        explanation: {
          kk: describe(changes, easier, "kk"),
          ru: describe(changes, easier, "ru"),
        },
      });
    successes = difficulties = 0;
  }
  return { params, decisions };
}
