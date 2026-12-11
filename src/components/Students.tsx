"use client";
import { useState } from "react";
import { Plus, PencilLine, Trash2, Play, ShieldCheck, Sparkles, NotebookText, MessageCircle, UserRoundPlus, Download, Printer, MessageSquareHeart } from "lucide-react";
import { Journal, day } from "./Journal";
import { recordHome, classSummary, journal, recentLessons, plannedLessons, type RecentLesson } from "../lib/client";
import { setPlanDate, removePlan, dayLabel, today } from "../lib/plan";
import type { Skill } from "../lib/adaptation/types";
import { backupDue, downloadBackup } from "../lib/students";
import { roles, type Teacher } from "../lib/teacher";
import { Button } from "./ui/button";
import type { Profile } from "../lib/adaptation/types";
import type { Lang } from "../lib/lesson/material";
import { skillNames, marksNames, formatNames } from "../lib/lesson/material";
import type { StudentStats } from "../lib/client";
import {
  saveStudent,
  removeStudent,
  blankStudent,
  isDemo,
} from "../lib/students";

/** Russian plural: 1 занятие, 2–4 занятия, 5–20 занятий, 21 занятие… */
// On a Kazakh/Russian keyboard "А-07" is typed with a Cyrillic А that looks like the Latin one:
// look-alike letters become Latin, so the code is accepted as the teacher sees it.
const lookAlike: Record<string, string> = { А: "A", В: "B", Е: "E", К: "K", М: "M", Н: "H", О: "O", Р: "P", С: "C", Т: "T", Х: "X", У: "Y" };
export const latinCode = (v: string) =>
  v
    .toUpperCase()
    .replace(/[АВЕКМНОРСТХУ]/g, (c) => lookAlike[c])
    .replace(/[‐-―−]/g, "-");

export function ruLessons(n: number) {
  const d = n % 10,
    h = n % 100;
  return d === 1 && h !== 11 ? "занятие" : d >= 2 && d <= 4 && (h < 12 || h > 14) ? "занятия" : "занятий";
}
const T = (lang: Lang) => (kk: string, ru: string) => (lang === "kk" ? kk : ru);

const reading = {
  NONE: ["Оқуды енді бастады", "Начинает читать"],
  SYLLABLES: ["Буындап оқиды", "Читает по слогам"],
  WORDS: ["Сөздерді оқиды", "Читает слова"],
  TEXT: ["Мәтінді оқиды", "Читает текст"],
} as const;
const answers = {
  POINT: ["Көрсету", "Показать"],
  CHOOSE: ["Таңдау", "Выбор"],
  SAY: ["Айту", "Сказать"],
  WRITE: ["Жазу", "Написать"],
} as const;
const themes = {
  ANIMALS: ["🐾 Жануарлар", "🐾 Животные"],
  NATURE: ["🌿 Табиғат", "🌿 Природа"],
  SPACE: ["🚀 Ғарыш", "🚀 Космос"],
} as const;
const themeEmoji = { ANIMALS: "🐾", NATURE: "🌿", SPACE: "🚀" } as const;
const minutes = [3, 5, 8, 10, 15, 20] as const;

