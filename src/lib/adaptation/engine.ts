import { markSchema, profileSchema, skillSchema } from "./types";
import type { AdaptationParams, Mark, Profile, Skill } from "./types";
import { rules } from "./config";

const readingLimits = rules.readingLimits;
export function startTasks(attentionMinutes: number) {
  return rules.tasksByAttention.find((r) => attentionMinutes < r.below)!.tasks;
}
// The attention limit for tasks in one lesson.
export function maxTasks(attentionMinutes: number) {
  return Math.min(rules.maxTasks, startTasks(attentionMinutes) + rules.extraTasks);
}

function initialParams(p: Profile): AdaptationParams {
  const limits = readingLimits[p.reading];
  return {
    maxSentenceWords: limits.words,
    stepsPerTask: Math.min(
      3,
      limits.steps,
      p.attentionMinutes < rules.oneStepBelowMinutes ? 1 : 3,
    ),
    tasksPerLesson: startTasks(p.attentionMinutes),
    answerFormat: p.answerFormat,
    usePictograms:
      p.visualSupport || p.reading === "NONE" || p.reading === "SYLLABLES",
    fontScale: limits.scale,
    interestTheme: p.interestTheme,
    hintLevel: 1,
  };
}

type Field = "stepsPerTask" | "hintLevel" | "answerFormat" | "tasksPerLesson";
type Change = { field: Field; before: number | string; after: number | string };
type Reason = "easier" | "harder" | "hints" | "moreTasks" | "fewerTasks";
export interface Decision {
  sequence: number;
  position: number;
  rule: Reason;
  changes: Change[];
  explanation: { kk: string; ru: string };
  /** 2.3: the teacher declined this change; the parameters stayed as they were. */
  vetoed?: boolean;
  /**
   * 2.5: learned from the teacher — this rule was declined for this student and skill in two
   * earlier lessons, so it is no longer applied; shown so the teacher sees why nothing changed.
   */
  learned?: boolean;
}
/** How many earlier declines of one rule (same student and skill) silence it. */
export const LEARN_AFTER = 2;
/** A change the teacher declined ("Өзгертпеу"), identified by where the rule fired. */
export interface Veto {
  studentCode: string;
  skill: Skill;
  sequence: number;
  position: number;
  rule: Reason;
}
export type { Reason };

