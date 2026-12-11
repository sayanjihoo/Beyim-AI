import { adapt } from "./adaptation/engine";
import type { Decision, Veto } from "./adaptation/engine";
import type { AdaptationParams, Mark, Profile } from "./adaptation/types";
import { allStudents, DEMO_KEY, findStudent, initialDemoState, ownStudents } from "./students";
import { plans, type Plan } from "./plan";
import { template, validateMaterial, acceptable, pair } from "./lesson/material";
import type { Input, Material } from "./lesson/material";
import { effectiveSkill, localMaterial, cardExtras } from "./lesson/offline";
import { points } from "./lesson/session";
import { applyEdit, lessonDraftSchema } from "./lesson/session";
import type { LessonView, Result, Finish, Workspace, Edit, LessonDraft } from "./lesson/session";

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
/** Where a rule fired inside a lesson; the lesson gives the student and the skill. */
export type VetoKey = Pick<Veto, "sequence" | "position" | "rule">;
export type HomeOutcome = "DONE" | "HARD";
interface Saved {
  v: Finish;
  r: Result;
  // 2.3: changes the teacher declined, the parent's answer from home, the teacher's note.
  vetoes?: VetoKey[];
  home?: { outcome: HomeOutcome; at: string };
  note?: string;
}
interface DemoState {
  history: Mark[];
  lessons: Record<string, LessonView>;
  results: Record<string, Saved>;
  drafts?: Record<string, { updatedAt: number; progress: LessonDraft }>;
}
function vetoesOf(state: DemoState, skipLesson?: string): Veto[] {
  return Object.entries(state.results).flatMap(([id, s]) => {
    const l = state.lessons[id];
    if (!l || id === skipLesson) return [];
    return (s.vetoes ?? []).map((v) => ({ ...v, studentCode: l.code, skill: l.skill }));
  });
}
/** The code a parent sends back: the first six hex digits of the lesson id. */
export const homeToken = (lessonId: string) => lessonId.replace(/-/g, "").slice(0, 6).toUpperCase();
function compute(state: DemoState, lesson: LessonView, p: Profile, extra: VetoKey[]): Result {
  const vetoes = [
    ...vetoesOf(state, lesson.id),
    ...extra.map((v) => ({ ...v, studentCode: p.code, skill: lesson.skill })),
  ];
  const a = adapt(p, lesson.skill, state.history, vetoes);
  return {
    params: a.params,
    decisions: a.decisions.filter((d) => d.sequence === lesson.sequence),
    points: points(state.history.filter((m) => m.studentCode === p.code)),
    card: {
      summary: lesson.material.summary,
      home: lesson.material.home,
      ...cardExtras(lesson.skill, lesson.variant),
    },
    path: "#home/" + lesson.skill + "/" + (lesson.variant ?? "base"),
    token: homeToken(lesson.id),
  };
}
const laterLesson = (state: DemoState, lesson: LessonView) =>
  Object.values(state.lessons).some(
    (l) => l.code === lesson.code && l.skill === lesson.skill && l.sequence > lesson.sequence,
  );
const laterResult = (state: DemoState, lesson: LessonView) =>
  state.history.some(
    (m) => m.studentCode === lesson.code && m.skill === lesson.skill && m.sequence > lesson.sequence,
  );
const KEY = DEMO_KEY;
function load(): DemoState {
  const data = localStorage.getItem(KEY);
  return data ? JSON.parse(data) : (initialDemoState() as unknown as DemoState);
}
export function unfinishedLesson(id?: string): { lesson: LessonView; progress: LessonDraft } | null {
  try {
    const state = load();
    const drafts = Object.entries(state.drafts ?? {}).reverse()
      .sort(([, a], [, b]) => (b?.updatedAt ?? 0) - (a?.updatedAt ?? 0));
    for (const [lessonId, entry] of drafts) {
      if (id && lessonId !== id) continue;
      const lesson = state.lessons[lessonId];
      if (!lesson || state.results[lessonId] || !findStudent(lesson.code) || laterResult(state, lesson)) continue;
      const draft = lessonDraftSchema.safeParse(entry?.progress);
      if (!draft.success) continue;
      const progress = draft.data;
      const count = lesson.material?.tasks?.length;
      if (!count) continue;
      if (progress.stage !== "prepare" && progress.checks.length !== count) continue;
      if (progress.stage === "child" && progress.step >= count) continue;
      if (progress.stage === "rate" && progress.marks.length !== count) continue;
      return { lesson, progress };
    }
  } catch {}
  return null;
}

