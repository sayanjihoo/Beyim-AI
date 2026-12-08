import { z } from "zod";
import { outcomeSchema } from "../adaptation/types";
import type {
  Profile,
  Skill,
  AdaptationParams,
  Mark,
} from "../adaptation/types";
import type { Decision } from "../adaptation/engine";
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
}
export const finishSchema = z
  .object({
    id: z.string().uuid(),
    marks: z.array(outcomeSchema).min(3).max(5),
  })
  .strict();
export type Finish = z.infer<typeof finishSchema>;
export interface Card {
  summary: Bi;
  home: Bi;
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
}
export interface Workspace {
  profiles: Profile[];
  ai: boolean;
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
