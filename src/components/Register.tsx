"use client";
// 2.5: registration of the teacher on this device — three short steps, then the first student.
import { useState } from "react";
import { UserRoundCheck, LockKeyhole, PartyPopper, ShieldCheck } from "lucide-react";
import { Button } from "./ui/button";
import type { Lang } from "../lib/lesson/material";
import { roles, saveTeacher, teacherProblem, type Role, type Teacher } from "../lib/teacher";
import { setPin, validPin, hasPin } from "../lib/pin";

export function Register({
  lang,
  initial,
  onDone,
  onCancel,
}: {
  lang: Lang;
  /** Editing an existing account from Settings: one step, no PIN step. */
  initial?: Teacher | null;
  onDone: (next: "student" | "lesson" | "settings", t: Teacher) => void;
  onCancel: () => void;
}) {
  const t = (kk: string, ru: string) => (lang === "kk" ? kk : ru);
  const editing = !!initial;
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [role, setRole] = useState<Role>(initial?.role ?? "TEACHER"),
    [name, setName] = useState(initial?.name ?? ""),
    [school, setSchool] = useState(initial?.school ?? ""),
    [group, setGroup] = useState(initial?.group ?? ""),
    [pinA, setPinA] = useState(""),
    [pinB, setPinB] = useState(""),
    [problem, setProblem] = useState(""),
    [saved, setSaved] = useState<Teacher | null>(null);
  const total = editing ? 1 : 3;

  function profile(e: React.FormEvent) {
    e.preventDefault();
    const p = teacherProblem({ name, school, group });
    if (p === "long") return setProblem(t("Тым ұзын: атыңыз 40, мектеп 60, сынып 30 таңбаға дейін.", "Слишком длинно: имя до 40, школа до 60, класс до 30 знаков."));
    if (p === "unsafe")
      return setProblem(t("Телефон, сілтеме, диагноз жазбаңыз.", "Не пишите телефон, ссылку или диагноз."));
    const s = saveTeacher({ role, name, school, group, since: initial?.since });
    setSaved(s);
    setProblem("");
    if (editing) return onDone("settings", s);
    setStep(hasPin() ? 3 : 2);
  }

  async function pin(e: React.FormEvent) {
    e.preventDefault();
    if (!validPin(pinA)) return setProblem(t("PIN: 4–6 сан.", "PIN: 4–6 цифр."));
    if (pinA !== pinB) return setProblem(t("PIN-кодтар сәйкес емес.", "PIN-коды не совпадают."));
    await setPin(pinA);
    setProblem("");
    setStep(3);
  }

  return (
    <section className="panel register" aria-labelledby="register-title">
      <p className="small registerstep">
        {editing ? t("Педагог профилі", "Профиль педагога") : t("Тіркелу", "Регистрация") + " · " + step + " / " + total}
      </p>
      {step === 1 && (
        <form onSubmit={profile}>
          <h1 id="register-title">
            <UserRoundCheck aria-hidden="true" /> {editing ? t("Профильді өзгерту", "Изменить профиль") : t("Сіз кімсіз?", "Кто вы?")}
          </h1>
          <fieldset className="choice">
            <legend>{t("Рөліңіз", "Ваша роль")}</legend>
            <div className="chips">
              {(Object.keys(roles) as Role[]).map((r) => (
                <button type="button" key={r} aria-pressed={role === r} onClick={() => setRole(r)}>
                  {roles[r][lang === "kk" ? 0 : 1]}
                </button>
              ))}
            </div>
          </fieldset>
          <label htmlFor="teacher-name">{t("Атыңыз (міндетті емес)", "Ваше имя (необязательно)")}</label>
          <input id="teacher-name" value={name} maxLength={40} autoComplete="name" placeholder={t("Мысалы: Айгүл Серікқызы", "Например: Айгуль Сериковна")} onChange={(e) => setName(e.target.value)} />
          <label htmlFor="teacher-school">{t("Мектеп немесе орталық (міндетті емес)", "Школа или центр (необязательно)")}</label>
          <input id="teacher-school" value={school} maxLength={60} autoComplete="organization" placeholder={t("Мысалы: № 12 мектеп, Шымкент", "Например: школа № 12, Шымкент")} onChange={(e) => setSchool(e.target.value)} />
          <label htmlFor="teacher-group">{t("Сынып немесе топ (міндетті емес)", "Класс или группа (необязательно)")}</label>
          <input id="teacher-group" value={group} maxLength={30} placeholder={t("Мысалы: 2 «Б» инклюзив", "Например: 2 «Б» инклюзив")} onChange={(e) => setGroup(e.target.value)} />
          <p className="small privacy">
            <ShieldCheck aria-hidden="true" />
            {t(
              "Тіркелу осы құрылғыда ғана сақталады: сервер жоқ, пошта мен телефон керек емес. Басқа құрылғыға көшіру — Баптаулар → көшірме файлы.",
              "Регистрация хранится только на этом устройстве: без сервера, почты и телефона. Перенос на другое устройство — Настройки → файл копии.",
            )}
          </p>
          {problem && <p role="alert">{problem}</p>}
          <div className="toolbar">
            <Button variant="primary" type="submit">
              {editing ? t("Сақтау", "Сохранить") : t("Әрі қарай", "Далее")}
            </Button>
            <Button type="button" onClick={onCancel}>
              {t("Болдырмау", "Отмена")}
            </Button>
          </div>
        </form>
      )}
      {step === 2 && (
        <form onSubmit={pin}>
          <h1 id="register-title">
            <LockKeyhole aria-hidden="true" /> {t("Кабинетті PIN-мен жабу", "Закройте кабинет PIN-кодом")}
          </h1>
          <p>
            {t(
              "Планшетпен бала да ойнайды. PIN педагог бөлімдерін қорғайды: оқушылар тізімі мен журнал тек сізге ашылады.",
              "Планшет берут и дети. PIN защищает разделы педагога: список учеников и журнал открываются только вам.",
            )}
          </p>
          <label htmlFor="reg-pin-a">{t("PIN (4–6 сан)", "PIN (4–6 цифр)")}</label>
          <input id="reg-pin-a" inputMode="numeric" type="password" autoComplete="new-password" value={pinA} onChange={(e) => setPinA(e.target.value)} />
          <label htmlFor="reg-pin-b">{t("PIN-ді қайталаңыз", "Повторите PIN")}</label>
          <input id="reg-pin-b" inputMode="numeric" type="password" autoComplete="new-password" value={pinB} onChange={(e) => setPinB(e.target.value)} />
          {problem && <p role="alert">{problem}</p>}
          <div className="toolbar">
            <Button variant="primary" type="submit">
              {t("PIN орнату", "Установить PIN")}
            </Button>
            <Button
              type="button"
              onClick={() => {
                setProblem("");
                setStep(3);
              }}
            >
              {t("Кейінірек", "Позже")}
            </Button>
          </div>
        </form>
      )}
      {step === 3 && saved && (
        <div>
          <h1 id="register-title">
            <PartyPopper aria-hidden="true" /> {t("Кабинет дайын", "Кабинет готов")}
            {saved.name ? ", " + saved.name : ""}
          </h1>
          <p>
            {t(
              "Енді бірінші оқушыны қосыңыз: аты-жөнсіз, тек код (мысалы, D-01) және оқуға қажет ерекшеліктер.",
              "Теперь добавьте первого ученика: без имени, только код (например, D-01) и особенности, нужные для занятий.",
            )}
          </p>
          <div className="toolbar">
            <Button variant="primary" onClick={() => onDone("student", saved)}>
              {t("Бірінші оқушыны қосу", "Добавить первого ученика")}
            </Button>
            <Button onClick={() => onDone("lesson", saved)}>{t("Алдымен демо-оқушымен байқау", "Сначала попробовать на демо-ученике")}</Button>
          </div>
        </div>
      )}
    </section>
  );
}