const labels = {
  stepsPerTask: ["Қадам саны", "Шагов в задании"],
  hintLevel: ["Көмек деңгейі", "Уровень подсказки"],
  answerFormat: ["Жауап беру тәсілі", "Формат ответа"],
  tasksPerLesson: ["Сабақтағы тапсырма саны", "Заданий в уроке"],
} as const;
const formats = {
  POINT: ["көрсету", "показать"],
  CHOOSE: ["таңдау", "выбрать"],
  SAY: ["айту", "сказать"],
  WRITE: ["жазу", "написать"],
} as const;
const pct = (x: number) => Math.round(x * 100) + "%";
const reasons: Record<Reason, [string, string]> = {
  easier: [
    "Қатарынан екі тапсырманы орындау қиын болды.",
    "Два задания подряд вызвали затруднение.",
  ],
  harder: [
    "Үш тапсырманы қатарынан өздігінен орындады.",
    "Три задания подряд выполнены самостоятельно.",
  ],
  hints: [
    `Қатарынан ${rules.hintStreak} тапсырма көмекпен орындалды. Көмек енді бірден көрсетіледі, қадамдар өзгермейді.`,
    `${rules.hintStreak} задания подряд выполнены с подсказкой. Подсказка теперь видна сразу, шаги не меняются.`,
  ],
  moreTasks: [
    `${rules.highLessons} сабақ қатарынан тапсырмалардың кемінде ${pct(rules.highShare)} өздігінен орындалды.`,
    `${rules.highLessons} урока подряд не меньше ${pct(rules.highShare)} заданий выполнено самостоятельно.`,
  ],
  fewerTasks: [
    `Сабақта тапсырмалардың ${pct(rules.lowShare)} немесе одан азы өздігінен орындалды.`,
    `В уроке самостоятельно выполнено ${pct(rules.lowShare)} заданий или меньше.`,
  ],
};
function describe(changes: Change[], reason: Reason, lang: "kk" | "ru") {
  const i = lang === "kk" ? 0 : 1;
  const display = (v: number | string) =>
    typeof v === "string" ? formats[v as Profile["answerFormat"]][i] : v;
  return [
    reasons[reason][i],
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
  vetoes: readonly Veto[] = [],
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
  const record = (mark: Mark, reason: Reason, before: AdaptationParams) => {
    const fields = [
      "stepsPerTask",
      "hintLevel",
      "answerFormat",
      "tasksPerLesson",
    ] as const;
    const changes = fields
      .filter((k) => before[k] !== params[k])
      .map((field) => ({ field, before: before[field], after: params[field] }));
    const vetoed = vetoes.some(
      (v) =>
        v.studentCode === p.code &&
        v.skill === skill &&
        v.sequence === mark.sequence &&
        v.position === mark.position &&
        v.rule === reason,
    );
    // Learning from the teacher: declined in two earlier lessons of this skill → silenced.
    const declinedBefore = new Set(
      vetoes
        .filter((v) => v.studentCode === p.code && v.skill === skill && v.rule === reason && v.sequence < mark.sequence)
        .map((v) => v.sequence),
    ).size;
    const learned = !vetoed && declinedBefore >= LEARN_AFTER;
    // The teacher has the last word: a declined change is shown, but not applied.
    if (vetoed || learned) Object.assign(params, before);
    if (changes.length)
      decisions.push({
        ...(vetoed ? { vetoed: true } : {}),
        ...(learned ? { learned: true } : {}),
        sequence: mark.sequence,
        position: mark.position,
        rule: reason,
        changes,
        explanation: {
          kk: describe(changes, reason, "kk"),
          ru: describe(changes, reason, "ru"),
        },
      });
  };
  let successes = 0;
  let difficulties = 0;
  let hints = 0;
  let lessonAlone = 0;
  let lessonTotal = 0;
  let highLessons = 0;
  for (const [index, mark] of marks.entries()) {
    const last = marks[index - 1];
    if (last?.sequence === mark.sequence && last.position === mark.position) {
      throw new Error("Duplicate task mark");
    }
    successes = mark.outcome === "ALONE" ? successes + 1 : 0;
    difficulties = mark.outcome === "UNCOMPLETED" ? difficulties + 1 : 0;
    hints = mark.outcome === "WITH_HINT" ? hints + 1 : 0;
    lessonTotal++;
    if (mark.outcome === "ALONE") lessonAlone++;
    if (
      successes >= rules.aloneStreak ||
      difficulties >= rules.difficultStreak
    ) {
      const easier = difficulties >= rules.difficultStreak;
      const before = { ...params };
      if (easier) {
        params.stepsPerTask = Math.max(1, params.stepsPerTask - 1);
        params.hintLevel = Math.min(2, params.hintLevel + 1) as 1 | 2;
        // Pointing remains available even at the highest support level.
        params.answerFormat = p.answerFormat === "POINT" ? "POINT" : "CHOOSE";
      } else {
        const ceiling =
          p.attentionMinutes < rules.oneStepBelowMinutes
            ? 1
            : readingLimits[p.reading].steps;
        params.stepsPerTask = Math.min(ceiling, params.stepsPerTask + 1);
        params.hintLevel = Math.max(0, params.hintLevel - 1) as 0 | 1;
        params.answerFormat = p.answerFormat;
      }
      record(mark, easier ? "easier" : "harder", before);
      successes = difficulties = 0;
    }
    if (hints >= rules.hintStreak) {
      // The hint appears at once; the steps stay as they are.
      const before = { ...params };
      params.hintLevel = Math.min(2, params.hintLevel + 1) as 1 | 2;
      record(mark, "hints", before);
      hints = 0;
    }
    const next = marks[index + 1];
    if (next?.sequence === mark.sequence) continue;
    // End of a lesson. Only a lesson in which every task was marked counts.
    if (lessonTotal === params.tasksPerLesson) {
      const share = lessonAlone / lessonTotal;
      const before = { ...params };
      if (share <= rules.lowShare) {
        highLessons = 0;
        params.tasksPerLesson = Math.max(
          rules.minTasks,
          params.tasksPerLesson - 1,
        );
        record(mark, "fewerTasks", before);
      } else if (share >= rules.highShare) {
        highLessons++;
        if (highLessons >= rules.highLessons) {
          highLessons = 0;
          params.tasksPerLesson = Math.min(
            maxTasks(p.attentionMinutes),
            params.tasksPerLesson + 1,
          );
          record(mark, "moreTasks", before);
        }
      } else highLessons = 0;
    }
    lessonAlone = lessonTotal = 0;
  }
  return { params, decisions };
}
