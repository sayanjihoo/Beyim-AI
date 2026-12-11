// 2.6: the next lesson is planned the moment a lesson is saved. The plan keeps the date, the
// skill and the topic; the parameters and the tasks are worked out when the plan is shown or
// started, so a change the teacher declined («Өзгертпеу») is always taken into account.
import type { Skill } from "./adaptation/types";

export const PLAN_KEY = "qadam.plan.v1";

export interface Plan {
  code: string;
  skill: Skill;
  topic: string;
  /** The teacher's calendar day, YYYY-MM-DD. */
  date: string;
  /** The saved lesson this plan follows. */
  after: string;
  createdAt: string;
}

const store = () => (typeof localStorage === "undefined" ? null : localStorage);

function read(): Record<string, Plan> {
  try {
    const v = JSON.parse(store()?.getItem(PLAN_KEY) ?? "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}
function write(all: Record<string, Plan>) {
  store()?.setItem(PLAN_KEY, JSON.stringify(all));
}

/** All plans, earliest day first. */
export function plans(): Plan[] {
  return Object.values(read()).sort((a, b) => a.date.localeCompare(b.date) || a.code.localeCompare(b.code));
}
export const planOf = (code: string): Plan | null => read()[code] ?? null;

export function savePlan(p: Omit<Plan, "createdAt"> & { createdAt?: string }) {
  const all = read();
  all[p.code] = { ...p, createdAt: p.createdAt ?? new Date().toISOString() };
  write(all);
}
export function setPlanDate(code: string, date: string) {
  const all = read();
  if (!all[code] || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  all[code] = { ...all[code], date };
  write(all);
}
export function removePlan(code: string) {
  const all = read();
  delete all[code];
  write(all);
}
/** Drops the plans of students that are no longer on this device. */
export function keepPlansOf(codes: Iterable<string>) {
  const keep = new Set(codes);
  const all = read();
  for (const c of Object.keys(all)) if (!keep.has(c)) delete all[c];
  write(all);
}

const iso = (d: Date) =>
  d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
export const today = (now = new Date()) => iso(now);
/** The next school day after `now` (Saturday and Sunday are skipped), in the teacher's time zone. */
export function nextSchoolDay(now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  do d.setDate(d.getDate() + 1);
  while (d.getDay() === 0 || d.getDay() === 6);
  return iso(d);
}
/** «12.12» plus the weekday, for the journal. */
export function dayLabel(date: string, lang: "kk" | "ru", now = new Date()): string {
  const [y, m, d] = date.split("-").map(Number);
  const when = new Date(y, m - 1, d);
  const kk = ["жексенбі", "дүйсенбі", "сейсенбі", "сәрсенбі", "бейсенбі", "жұма", "сенбі"];
  const ru = ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"];
  const base = String(d).padStart(2, "0") + "." + String(m).padStart(2, "0");
  const t = today(now);
  const tomorrow = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const rel =
    date === t ? (lang === "kk" ? "бүгін" : "сегодня") : date === tomorrow ? (lang === "kk" ? "ертең" : "завтра") : (lang === "kk" ? kk : ru)[when.getDay()];
  return base + " · " + rel;
}