function Choice<K extends string>({
  legend,
  value,
  options,
  onChange,
  lang,
}: {
  legend: string;
  value: K;
  options: Record<K, readonly [string, string]>;
  onChange: (v: K) => void;
  lang: Lang;
}) {
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      <div className="chips">
        {(Object.keys(options) as K[]).map((k) => (
          <button
            type="button"
            key={k}
            aria-pressed={value === k}
            onClick={() => onChange(k)}
          >
            {options[k][lang === "kk" ? 0 : 1]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function YesNo({
  legend,
  value,
  onChange,
  lang,
}: {
  legend: string;
  value: boolean;
  onChange: (v: boolean) => void;
  lang: Lang;
}) {
  const t = T(lang);
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      <div className="chips">
        <button type="button" aria-pressed={value} onClick={() => onChange(true)}>
          {t("Иә", "Да")}
        </button>
        <button type="button" aria-pressed={!value} onClick={() => onChange(false)}>
          {t("Жоқ", "Нет")}
        </button>
      </div>
    </fieldset>
  );
}

export function StudentForm({
  lang,
  initial,
  onSaved,
  onCancel,
}: {
  lang: Lang;
  initial: Profile | null;
  onSaved: (p: Profile) => void;
  onCancel: () => void;
}) {
  const t = T(lang);
  const [p, setP] = useState<Profile>(initial ?? blankStudent(lang));
  const [error, setError] = useState("");
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => {
    setError("");
    setP({ ...p, [k]: v });
  };
  return (
    <form
      className="panel studentform"
      aria-labelledby="studentform-title"
      onSubmit={(e) => {
        e.preventDefault();
        const code = p.code.trim().toUpperCase();
        if (!/^[A-Z]-\d{2,4}$/.test(code))
          return setError(t("Код үлгісі: латын әрпі, сызықша, 2–4 сан. Мысалы: D-01.", "Формат кода: латинская буква, дефис, 2–4 цифры. Например: D-01."));
        try {
          onSaved(saveStudent({ ...p, code }, initial?.code));
        } catch (err) {
          const m = (err as Error).message;
          setError(
            m === "taken"
              ? t("Бұл код бос емес.", "Этот код уже занят.")
              : m === "demo"
                ? t("Демо-оқушының кодын қолдануға болмайды.", "Код демо-ученика использовать нельзя.")
                : t("Профильді тексеріңіз.", "Проверьте профиль."),
          );
        }
      }}
    >
      <h2 id="studentform-title">
        {initial ? t("Оқушы профилін өзгерту", "Изменить профиль ученика") : t("Жаңа оқушы", "Новый ученик")}
      </h2>
      <p className="privacy">
        <ShieldCheck aria-hidden="true" />
        {t(
          "Аты-жөнін, диагнозын, суретін енгізбеңіз: тек код пен оқуға қажет ерекшеліктер. Деректер осы құрылғыда ғана сақталады.",
          "Не вводите имя, диагноз и фото: только код и особенности, нужные для занятий. Данные хранятся только на этом устройстве.",
        )}
      </p>
      <label htmlFor="student-code">{t("Оқушы коды", "Код ученика")}</label>
      <input
        id="student-code"
        value={p.code}
        maxLength={7}
        autoComplete="off"
        onChange={(e) => set("code", latinCode(e.target.value))}
      />
      <Choice lang={lang} legend={t("Оқу деңгейі", "Чтение")} value={p.reading} options={reading} onChange={(v) => set("reading", v)} />
      <fieldset className="choice">
        <legend>{t("Зейін ұзақтығы, минут", "Внимание, минут")}</legend>
        <div className="chips">
          {minutes.map((m) => (
            <button type="button" key={m} aria-pressed={p.attentionMinutes === m} onClick={() => set("attentionMinutes", m)}>
              {m}
            </button>
          ))}
        </div>
      </fieldset>
      <Choice lang={lang} legend={t("Жауап беру тәсілі", "Способ ответа")} value={p.answerFormat} options={answers} onChange={(v) => set("answerFormat", v)} />
      <YesNo lang={lang} legend={t("Көрнекі тірек (суреттер) керек пе?", "Нужна визуальная опора (картинки)?")} value={p.visualSupport} onChange={(v) => set("visualSupport", v)} />
      <YesNo lang={lang} legend={t("Дыбыс бәсең болсын ба?", "Тихий звук?")} value={p.quietSound} onChange={(v) => set("quietSound", v)} />
      <YesNo lang={lang} legend={t("Тыныш түстер керек пе?", "Спокойные цвета?")} value={p.calmColors} onChange={(v) => set("calmColors", v)} />
      <Choice lang={lang} legend={t("Қызығушылығы", "Интерес")} value={p.interestTheme} options={themes} onChange={(v) => set("interestTheme", v)} />
      <Choice
        lang={lang}
        legend={t("Сабақ тілі", "Язык занятий")}
        value={p.language}
        options={{ kk: ["Қазақша", "Казахский"], ru: ["Орысша", "Русский"] }}
        onChange={(v) => set("language", v)}
      />
      {error && (
        <p role="alert" className="formerror">
          {error}
        </p>
      )}
      <div className="toolbar">
        <Button variant="primary" type="submit">
          {t("Сақтау", "Сохранить")}
        </Button>
        <Button type="button" onClick={onCancel}>
          {t("Болдырмау", "Отмена")}
        </Button>
      </div>
    </form>
  );
}

/** Share of tasks done independently: one lesson is a number, two or more are bars with the change. */
function Trend({ values, lang }: { values: number[]; lang: Lang }) {
  const t = T(lang);
  if (!values.length) return <p className="small">{t("Сабақ әлі жоқ", "Занятий пока нет")}</p>;
  const last = values.slice(-6);
  const now = last.at(-1)!;
  if (last.length < 2)
    return (
      <p className="trendtext">
        {t("Өздігінен орындады", "Самостоятельно")}: <b>{now}%</b>
        <span className="small"> · {t("өсу 2-сабақтан кейін көрінеді", "рост виден со 2-го занятия")}</span>
      </p>
    );
  const delta = now - last[0];
  return (
    <div className="trendwrap">
      <p className="small">{t("Өздігінен орындағаны, соңғы сабақтар", "Самостоятельно, последние занятия")}</p>
      <div className="trend" role="img" aria-label={t("Өздігінен орындалғаны, %: ", "Самостоятельно, %: ") + last.join(", ")}>
        {last.map((v, i) => (
          <span key={i} style={{ height: Math.max(6, v * 0.44) + "px" }} title={v + "%"} />
        ))}
        <b>{now}%</b>
        {delta !== 0 && <em className={delta > 0 ? "up" : "down"}>{(delta > 0 ? "▲ +" : "▼ ") + delta}</em>}
      </div>
    </div>
  );
}

const aloneOf = (e: { marks: string[] }) => e.marks.filter((m) => m === "ALONE").length + " / " + e.marks.length;

function homeText(e: RecentLesson, lang: Lang) {
  const t = T(lang);
  if (!e.home) return t("Үйден жауап күтілуде", "Ждём ответ из дома");
  return e.home.outcome === "DONE" ? t("Үйде: ✅ шықты", "Дома: ✅ получилось") : t("Үйде: ⚠️ қиын болды", "Дома: ⚠️ было трудно");
}

const hintShort = {
  0: ["тек сұраса", "только по просьбе"],
  1: ["ұсынылады", "предлагается"],
  2: ["бірден көрсетіледі", "показана сразу"],
} as const;

/**
 * 2.6 «Сынып журналы»: one place to follow the class. Planned lessons come first — each one is
 * ready (new parameters, tasks built) and opens with one button; below are the past lessons.
 */
function ClassJournal({
  lang,
  students,
  onJournal,
  onOpen,
  onStartPlan,
}: {
  lang: Lang;
  students: Profile[];
  onJournal: (p: Profile) => void;
  onOpen: (p: Profile) => void;
  onStartPlan?: (p: { code: string; skill: Skill; topic: string }) => void;
}) {
  const t = T(lang);
  const [, refresh] = useState(0);
  const planned = plannedLessons();
  const items = recentLessons(8);
  const now = today();
  return (
    <section className="recent panel" aria-labelledby="journal-class-title">
      <h2 id="journal-class-title">{t("Сынып журналы", "Журнал класса")}</h2>
      <h3>{t("Жоспарланған сабақтар", "Запланированные занятия")}</h3>
      {!planned.length ? (
        <p className="small">
          {t(
            "Сабақ сақталғанда келесісі осында өзі жоспарланады — жаңа параметрлермен, дайын тапсырмалармен.",
            "Когда занятие сохранено, следующее планируется здесь само — с новыми параметрами и готовыми заданиями.",
          )}
        </p>
      ) : (
        <ol className="plans">
          {planned.map(({ plan, params, tasks, first, why }) => {
            const p = students.find((x) => x.code === plan.code);
            const late = plan.date < now;
            return (
              <li key={plan.code} className={plan.date === now ? "today" : late ? "late" : ""}>
                <div className="recent-main">
                  <p className="recent-head">
                    <b>{dayLabel(plan.date, lang)}</b>
                    {late ? " · " + t("кешікті", "просрочено") : ""} · {t("Оқушы", "Ученик")} {plan.code} ·{" "}
                    {skillNames[plan.skill][lang]}
                  </p>
                  <p className="small">
                    {t("Тақырып", "Тема")}: {plan.topic}
                  </p>
                  <p className="recent-facts">
                    <span>
                      {tasks} {t("тапсырма", "заданий")}
                    </span>
                    <span>
                      {params.stepsPerTask} {t("қадам", "шаг.")}
                    </span>
                    <span>
                      {t("Көмек", "Подсказка")}: {hintShort[params.hintLevel][lang === "kk" ? 0 : 1]}
                    </span>
                    <span>
                      {t("Жауап", "Ответ")}: {formatNames[params.answerFormat][lang].toLowerCase()}
                    </span>
                  </p>
                  {first && (
                    <p className="small plan-first">
                      {t("1-тапсырма", "Задание 1")}: {first.steps[0][lang]} {first.visual[lang]}
                    </p>
                  )}
                  {why.length > 0 && (
                    <p className="small plan-why">
                      {t("Неге өзгерді", "Почему изменилось")}: {why.map((d) => d.explanation[lang]).join(" ")}
                    </p>
                  )}
                </div>
                <div className="plan-actions">
                  <label className="small">
                    {t("Күні", "День")}
                    <input
                      type="date"
                      value={plan.date}
                      aria-label={t("Сабақ күні", "День занятия") + " " + plan.code}
                      onChange={(e) => {
                        setPlanDate(plan.code, e.target.value);
                        refresh((v) => v + 1);
                      }}
                    />
                  </label>
                  <div className="toolbar">
                    {onStartPlan && (
                      <Button
                        variant="primary"
                        onClick={() => onStartPlan({ code: plan.code, skill: plan.skill, topic: plan.topic })}
                        aria-label={t("Сабақты бастау", "Начать занятие") + " " + plan.code}
                      >
                        <Play />
                        {t("Сабақты бастау", "Начать занятие")}
                      </Button>
                    )}
                    {p && (
                      <Button onClick={() => onOpen(p)} aria-label={t("Тақырыпты өзгерту", "Изменить тему") + " " + plan.code}>
                        <PencilLine />
                        {t("Тақырыпты өзгерту", "Изменить тему")}
                      </Button>
                    )}
                    <Button
                      onClick={() => {
                        removePlan(plan.code);
                        refresh((v) => v + 1);
                      }}
                      aria-label={t("Жоспардан алу", "Убрать из плана") + " " + plan.code}
                    >
                      <Trash2 />
                      {t("Жоспардан алу", "Убрать")}
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <h3>{t("Өткен сабақтар", "Прошедшие занятия")}</h3>
      {!items.length ? (
        <p className="small">
          {t(
            "Әзірге сақталған сабақ жоқ. Оқушы карточкасында «Сабақ дайындау» басыңыз — сабақ осында көрінеді.",
            "Сохранённых занятий пока нет. Нажмите «Готовить занятие» у ученика — занятие появится здесь.",
          )}
        </p>
      ) : (
        <ol>
          {items.map((e) => {
            const p = students.find((x) => x.code === e.code);
            const next = e.decisions.filter((d) => !d.vetoed && !d.learned);
            return (
              <li key={e.id!}>
                <div className="recent-main">
                  <p className="recent-head">
                    <b>{day(e.createdAt!)}</b> · {t("Оқушы", "Ученик")} {e.code} · {skillNames[e.skill][lang]}
                  </p>
                  {e.topic && <p className="small">{t("Тақырып", "Тема")}: {e.topic}</p>}
                  <p className="recent-facts">
                    <span>
                      {marksNames.ALONE[lang]}: <b>{aloneOf(e)}</b>
                    </span>
                    <span>{homeText(e, lang)}</span>
                    <span>
                      {next.length
                        ? t("Келесі сабаққа: ", "К следующему: ") + next.length + t(" өзгеріс", " изм.")
                        : t("Келесі сабақ: өзгеріссіз", "Следующее: без изменений")}
                    </span>
                  </p>
                </div>
                {p && (
                  <div className="toolbar">
                    <Button onClick={() => onJournal(p)} aria-label={t("Журнал", "Журнал") + " " + e.code + ", " + day(e.createdAt!)}>
                      <NotebookText />
                      {t("Журнал", "Журнал")}
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export function Students({
  lang,
  students,
  stats,
  onOpen,
  onChanged,
  startNew = false,
  teacher = null,
  onRegister,
  onStartPlan,
}: {
  lang: Lang;
  students: Profile[];
  stats: Record<string, StudentStats>;
  onOpen: (p: Profile) => void;
  onChanged: () => void;
  startNew?: boolean;
  teacher?: Teacher | null;
  onRegister?: () => void;
  onStartPlan?: (p: { code: string; skill: Skill; topic: string }) => void;
}) {
  const t = T(lang);
  const [editing, setEditing] = useState<Profile | "new" | null>(startNew ? "new" : null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [journalOf, setJournalOf] = useState<Profile | null>(null);
  const [report, setReport] = useState(false);
  const own = students.filter((s) => !isDemo(s.code));
  if (journalOf)
    return <Journal student={journalOf} lang={lang} onBack={() => setJournalOf(null)} />;
  if (report) return <WeekReport lang={lang} students={own} teacher={teacher} onBack={() => setReport(false)} />;
  const demo = students.filter((s) => isDemo(s.code));
  if (editing)
    return (
      <StudentForm
        lang={lang}
        initial={editing === "new" ? null : editing}
        onCancel={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          onChanged();
        }}
      />
    );
  const card = (s: Profile) => {
    const st = stats[s.code];
    const demoCard = isDemo(s.code);
    return (
      <li key={s.code} className="studentcard">
        <div className="studenthead">
          <span className="avatar" aria-hidden="true">
            {themeEmoji[s.interestTheme]}
          </span>
          <div>
            <h3>
              {t("Оқушы", "Ученик")} {s.code}
            </h3>
            <p className="small">
              {demoCard ? t("Демо · ойдан алынған", "Демо · вымышленный") + " · " : ""}
              {st ? st.lessons + " " + t("сабақ", ruLessons(st.lessons)) : t("Жаңа", "Новый")}
              {st?.lastSkill ? " · " + skillNames[st.lastSkill][lang] : ""}
            </p>
          </div>
        </div>
        <ul className="traits">
          <li>{reading[s.reading][lang === "kk" ? 0 : 1]}</li>
          <li>
            {s.attentionMinutes} {t("мин зейін", "мин внимания")}
          </li>
          <li>{answers[s.answerFormat][lang === "kk" ? 0 : 1]}</li>
          {s.visualSupport && <li>{t("Суреттер", "Картинки")}</li>}
        </ul>
        {(() => {
          const lastLesson = journal(s.code).find((e) => e.createdAt && e.marks.length);
          return lastLesson ? (
            <p className="lastlesson small">
              {t("Соңғы сабақ", "Последнее занятие")}: <b>{day(lastLesson.createdAt!)}</b>
              {lastLesson.topic ? " · " + lastLesson.topic : " · " + skillNames[lastLesson.skill][lang]}
              {" · " + marksNames.ALONE[lang] + " " + aloneOf(lastLesson)}
            </p>
          ) : null;
        })()}
        <Trend values={st?.trend ?? []} lang={lang} />
        {confirm === s.code ? (
          <div className="confirm" role="group" aria-label={t("Өшіруді растау", "Подтверждение удаления")}>
            <p>
              {t(
                "Оқушы мен оның барлық сабақтары осы құрылғыдан өшіріледі. Қайтару мүмкін емес.",
                "Ученик и все его занятия будут удалены с этого устройства. Вернуть нельзя.",
              )}
            </p>
            <div className="toolbar">
              <Button
                variant="primary"
                onClick={() => {
                  removeStudent(s.code);
                  setConfirm(null);
                  onChanged();
                }}
              >
                {t("Иә, өшіру", "Да, удалить")}
              </Button>
              <Button onClick={() => setConfirm(null)}>{t("Жоқ", "Нет")}</Button>
            </div>
          </div>
        ) : (
          <div className="toolbar">
            <Button variant="primary" onClick={() => onOpen(s)}>
              <Play />
              {t("Сабақ дайындау", "Готовить занятие")}
            </Button>
            <Button onClick={() => setJournalOf(s)} aria-label={t("Журнал", "Журнал") + " " + s.code}>
              <NotebookText />
              {t("Журнал", "Журнал")}
            </Button>
            {!demoCard && (
              <>
                <Button onClick={() => setEditing(s)} aria-label={t("Өзгерту", "Изменить") + " " + s.code}>
                  <PencilLine />
                  {t("Өзгерту", "Изменить")}
                </Button>
                <Button onClick={() => setConfirm(s.code)} aria-label={t("Өшіру", "Удалить") + " " + s.code}>
                  <Trash2 />
                  {t("Өшіру", "Удалить")}
                </Button>
              </>
            )}
          </div>
        )}
      </li>
    );
  };
  return (
    <section aria-labelledby="students-title">
      <div className="heading">
        <h1 id="students-title" tabIndex={-1}>
          {teacher ? t("Менің сыныбым", "Мой класс") : t("Оқушылар", "Ученики")}
        </h1>
        <p>
          {teacher
            ? [roles[teacher.role][lang === "kk" ? 0 : 1], teacher.name, teacher.school, teacher.group].filter(Boolean).join(" · ")
            : t(
                "Әр оқушының профилі сабақты бейімдейді, ал белгілеріңіз келесі сабақты өзгертеді.",
                "Профиль каждого ученика адаптирует занятие, а ваши отметки меняют следующее.",
              )}
        </p>
      </div>
      {!teacher && onRegister && (
        <div className="panel invite">
          <p>
            <b>{t("Өз кабинетіңізді ашыңыз", "Откройте свой кабинет")}</b>
            {" — "}
            {t("рөліңіз, сыныбыңыз және PIN. Бір минут, тек осы құрылғыда.", "роль, класс и PIN. Одна минута, только на этом устройстве.")}
          </p>
          <Button variant="primary" onClick={onRegister}>
            <UserRoundPlus />
            {t("Тіркелу", "Регистрация")}
          </Button>
        </div>
      )}
      <BackupReminder lang={lang} />
      {own.length > 0 && <ClassBoard lang={lang} students={students} onOpen={onOpen} onReport={() => setReport(true)} />}
      {(own.length > 0 || plannedLessons().length > 0 || recentLessons(1).length > 0) && (
        <ClassJournal lang={lang} students={students} onJournal={setJournalOf} onOpen={onOpen} onStartPlan={onStartPlan} />
      )}
      <HomeReply lang={lang} onSaved={onChanged} />
      <ul className="studentgrid">
        <li className="studentcard addcard">
          <button type="button" className="addstudent" onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" />
            {t("Жаңа оқушы қосу", "Добавить ученика")}
          </button>
        </li>
        {own.map(card)}
      </ul>
      {!own.length && (
        <p className="emptyhint">
          <Sparkles aria-hidden="true" />
          {t(
            "Әзірге өз оқушыларыңыз жоқ. Біріншісін қосыңыз немесе төмендегі демо-оқушылармен байқап көріңіз.",
            "Своих учеников пока нет. Добавьте первого или попробуйте на демо-учениках ниже.",
          )}
        </p>
      )}
      {teacher && own.length ? (
        // A registered teacher sees the own class; the fictional profiles are folded away.
        <details className="demofold">
          <summary>{t("Демо-оқушыларды көрсету", "Показать демо-учеников")}</summary>
          <ul className="studentgrid">{demo.map(card)}</ul>
        </details>
      ) : (
        <>
          <h2 className="demotitle">{t("Демо-оқушылар", "Демо-ученики")}</h2>
          <ul className="studentgrid">{demo.map(card)}</ul>
        </>
      )}
      <Feedback lang={lang} />
    </section>
  );
}

/** 2.5: the class at a glance — what happened this week and who needs a lesson next. */
function ClassBoard({
  lang,
  students,
  onOpen,
  onReport,
}: {
  lang: Lang;
  students: Profile[];
  onOpen: (p: Profile) => void;
  onReport: () => void;
}) {
  const t = T(lang);
  const c = classSummary();
  const due = c.due.map((code) => students.find((s) => s.code === code)).filter((s): s is Profile => !!s);
  const tiles: [number, string, string][] = [
    [c.codes.length, t("оқушы", "учеников"), ""],
    [c.lessonsWeek, t("сабақ осы аптада", "занятий за неделю"), ""],
    [c.homeWeek, t("үйден жауап", "ответов из дома"), c.waitingHome ? t("күтуде: ", "ждём: ") + c.waitingHome : ""],
    [
      c.growing.length,
      t("оқушы өсіп келеді", "учеников растут"),
      c.growing.length
        ? c.growing.slice(0, 3).join(", ")
        : t("2-сабақтан кейін есептеледі", "считается со 2-го занятия"),
    ],
  ];
  return (
    <section className="classboard" aria-label={t("Сынып бір қарағанда", "Класс одним взглядом")}>
      <ul className="tiles">
        {tiles.map(([n, label, sub]) => (
          <li key={label}>
            <b>{n}</b>
            <span>{label}</span>
            {sub && <small>{sub}</small>}
          </li>
        ))}
      </ul>
      <div className="toolbar">
        <Button onClick={onReport}>
          <Printer />
          {t("Апталық есеп", "Отчёт за неделю")}
        </Button>
      </div>
      {due.length > 0 && (
        <div className="due">
          <h2>{t("Кімге сабақ керек", "Кому нужно занятие")}</h2>
          <p className="small">{t("Соңғы 3 күнде сабақ болмаған оқушылар.", "Ученики без занятия за последние 3 дня.")}</p>
          <ul>
            {due.slice(0, 4).map((s) => (
              <li key={s.code}>
                <span>
                  {themeEmoji[s.interestTheme]} {t("Оқушы", "Ученик")} {s.code}
                </span>
                <Button onClick={() => onOpen(s)} aria-label={t("Сабақ дайындау", "Готовить занятие") + " " + s.code}>
                  <Play />
                  {t("Сабақ дайындау", "Готовить занятие")}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** 2.5: the data lives on this device only — after five new lessons, a reminder to keep a copy. */
export function BackupReminder({ lang }: { lang: Lang }) {
  const t = T(lang);
  const [due, setDue] = useState(() => backupDue());
  if (!due) return null;
  return (
    <div className="panel backupnote" role="status">
      <p>
        <b>{t("Көшірме сақтаңыз", "Сохраните копию")}</b>
        {" — "}
        {t(
          due.lessons + " жаңа сабақ тек осы құрылғыда. Браузер тазаланса немесе планшет ауысса, көшірме файлы бәрін қайтарады.",
          due.lessons + " новых занятий только на этом устройстве. Если браузер очистят или планшет сменится, файл копии всё вернёт.",
        )}
      </p>
      <Button
        variant="primary"
        onClick={() => {
          downloadBackup();
          setDue(null);
        }}
      >
        <Download />
        {t("Көшірмені жүктеу", "Скачать копию")}
      </Button>
    </div>
  );
}

/** 2.5: one line to the team — the product grows from teachers' notes. */
export function Feedback({ lang }: { lang: Lang }) {
  const t = T(lang);
  const text = t("Бейім AI туралы пікір: ", "Отзыв о Бейім AI: ");
  return (
    <div className="panel feedback">
      <p>
        <b>{t("Пікір жазыңыз", "Напишите отзыв")}</b>
        {" — "}
        {t(
          "не ыңғайсыз, не жетпейді? Команда әр хабарламаны оқиды. Баланың аты мен диагнозын жазбаңыз.",
          "что неудобно, чего не хватает? Команда читает каждое сообщение. Не пишите имя и диагноз ребёнка.",
        )}
      </p>
      <a className="btn" href={"https://wa.me/?text=" + encodeURIComponent(text)} target="_blank" rel="noreferrer">
        <MessageSquareHeart aria-hidden="true" />
        {t("WhatsApp-та пікір жазу", "Написать отзыв в WhatsApp")}
      </a>
    </div>
  );
}

/** 2.5: the week on one printable page — for the deputy head, the PMPC or the teacher's own folder. */
function WeekReport({
  lang,
  students,
  teacher,
  onBack,
}: {
  lang: Lang;
  students: Profile[];
  teacher: Teacher | null;
  onBack: () => void;
}) {
  const t = T(lang);
  const now = Date.now(),
    week = 7 * 86_400_000;
  const from = new Date(now - week + 86_400_000),
    fmt = (d: Date) => [d.getDate(), d.getMonth() + 1].map((n) => String(n).padStart(2, "0")).join(".") + "." + d.getFullYear();
  const rows = students.map((s) => {
    const all = journal(s.code).filter((e) => e.createdAt && e.marks.length);
    const inWeek = all.filter((e) => now - Date.parse(e.createdAt!) <= week);
    const pct = (e: (typeof all)[number]) =>
      Math.round((100 * e.marks.filter((m) => m === "ALONE").length) / e.marks.length);
    const last = inWeek[0],
      first = inWeek.at(-1);
    return {
      code: s.code,
      lessons: inWeek.length,
      skills: [...new Set(inWeek.map((e) => skillNames[e.skill][lang]))].join(", "),
      now: last ? pct(last) : null,
      change: last && first && last !== first ? pct(last) - pct(first) : null,
      home: inWeek.filter((e) => e.home).length,
      hard: inWeek.filter((e) => e.home?.outcome === "HARD").length,
    };
  });
  const total = rows.reduce((n, r) => n + r.lessons, 0);
  return (
    <section className="weekreport" aria-labelledby="report-title">
      <div className="toolbar noprint">
        <Button onClick={onBack}>{t("Артқа", "Назад")}</Button>
        <Button variant="primary" onClick={() => window.print()}>
          <Printer />
          {t("Басып шығару / PDF", "Печать / PDF")}
        </Button>
      </div>
      <h1 id="report-title" tabIndex={-1}>
        {t("Апталық есеп", "Отчёт за неделю")} · {fmt(from)} — {fmt(new Date(now))}
      </h1>
      {teacher && (
        <p>{[roles[teacher.role][lang === "kk" ? 0 : 1], teacher.name, teacher.school, teacher.group].filter(Boolean).join(" · ")}</p>
      )}
      <p className="small">
        {t(
          "Оқушылар тек кодпен. Өздігінен — педагог «Өздігінен» деп белгілеген тапсырмалар үлесі.",
          "Ученики только по коду. Самостоятельно — доля заданий, отмеченных педагогом как «Самостоятельно».",
        )}
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">{t("Оқушы", "Ученик")}</th>
            <th scope="col">{t("Сабақ", "Занятий")}</th>
            <th scope="col">{t("Дағдылар", "Навыки")}</th>
            <th scope="col">{t("Өздігінен, соңғы", "Самостоятельно, последнее")}</th>
            <th scope="col">{t("Апта ішінде", "За неделю")}</th>
            <th scope="col">{t("Үйден жауап", "Ответы из дома")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.code}>
              <th scope="row">{r.code}</th>
              <td>{r.lessons}</td>
              <td>{r.skills || "—"}</td>
              <td>{r.now === null ? "—" : r.now + "%"}</td>
              <td>{r.change === null ? "—" : (r.change > 0 ? "+" : "") + r.change + t(" пункт", " п.п.")}</td>
              <td>
                {r.home}
                {r.hard ? " (" + t("қиын: ", "трудно: ") + r.hard + ")" : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {t("Барлығы: ", "Всего: ") + total + " " + t("сабақ", ruLessons(total)) + ", " + rows.length + " " + t("оқушы", "учеников")}
      </p>
      <p className="small">{t("Бейім AI · деректер осы құрылғыда ғана", "Бейім AI · данные только на этом устройстве")}</p>
    </section>
  );
}

/** 2.3: the teacher pastes the parent's WhatsApp answer; it is filed in the student's journal. */
function HomeReply({ lang, onSaved }: { lang: Lang; onSaved: () => void }) {
  const t = T(lang);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form
      className="panel homepaste"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          const r = recordHome(text);
          setMsg({
            ok: true,
            text:
              t("Журналға жазылды: оқушы ", "Записано в журнал: ученик ") +
              r.code +
              ", " +
              skillNames[r.skill][lang] +
              " — " +
              (r.outcome === "DONE" ? t("үйде шықты ✅", "дома получилось ✅") : t("үйде қиын болды ⚠️", "дома было трудно ⚠️")),
          });
          setText("");
          onSaved();
        } catch (err) {
          const m = (err as Error).message;
          setMsg({
            ok: false,
            text:
              m === "no-code"
                ? t("Хабарламада H-ХХХХХХ коды жоқ.", "В сообщении нет кода H-ХХХХХХ.")
                : m === "unknown"
                  ? t("Бұл код осы құрылғыдағы сабақтарға сәйкес келмейді.", "Этот код не совпадает с занятиями на этом устройстве.")
                  : t("Хабарламадан «шықты» не «қиын болды» табылмады.", "В сообщении не найдено «получилось» или «было трудно»."),
          });
        }
      }}
    >
      <h2>
        <MessageCircle aria-hidden="true" /> {t("Ата-анадан жауап", "Ответ родителя")}
      </h2>
      <label htmlFor="homepaste">
        {t(
          "Ата-ана WhatsApp-та жіберген хабарламаны осында қойыңыз — жауап оқушының журналына түседі.",
          "Вставьте сюда сообщение родителя из WhatsApp — ответ попадёт в журнал ученика.",
        )}
      </label>
      <textarea
        id="homepaste"
        rows={2}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setMsg(null);
        }}
        placeholder="Бейім · үй жаттығуы: шықты ✅ · H-1A2B3C"
      />
      <div className="toolbar">
        <Button disabled={!text.trim()}>{t("Журналға жазу", "Записать в журнал")}</Button>
      </div>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className="small">
          {msg.text}
        </p>
      )}
    </form>
  );
}