export function checkpointLesson(id: string, progress: LessonDraft) {
  try {
    const state = load();
    const lesson = state.lessons[id];
    if (!lesson || !state.drafts?.[id] || state.results[id] || laterResult(state, lesson)) return;
    delete state.drafts[id];
    state.drafts[id] = { updatedAt: Date.now(), progress };
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // The current lesson can still be completed when the browser refuses a draft write.
  }
}
export const workspace = async (offline: boolean): Promise<Workspace> => {
  if (!offline) return api("session");
  const cloudAi = await cloudAiAvailable();
  return { profiles: allStudents(), ai: cloudAi, cloudAi };
};
/** 2.7: on the published site, /api/ai-lesson says whether a model key is configured. */
async function cloudAiAvailable(): Promise<boolean> {
  try {
    if (typeof location === "undefined" || !/^https?:$/.test(location.protocol)) return false;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
    const r = await fetch("/api/ai-lesson", { cache: "no-store", signal: AbortSignal.timeout(2500) });
    return r.ok && (await r.json()).ai === true;
  } catch {
    return false;
  }
}
/** 2.7: the model drafts tasks for the teacher's topic; null when unavailable or rejected. */
async function cloudDraft(v: Input, params: AdaptationParams): Promise<Material | null> {
  if (v.mode !== "ai" || v.skill === "EMOTION" || v.skill === "ROUTINE") return null;
  try {
    const r = await fetch("/api/ai-lesson", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(28000),
      body: JSON.stringify({ topic: v.topic.trim().slice(0, 200), skill: v.skill, language: v.language, params }),
    });
    if (!r.ok) return null;
    const { material } = await r.json();
    return validateMaterial(material, params);
  } catch {
    return null;
  }
}
export async function start(offline: boolean, v: Input): Promise<LessonView> {
  v = { ...v, skill: effectiveSkill(v.skill, v.topic) };
  if (!offline) return api("lesson", v);
  if (!acceptable(v.topic)) throw Error("422");
  const state = load();
  if (state.lessons[v.requestId]) return state.lessons[v.requestId];
  const p = findStudent(v.code);
  if (!p) throw Error("422");
  const { params } = adapt(p, v.skill, state.history, vetoesOf(state));
  const drafted = await cloudDraft(v, params);
  const local = drafted ? null : localMaterial(v, params);
  const { material, source, variant, notice } = drafted
    ? {
        material: drafted,
        source: "ai" as const,
        variant: undefined,
        notice: pair(
          "AI тапсырмаларды тақырыбыңыз бойынша жазды, мектеп тексеруінен өтті. Балаға бермес бұрын қарап шығыңыз.",
          "AI написал задания по вашей теме, они прошли школьную проверку. Просмотрите их перед уроком.",
        ),
      }
    : v.mode === "ai" && v.skill !== "EMOTION" && v.skill !== "ROUTINE"
      ? {
          ...local!,
          notice: pair(
            "AI қазір қолжетімсіз — сабақ жергілікті жиналды." + (local!.notice ? " " + local!.notice.kk : ""),
            "AI сейчас недоступен — урок собран локально." + (local!.notice ? " " + local!.notice.ru : ""),
          ),
        }
      : local!;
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
    createdAt: new Date().toISOString(),
    topic: v.topic.trim().slice(0, 200),
    ...(notice ? { notice } : {}),
  };
  state.lessons[lesson.id] = lesson;
  (state.drafts ??= {})[lesson.id] = {
    updatedAt: Date.now(),
    progress: { stage: "prepare", language: v.language },
  };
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
  const later = saved ? laterLesson(state, lesson) : laterResult(state, lesson);
  if (later) throw Error("409");
  const p = findStudent(lesson.code);
  if (!p) throw Error("422");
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
  // New marks start a new set of decisions: earlier "Өзгертпеу" choices no longer apply.
  const r = compute(state, lesson, p, []);
  // Keep the first service result of the child's attempts; marks belong to the teacher.
  state.results[v.id] = {
    v: { ...v, checks: saved?.v.checks ?? v.checks },
    r,
    ...(saved?.home ? { home: saved.home } : {}),
    ...(saved?.note ? { note: saved.note } : {}),
  };
  for (const id of Object.keys(state.drafts ?? {})) {
    const draft = state.lessons[id];
    if (id === v.id || (draft && draft.code === lesson.code && draft.skill === lesson.skill && draft.sequence < lesson.sequence))
      delete state.drafts![id];
  }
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

