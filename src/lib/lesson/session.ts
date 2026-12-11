import { z } from "zod";
import { outcomeSchema } from "../adaptation/types";
import type {
  Profile,
  Skill,
  AdaptationParams,
  Mark,
} from "../adaptation/types";
import type { Decision } from "../adaptation/engine";
import { taskSchema, materialProblems } from "./material";
import type { Material, Bi } from "./material";
export interface LessonView {
  id: string;
  code: string;
  skill: Skill;
  params: AdaptationParams;
  material: Material;
  variant?: string;
  source: "demo" | "fallback" | "ai";
  sequence: number;
  // Teacher-only note on how the topic was recognised.
  notice?: Bi;
  // AI mode: provider calls spent on repairs.
  repairs?: number;
  // Positions (0-based) of tasks the teacher edited.
  edited?: number[];
  // 2.3 (offline): when the lesson was prepared and the teacher's topic, for the journal.
  createdAt?: string;
  topic?: string;
}
export const editSchema = z
  .object({
    id: z.string().uuid(),
    index: z.number().int().min(0).max(4),
    task: taskSchema,
  })
  .strict();
export type Edit = z.infer<typeof editSchema>;
// Replace one task and validate the whole lesson again with the lesson's own parameters.
export function applyEdit(
  view: LessonView,
  index: number,
  task: Material["tasks"][number],
): { view: LessonView } | { problems: string[] } {
  if (!view.material.tasks[index]) return { problems: ["task " + (index + 1) + ": not found"] };
  const material = {
    ...view.material,
    tasks: view.material.tasks.map((t, i) => (i === index ? task : t)),
  };
  const problems = materialProblems(material, view.params);
  if (problems.length) return { problems };
  return {
    view: {
      ...view,
      material,
      edited: [...new Set([...(view.edited ?? []), index])].sort(),
    },
  };
}
// Service result of one task in child mode. Only these two values are kept, never the answer.
export const checkSchema = z
  .object({
    firstTry: z.boolean().nullable(),
    attempts: z.number().int().min(0).max(50),
  })
  .strict();
export type Check = z.infer<typeof checkSchema>;
export interface ChildProgress {
  step: number;
  checks: Check[];
}
const draftLanguage = z.enum(["kk", "ru"]);
const draftChecks = z.array(checkSchema).min(2).max(5);
export const lessonDraftSchema = z.discriminatedUnion("stage", [
  z.object({ stage: z.literal("prepare"), language: draftLanguage }),
  z.object({
    stage: z.literal("child"),
    language: draftLanguage,
    step: z.number().int().min(0).max(4),
    checks: draftChecks,
  }),
  z.object({
    stage: z.literal("rate"),
    language: draftLanguage,
    checks: draftChecks,
    marks: z.array(outcomeSchema.nullable()).min(2).max(5),
  }),
]);
export type LessonDraft = z.infer<typeof lessonDraftSchema>;
export const finishSchema = z
  .object({
    id: z.string().uuid(),
    marks: z.array(outcomeSchema).min(2).max(5),
    checks: z.array(checkSchema).max(5).optional(),
  })
  .strict();
export type Finish = z.infer<typeof finishSchema>;
export interface Card {
  summary: Bi;
  home: Bi;
  // Picture of the home exercise and a line "if it is hard…" (derived, not stored).
  icon?: string;
  ifHard?: Bi;
  /** The link was cut or edited: the page asks for a new link instead of showing homework. */
  broken?: boolean;
}
export interface Point {
  skill: Skill;
  sequence: number;
  alone: number;
  total: number;
}
export interface Result {
  params: AdaptationParams;
  decisions: Decision[];
  points: Point[];
  card: Card;
  path: string;
  // 2.3 (offline): short code the parent sends back from home (H-XXXXXX).
  token?: string;
}
export interface Workspace {
  profiles: Profile[];
  ai: boolean;
  geminiTopics?: Bi;
  /** 2.7: the site's own AI function answers (offline version, online only). */
  cloudAi?: boolean;
}
export function points(history: Mark[]): Point[] {
  const rows = new Map<string, Point>();
  for (const m of history) {
    const key = m.skill + ":" + m.sequence;
    const p = rows.get(key) ?? {
      skill: m.skill,
      sequence: m.sequence,
      alone: 0,
      total: 0,
    };
    p.total++;
    if (m.outcome === "ALONE") p.alone++;
    rows.set(key, p);
  }
  return [...rows.values()].sort((a, b) => a.sequence - b.sequence);
}
