// 2.5: the teacher's own account on this device. Registration makes the app "mine": a role, an
// optional name and school, the class. Nothing about the teacher or the children leaves the
// device; the account travels between devices only inside the backup file the teacher keeps.
import { acceptable } from "./lesson/material";

import { TEACHER_KEY } from "./students";
export { TEACHER_KEY };
export const roles = {
  TEACHER: ["Педагог", "Педагог"],
  TUTOR: ["Тьютор", "Тьютор"],
  DEFECTOLOGIST: ["Дефектолог", "Дефектолог"],
  SPEECH: ["Логопед", "Логопед"],
  PSYCHOLOGIST: ["Психолог", "Психолог"],
} as const;
export type Role = keyof typeof roles;

export interface Teacher {
  role: Role;
  /** How the app greets the teacher, e.g. "Айгүл Серікқызы" — optional. */
  name: string;
  school: string;
  /** The class or group, e.g. "2 «Б» инклюзив", "Түзету тобы". */
  group: string;
  since: string;
}

export function teacher(): Teacher | null {
  try {
    const raw = localStorage.getItem(TEACHER_KEY);
    if (!raw) return null;
    const t = JSON.parse(raw) as Teacher;
    return t && t.role in roles ? t : null;
  } catch {
    return null;
  }
}

/** What is wrong with the form, or null. The fields are about the adult, never the child. */
export function teacherProblem(t: Pick<Teacher, "name" | "school" | "group">): "long" | "unsafe" | null {
  if (t.name.length > 40 || t.school.length > 60 || t.group.length > 30) return "long";
  if (![t.name, t.school, t.group].every((v) => acceptable(v))) return "unsafe";
  return null;
}

export function saveTeacher(t: Omit<Teacher, "since"> & { since?: string }): Teacher {
  const clean: Teacher = {
    role: t.role,
    name: t.name.trim().replace(/\s+/g, " "),
    school: t.school.trim().replace(/\s+/g, " "),
    group: t.group.trim().replace(/\s+/g, " "),
    since: t.since ?? new Date().toISOString(),
  };
  if (!(clean.role in roles)) throw Error("role");
  const problem = teacherProblem(clean);
  if (problem) throw Error(problem);
  localStorage.setItem(TEACHER_KEY, JSON.stringify(clean));
  return clean;
}

export function removeTeacher() {
  localStorage.removeItem(TEACHER_KEY);
}

/** "Айгүл" / "Дефектолог" — how the header names the teacher. */
export function teacherLabel(t: Teacher, lang: "kk" | "ru") {
  return t.name.split(" ")[0] || roles[t.role][lang === "kk" ? 0 : 1];
}