export interface StudentStats {
  lessons: number;
  /** Share of tasks done independently per lesson, oldest first (all skills). */
  trend: number[];
  lastSkill: Mark["skill"] | null;
}
/** Per-student summary for the students screen (offline workspace only). */
export function studentStats(): Record<string, StudentStats> {
  const out: Record<string, StudentStats> = {};
  const history = load().history;
  const byStudent = new Map<string, Mark[]>();
  for (const m of history) byStudent.set(m.studentCode, [...(byStudent.get(m.studentCode) ?? []), m]);
  for (const [code, marks] of byStudent) {
    const pts = points(marks);
    out[code] = {
      lessons: pts.length,
      trend: pts.map((p) => Math.round((100 * p.alone) / p.total)),
      lastSkill: pts.at(-1)?.skill ?? null,
    };
  }
  return out;
}

// ---------- 2.3: the teacher decides, the journal, the parent's answer ----------

/** Accepts or declines one proposed change of a saved lesson ("Қабылдау" / "Өзгертпеу"). */
export async function decide(
  offline: boolean,
  lessonId: string,
  d: Pick<Decision, "sequence" | "position" | "rule">,
  accept: boolean,
): Promise<Result> {
  if (!offline) throw Error("501");
  const state = load(),
    lesson = state.lessons[lessonId],
    saved = state.results[lessonId];
  if (!lesson || !saved) throw Error("404");
  // Like the marks, a decision can be changed until the next lesson of this skill is prepared.
  if (laterLesson(state, lesson)) throw Error("409");
  const p = findStudent(lesson.code);
  if (!p) throw Error("422");
  const same = (v: VetoKey) => v.sequence === d.sequence && v.position === d.position && v.rule === d.rule;
  const vetoes = (saved.vetoes ?? []).filter((v) => !same(v));
  if (!accept) vetoes.push({ sequence: d.sequence, position: d.position, rule: d.rule });
  const r = compute(state, lesson, p, vetoes);
  state.results[lessonId] = { ...saved, r, vetoes };
  localStorage.setItem(KEY, JSON.stringify(state));
  return r;
}

/** The teacher's note on one lesson, for the journal (kept on this device only). */
export function setNote(lessonId: string, note: string) {
  const state = load();
  const saved = state.results[lessonId];
  if (!saved) throw Error("404");
  const clean = note.trim().slice(0, 300);
  // The same rule as for lesson texts: no diagnoses, medicines, phones, e-mails or links.
  if (clean && !acceptable(clean)) throw Error("unsafe");
  if (clean) saved.note = clean;
  else delete saved.note;
  localStorage.setItem(KEY, JSON.stringify(state));
}

/** Reads a parent's WhatsApp answer ("… H-1A2B3C …") and files it under that lesson. */
export function recordHome(message: string): { code: string; skill: LessonView["skill"]; outcome: HomeOutcome } {
  // Typed by hand on a Cyrillic keyboard, "Н-АВ12С3" uses look-alike letters: read them as Latin.
  const latin = message.replace(/[НнАаВвСсЕе]/g, (c) => ({ н: "H", а: "A", в: "B", с: "C", е: "E" })[c.toLowerCase() as "н"]);
  const m = /H-([0-9A-F]{6})\b/i.exec(latin);
  if (!m) throw Error("no-code");
  // A parent may type the answer by hand: "не получилось" / "шықпады" is the hard case, not "done".
  const failed = /не\s*получилось|не\s*вышло|шықпады|орындай\s*алмады/iu.test(message);
  const done = !failed && /✅|шықты|получилось/iu.test(message);
  const hard = failed || /⚠️|⚠|қиын|трудно/iu.test(message);
  if (done === hard) throw Error("no-outcome");
  const state = load();
  const id = Object.keys(state.results).find((x) => homeToken(x) === m[1].toUpperCase());
  const lesson = id ? state.lessons[id] : undefined;
  if (!id || !lesson) throw Error("unknown");
  const outcome: HomeOutcome = done ? "DONE" : "HARD";
  state.results[id].home = { outcome, at: new Date().toISOString() };
  localStorage.setItem(KEY, JSON.stringify(state));
  return { code: lesson.code, skill: lesson.skill, outcome };
}

