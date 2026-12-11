// The teacher's own students, kept on this device only (localStorage).
// A student is a code and a functional profile: no name, no diagnosis, no photo.
import { profileSchema, markSchema, type Profile, type Mark } from "./adaptation/types";
import { profiles as demo, outcomes } from "./fixtures";
import { z } from "zod";

import { PLAN_KEY, keepPlansOf, removePlan } from "./plan";
export const STUDENTS_KEY = "qadam.students.v1";
// Kept here (not imported from ./teacher) so the backup code has no dependency on the validator.
export const TEACHER_KEY = "qadam.teacher.v1";
export const DEMO_KEY = "qadam.demo.v1";

const store = () => (typeof localStorage === "undefined" ? null : localStorage);

export function ownStudents(): Profile[] {
  try {
    const v = JSON.parse(store()?.getItem(STUDENTS_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => profileSchema.safeParse(x).success) : [];
  } catch {
    return [];
  }
}

/** The fictional demo story every new device starts with (not real children). */
export function initialDemoState() {
  return {
    lessons: {} as Record<string, unknown>,
    results: {} as Record<string, unknown>,
    drafts: {} as Record<string, unknown>,
    history: demo.flatMap((p, i) =>
      outcomes[i].map((outcome, j) => ({
        studentCode: p.code,
        skill: "COUNT" as const,
        sequence: 1,
        position: j + 1,
        outcome,
      })),
    ) as Mark[],
  };
}

export const isDemo = (code: string) => demo.some((p) => p.code === code);

/** Own students first (newest first), then the three fictional demo profiles. */
export function allStudents(): Profile[] {
  return [...ownStudents(), ...demo];
}

export function findStudent(code: string): Profile | undefined {
  return allStudents().find((p) => p.code === code);
}

/** Creates or updates an own student. Demo profiles are read-only. */
export function saveStudent(p: Profile, previousCode?: string): Profile {
  const ok = profileSchema.parse(p);
  if (isDemo(ok.code)) throw Error("demo");
  const list = ownStudents();
  if (ok.code !== previousCode && list.some((x) => x.code === ok.code)) throw Error("taken");
  const rest = list.filter((x) => x.code !== (previousCode ?? ok.code));
  store()?.setItem(STUDENTS_KEY, JSON.stringify([ok, ...rest]));
  if (previousCode && previousCode !== ok.code) renameInHistory(previousCode, ok.code);
  return ok;
}

/** Removes an own student together with all their lessons and marks on this device. */
export function removeStudent(code: string) {
  if (isDemo(code)) throw Error("demo");
  store()?.setItem(STUDENTS_KEY, JSON.stringify(ownStudents().filter((x) => x.code !== code)));
  removePlan(code);
  editDemoState((s) => {
    s.history = (s.history ?? []).filter((m: Mark) => m.studentCode !== code);
    for (const [id, l] of Object.entries(s.lessons ?? {}))
      if ((l as { code?: string }).code === code) {
        delete s.lessons[id];
        delete s.results?.[id];
        delete s.drafts?.[id];
      }
  });
}

function renameInHistory(from: string, to: string) {
  editDemoState((s) => {
    for (const m of s.history ?? []) if (m.studentCode === from) m.studentCode = to;
    for (const l of Object.values(s.lessons ?? {}) as { code?: string }[])
      if (l.code === from) l.code = to;
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function editDemoState(f: (s: any) => void) {
  const raw = store()?.getItem(DEMO_KEY);
  if (!raw) return;
  try {
    const s = JSON.parse(raw);
    f(s);
    store()?.setItem(DEMO_KEY, JSON.stringify(s));
  } catch {}
}

/** First free code such as D-01, E-01 … (letters not used by the demo profiles). */
export function nextCode(): string {
  const taken = new Set(allStudents().map((p) => p.code));
  for (const letter of "DEFGHKLMNPRSTUVWXYZ")
    for (let n = 1; n < 100; n++) {
      const code = `${letter}-${String(n).padStart(2, "0")}`;
      if (!taken.has(code)) return code;
    }
  return "Z-9999";
}

export const blankStudent = (language: "kk" | "ru"): Profile => ({
  code: nextCode(),
  reading: "WORDS",
  visualSupport: true,
  attentionMinutes: 8,
  answerFormat: "CHOOSE",
  quietSound: true,
  calmColors: true,
  interestTheme: "ANIMALS",
  language,
});

// ---------- Backup: one JSON file the teacher keeps or moves to another device ----------

const backupSchema = z.object({
  format: z.literal("qadam-backup"),
  version: z.literal(1),
  createdAt: z.string(),
  students: z.array(profileSchema),
  history: z.array(markSchema),
  lessons: z.record(z.unknown()).default({}),
  results: z.record(z.unknown()).default({}),
  // 2.5: the teacher's account (role, optional name, school, class) moves with the backup.
  teacher: z
    .object({ role: z.string(), name: z.string(), school: z.string(), group: z.string(), since: z.string() })
    .optional(),
});
export type Backup = z.infer<typeof backupSchema>;

export function exportBackup(): Backup {
  let s: { history?: Mark[]; lessons?: Record<string, unknown>; results?: Record<string, unknown> } = {};
  try {
    s = JSON.parse(store()?.getItem(DEMO_KEY) ?? "{}");
  } catch {}
  const own = new Set(ownStudents().map((p) => p.code));
  // Only the teacher's own students travel; the fictional demo profiles stay behind.
  const lessons = Object.fromEntries(
    Object.entries(s.lessons ?? {}).filter(([, l]) => own.has((l as { code?: string }).code ?? "")),
  );
  return {
    format: "qadam-backup",
    version: 1,
    createdAt: new Date().toISOString(),
    students: ownStudents(),
    history: (s.history ?? []).filter((m) => own.has(m.studentCode)),
    lessons,
    results: Object.fromEntries(Object.entries(s.results ?? {}).filter(([id]) => id in lessons)),
    ...(teacherRaw() ? { teacher: teacherRaw() } : {}),
  };
}
function teacherRaw() {
  try {
    return JSON.parse(store()?.getItem(TEACHER_KEY) ?? "null") ?? undefined;
  } catch {
    return undefined;
  }
}

/** Merges a backup into this device. Returns how many students were added or updated. */
export function importBackup(json: string): number {
  const b = backupSchema.parse(JSON.parse(json));
  const codes = new Set(b.students.map((p) => p.code));
  if ([...codes].some(isDemo)) throw Error("demo");
  if (b.history.some((m) => !codes.has(m.studentCode))) throw Error("orphan");
  const keep = ownStudents().filter((p) => !codes.has(p.code));
  store()?.setItem(STUDENTS_KEY, JSON.stringify([...b.students, ...keep]));
  const raw = store()?.getItem(DEMO_KEY);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let s: any = null;
  try {
    s = raw ? JSON.parse(raw) : null;
  } catch {}
  // A device that never opened the demo gets its story first, so demo profiles keep it.
  if (!s || !Array.isArray(s.history)) s = initialDemoState();
  s.history = [...s.history.filter((m: Mark) => !codes.has(m.studentCode)), ...b.history];
  s.lessons = { ...(s.lessons ?? {}), ...b.lessons };
  s.results = { ...(s.results ?? {}), ...b.results };
  if (s.drafts) for (const id of Object.keys(b.lessons)) delete s.drafts[id];
  store()?.setItem(DEMO_KEY, JSON.stringify(s));
  // A device without an account takes the one from the backup (a new tablet of the same teacher).
  if (b.teacher && !store()?.getItem(TEACHER_KEY)) store()?.setItem(TEACHER_KEY, JSON.stringify(b.teacher));
  return b.students.length;
}

/** Deletes everything Бейім AI keeps on this device. */
export function wipeDevice() {
  for (const k of [STUDENTS_KEY, DEMO_KEY, "qadam:scan", "qadam.pin.v1", "qadam.welcome.v1", TEACHER_KEY, "qadam.backup.v1", "qadam.pilot.v1", PLAN_KEY])
    store()?.removeItem(k);
}

/** Restores the fictional demo story; the teacher's own students and lessons stay untouched. */
export function resetDemoStory() {
  const own = new Set(ownStudents().map((p) => p.code));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let s: any = null;
  try {
    s = JSON.parse(store()?.getItem(DEMO_KEY) ?? "null");
  } catch {}
  const fresh = initialDemoState();
  if (s && Array.isArray(s.history)) {
    fresh.history.push(...s.history.filter((m: Mark) => own.has(m.studentCode)));
    for (const [id, l] of Object.entries(s.lessons ?? {}))
      if (own.has((l as { code?: string }).code ?? "")) {
        fresh.lessons[id] = l;
        if (s.results?.[id]) fresh.results[id] = s.results[id];
        if (s.drafts?.[id]) fresh.drafts[id] = s.drafts[id];
      }
  }
  store()?.setItem(DEMO_KEY, JSON.stringify(fresh));
  store()?.removeItem("qadam:scan");
  store()?.removeItem("qadam.welcome.v1");
  keepPlansOf(own);
}

// ---------- 2.5: reminder to keep a backup (the data lives on this device only) ----------
export const BACKUP_KEY = "qadam.backup.v1";
/** Saved lessons of the teacher's own students. */
function ownSavedLessons(): number {
  const own = new Set(ownStudents().map((p) => p.code));
  try {
    const s = JSON.parse(store()?.getItem(DEMO_KEY) ?? "null");
    if (!s) return 0;
    return Object.keys(s.results ?? {}).filter((id) => own.has(s.lessons?.[id]?.code)).length;
  } catch {
    return 0;
  }
}
/** Saves the backup file and remembers when, so the reminder waits for five new lessons. */
export function downloadBackup() {
  const blob = new Blob([JSON.stringify(exportBackup(), null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `qadam-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  store()?.setItem(BACKUP_KEY, JSON.stringify({ at: new Date().toISOString(), lessons: ownSavedLessons() }));
}
/** Five or more own lessons saved since the last backup file (or since the start). */
export function backupDue(): { lessons: number; since: string | null } | null {
  let last: { at: string; lessons: number } | null = null;
  try {
    last = JSON.parse(store()?.getItem(BACKUP_KEY) ?? "null");
  } catch {}
  const n = ownSavedLessons() - (last?.lessons ?? 0);
  return n >= 5 ? { lessons: n, since: last?.at ?? null } : null;
}
