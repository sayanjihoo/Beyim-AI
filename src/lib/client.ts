import { adapt } from "./adaptation/engine";
import type { Mark } from "./adaptation/types";
import { profiles, outcomes } from "./fixtures";
import { template, validateMaterial, acceptable } from "./lesson/material";
import type { Input } from "./lesson/material";
import { effectiveSkill, localMaterial, cardExtras } from "./lesson/offline";
import { points } from "./lesson/session";
import { applyEdit } from "./lesson/session";
import type { LessonView, Result, Finish, Workspace, Edit } from "./lesson/session";

export async function api<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  if (!r.ok) throw Error(String(r.status));
  return r.json();
}
interface DemoState {
  history: Mark[];
  lessons: Record<string, LessonView>;
  results: Record<string, { v: Finish; r: Result }>;
}
const KEY = "qadam.demo.v1";
function load(): DemoState {
  const data = localStorage.getItem(KEY);
  return data
    ? JSON.parse(data)
    : {
        lessons: {},
        results: {},
        history: profiles.flatMap((p, i) =>
          outcomes[i].map((outcome, j) => ({
            studentCode: p.code,
            skill: "COUNT",
            sequence: 1,
            position: j + 1,
            outcome,
          })),
        ),
      };
}
export const workspace = (offline: boolean): Promise<Workspace> =>
  offline ? Promise.resolve({ profiles, ai: false }) : api("session");
export async function start(offline: boolean, v: Input): Promise<LessonView> {
  v = { ...v, skill: effectiveSkill(v.skill, v.topic) };
  if (!offline) return api("lesson", v);
  if (!acceptable(v.topic)) throw Error("422");
  const state = load();
  if (state.lessons[v.requestId]) return state.lessons[v.requestId];
  const p = profiles.find((s) => s.code === v.code)!;
  const { params } = adapt(p, v.skill, state.history);
  const { material, source, variant, notice } = localMaterial(v, params);
  if (!material.tasks.length) throw Error("400");
  const sequence =
    1 +
    Math.max(
      1,
      ...Object.values(state.lessons)
        .filter((l) => l.code === v.code)
        .map((l) => l.sequence),
    );
  const lesson: LessonView = {
    id: v.requestId,
    code: v.code,
    skill: v.skill,
    params,
    material,
    source,
    variant,
    sequence,
    ...(notice ? { notice } : {}),
  };
  state.lessons[lesson.id] = lesson;
  localStorage.setItem(KEY, JSON.stringify(state));
  return lesson;
}
export async function finish(offline: boolean, v: Finish): Promise<Result> {
  if (!offline) return api("complete", v);
  const state = load(),
    lesson = state.lessons[v.id],
    saved = state.results[v.id];
  if (!lesson || v.marks.length !== lesson.material.tasks.length)
    throw Error("422");
  const same = saved && JSON.stringify(saved.v.marks) === JSON.stringify(v.marks);
  if (same) return saved.r;
  // Marks may be corrected until the next lesson of this skill is started.
  const later = saved
    ? Object.values(state.lessons).some(
        (l) => l.code === lesson.code && l.skill === lesson.skill && l.sequence > lesson.sequence,
      )
    : state.history.some(
        (m) =>
          m.studentCode === lesson.code &&
          m.skill === lesson.skill &&
          m.sequence > lesson.sequence,
      );
  if (later) throw Error("409");
  const p = profiles.find((s) => s.code === lesson.code)!;
  state.history = state.history.filter(
    (m) => !(m.studentCode === p.code && m.sequence === lesson.sequence),
  );
  state.history.push(
    ...v.marks.map((outcome, j) => ({
      studentCode: p.code,
      skill: lesson.skill,
      sequence: lesson.sequence,
      position: j + 1,
      outcome,
    })),
  );
  const a = adapt(p, lesson.skill, state.history);
  const r: Result = {
    params: a.params,
    decisions: a.decisions.filter((d) => d.sequence === lesson.sequence),
    points: points(state.history.filter((m) => m.studentCode === p.code)),
    card: {
      summary: lesson.material.summary,
      home: lesson.material.home,
      ...cardExtras(lesson.skill, lesson.variant),
    },
    path: "#home/" + lesson.skill + "/" + (lesson.variant ?? "base"),
  };
  // Keep the first service result of the child's attempts; marks belong to the teacher.
  state.results[v.id] = { v: { ...v, checks: saved?.v.checks ?? v.checks }, r };
  localStorage.setItem(KEY, JSON.stringify(state));
  return r;
}
// Thrown when the validator rejects an edited task; `problems` are shown to the teacher.
export class EditRejected extends Error {
  constructor(public problems: string[]) {
    super("422");
  }
}
export async function editTask(offline: boolean, v: Edit): Promise<LessonView> {
  if (!offline) {
    const r = await fetch("/api/task", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(v),
    });
    if (r.status === 422) {
      const body = await r.json().catch(() => ({}));
      throw new EditRejected(body.problems ?? []);
    }
    if (!r.ok) throw Error(String(r.status));
    return r.json();
  }
  const state = load();
  const lesson = state.lessons[v.id];
  if (!lesson) throw Error("404");
  if (state.results[v.id]) throw Error("409");
  const result = applyEdit(lesson, v.index, v.task);
  if ("problems" in result) throw new EditRejected(result.problems);
  state.lessons[v.id] = result.view;
  localStorage.setItem(KEY, JSON.stringify(state));
  return result.view;
}