export interface JournalEntry {
  id: string | null;
  sequence: number;
  createdAt: string | null;
  skill: LessonView["skill"];
  topic: string | null;
  marks: Mark["outcome"][];
  decisions: Decision[];
  home: Saved["home"] | null;
  note: string | null;
}
/** Everything about one student on this device, newest first: replaces the paper folder. */
export function journal(code: string): JournalEntry[] {
  const state = load();
  const lessons = Object.values(state.lessons).filter((l) => l.code === code);
  const entries: JournalEntry[] = lessons.map((l) => {
    const s = state.results[l.id];
    return {
      id: l.id,
      sequence: l.sequence,
      createdAt: l.createdAt ?? null,
      skill: l.skill,
      topic: l.topic ?? null,
      marks: s ? s.v.marks : [],
      decisions: s ? s.r.decisions : [],
      home: s?.home ?? null,
      note: s?.note ?? null,
    };
  });
  // Marks without a saved lesson (the fictional demo story) still belong in the journal.
  const known = new Set(lessons.map((l) => l.sequence));
  const rest = new Map<number, Mark[]>();
  for (const m of state.history)
    if (m.studentCode === code && !known.has(m.sequence))
      rest.set(m.sequence, [...(rest.get(m.sequence) ?? []), m]);
  const p = findStudent(code);
  for (const [sequence, ms] of rest)
    entries.push({
      id: null,
      sequence,
      createdAt: null,
      skill: ms[0].skill,
      topic: null,
      marks: ms.sort((a, b) => a.position - b.position).map((m) => m.outcome),
      decisions: p
        ? adapt(p, ms[0].skill, state.history, vetoesOf(state)).decisions.filter((d) => d.sequence === sequence)
        : [],
      home: null,
      note: null,
    });
  return entries.sort((a, b) => b.sequence - a.sequence);
}

export interface RecentLesson extends JournalEntry {
  code: string;
}
/** Saved lessons of the teacher's class, newest first («Соңғы сабақтар»). */
export function recentLessons(limit = 8): RecentLesson[] {
  const own = ownStudents();
  const codes = (own.length ? own : allStudents()).map((p) => p.code);
  return codes
    .flatMap((code) => journal(code).map((e) => ({ ...e, code })))
    .filter((e) => e.id && e.createdAt && e.marks.length)
    .sort((a, b) => Date.parse(b.createdAt!) - Date.parse(a.createdAt!))
    .slice(0, limit);
}

export interface PlannedLesson {
  plan: Plan;
  params: AdaptationParams;
  /** How many tasks and the first task, as the teacher will see them. */
  tasks: number;
  first: Material["tasks"][number] | null;
  /** Why the parameters changed after the last lesson (accepted changes only). */
  why: Decision[];
}
/** The class's planned lessons, earliest day first: parameters and tasks are ready to start. */
export function plannedLessons(): PlannedLesson[] {
  const state = load();
  const out: PlannedLesson[] = [];
  for (const plan of plans()) {
    const p = findStudent(plan.code);
    if (!p) continue;
    const { params } = adapt(p, plan.skill, state.history, vetoesOf(state));
    let material: Material | null = null;
    try {
      material = localMaterial({ skill: plan.skill, topic: plan.topic }, params).material;
    } catch {}
    const last = state.results[plan.after];
    out.push({
      plan,
      params,
      tasks: material?.tasks.length ?? params.tasksPerLesson,
      first: material?.tasks[0] ?? null,
      why: (last?.r.decisions ?? []).filter((d) => !d.vetoed && !d.learned),
    });
  }
  return out;
}

// ---------- 2.5: the class at a glance («Менің сыныбым») ----------

export interface ClassSummary {
  /** The teacher's own students (demo profiles excluded when there are own ones). */
  codes: string[];
  lessonsWeek: number;
  homeWeek: number;
  /** Lessons saved in the last 14 days whose parent card has no answer from home yet. */
  waitingHome: number;
  /** Students whose share of independent tasks grew from their first to their last lesson. */
  growing: string[];
  /** Students without a saved lesson in the last 3 days, oldest first ("кімге сабақ керек"). */
  due: string[];
}
const DAY = 86_400_000;
export function classSummary(now = Date.now()): ClassSummary {
  const state = load();
  const own = ownStudents();
  const codes = (own.length ? own : allStudents()).map((p) => p.code);
  const mine = new Set(codes);
  let lessonsWeek = 0,
    homeWeek = 0,
    waitingHome = 0;
  const last = new Map<string, number>();
  for (const l of Object.values(state.lessons)) {
    if (!mine.has(l.code)) continue;
    const saved = state.results[l.id];
    const at = l.createdAt ? Date.parse(l.createdAt) : NaN;
    if (!saved || Number.isNaN(at)) continue;
    last.set(l.code, Math.max(last.get(l.code) ?? 0, at));
    if (now - at <= 7 * DAY) lessonsWeek++;
    if (saved.home && now - Date.parse(saved.home.at) <= 7 * DAY) homeWeek++;
    if (!saved.home && now - at <= 14 * DAY) waitingHome++;
  }
  const stats = studentStats();
  const growing = codes.filter((c) => {
    const t = stats[c]?.trend ?? [];
    return t.length >= 2 && t.at(-1)! > t[0];
  });
  const due = codes
    .filter((c) => now - (last.get(c) ?? 0) > 3 * DAY)
    .sort((a, b) => (last.get(a) ?? 0) - (last.get(b) ?? 0));
  return { codes, lessonsWeek, homeWeek, waitingHome, growing, due };
}

// ---------- 2.5: pilot measurement («Пилот өлшемі») ----------
// The pilot compares preparation by hand with preparation in Бейім AI. The app measures its own
// side: seconds from the first word of the topic to "open for the child", tasks the teacher
// edited, proposals accepted and declined. The teacher logs the minutes spent by hand.
export const PILOT_KEY = "qadam.pilot.v1";
interface PilotManual {
  at: string;
  minutes: number;
}
/** Remembers how long the lesson took to prepare (only the first time it is opened). */
export function recordPrep(lessonId: string, seconds: number) {
  const state = load();
  const l = state.lessons[lessonId] as (LessonView & { prepSeconds?: number }) | undefined;
  if (!l || l.prepSeconds !== undefined || !(seconds > 0) || seconds > 4 * 3600) return;
  l.prepSeconds = Math.round(seconds);
  localStorage.setItem(KEY, JSON.stringify(state));
}
function manual(): PilotManual[] {
  try {
    const v = JSON.parse(localStorage.getItem(PILOT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x?.minutes === "number") : [];
  } catch {
    return [];
  }
}
export function addManualPrep(minutes: number) {
  if (!(minutes > 0 && minutes <= 240)) throw Error("minutes");
  localStorage.setItem(PILOT_KEY, JSON.stringify([...manual(), { at: new Date().toISOString(), minutes: Math.round(minutes) }]));
}
export interface PilotRow {
  date: string;
  code: string;
  skill: LessonView["skill"];
  prepSeconds: number;
  edited: number;
  accepted: number;
  declined: number;
}
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b),
    m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
export function pilotReport() {
  const state = load();
  const rows: PilotRow[] = Object.values(state.lessons)
    .map((l) => l as LessonView & { prepSeconds?: number })
    .filter((l) => l.prepSeconds !== undefined && !!l.createdAt)
    .map((l) => {
      const d = state.results[l.id]?.r.decisions ?? [];
      return {
        date: l.createdAt!.slice(0, 10),
        code: l.code,
        skill: l.skill,
        prepSeconds: l.prepSeconds!,
        edited: l.edited?.length ?? 0,
        accepted: d.filter((x) => !x.vetoed && !x.learned).length,
        declined: d.filter((x) => x.vetoed).length,
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  const m = manual();
  const proposals = rows.reduce((n, r) => n + r.accepted + r.declined, 0);
  return {
    rows,
    manual: m,
    medianQadamMin: rows.length ? Math.round((median(rows.map((r) => r.prepSeconds))! / 60) * 10) / 10 : null,
    medianManualMin: median(m.map((x) => x.minutes)),
    editsPerLesson: rows.length ? Math.round((rows.reduce((n, r) => n + r.edited, 0) / rows.length) * 10) / 10 : null,
    acceptedShare: proposals ? Math.round((100 * rows.reduce((n, r) => n + r.accepted, 0)) / proposals) : null,
  };
}
