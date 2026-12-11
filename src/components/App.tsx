"use client";
import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  NotebookPen,
  UserRound,
  Layers3,
  Printer,
  Volume2,
  Sprout,
  MousePointer2,
  Shapes,
  Home,
  Check,
  Leaf,
  ScanLine,
  CircleDot,
  Landmark,
  PencilLine,
  UsersRound,
  Settings2,
  Plus,
  Smile,
  ListOrdered,
  MessageCircle,
  Sparkles,
  CalendarCheck,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  LabelList,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import QRCode from "qrcode";
import { Button } from "./ui/button";
import {
  parentCardFor,
  cardExtras,
  effectiveSkill,
  refusalReason,
  suggestions,
  syllablesATopic,
} from "../lib/lesson/offline";
import { Child } from "./Child";
import { Parent } from "./Parent";
import { workspace, api, start, finish, editTask, EditRejected, studentStats, decide, recordPrep, checkpointLesson, unfinishedLesson, type StudentStats } from "../lib/client";
import { Students } from "./Students";
import { Pics } from "./Pics";
import { Settings, LockScreen } from "./Settings";
import { Register } from "./Register";
import { teacher as loadTeacher, teacherLabel, type Teacher } from "../lib/teacher";
import { unlocked } from "../lib/pin";
import "../lib/pwa";
import { isDemo, resetDemoStory } from "../lib/students";
import { savePlan, planOf, setPlanDate, nextSchoolDay, dayLabel } from "../lib/plan";
import { TaskEditor } from "./TaskEditor";
import { adapt } from "../lib/adaptation/engine";
import { profiles } from "../lib/fixtures";
import {
  skillNames,
  marksNames,
  formatNames,
  pair,
  template,
  type Bi,
  type Input,
  type Lang,
} from "../lib/lesson/material";
import type { Profile, Mark, Skill } from "../lib/adaptation/types";
import type {
  LessonView,
  Result,
  Workspace,
  Card,
  Check as TaskCheck,
  ChildProgress,
} from "../lib/lesson/session";
type Stage = "create" | "prepare" | "child" | "rate" | "result";
const skills = Object.keys(skillNames) as Skill[];
const outcomes = Object.keys(marksNames) as Mark["outcome"][];
const skillIcons: Record<Skill, typeof CircleDot> = {
  COUNT: CircleDot,
  ADD: Layers3,
  READ: BookOpen,
  CLASSIFY: Shapes,
  EMOTION: Smile,
  ROUTINE: ListOrdered,
};
const demoCode = "A-07";
const demoTopic = pair("Алмаларды санау", "Считаем яблоки");
export const topicExamples: Record<Skill, Bi[]> = {
  COUNT: [demoTopic, pair("Қарындаштарды санау", "Считаем карандаши")],
  ADD: [pair("4 + 1", "4 + 1"), pair("1 + 5", "1 + 5")],
  READ: [pair("А әрпі", "Буква А"), syllablesATopic, pair("Отбасы", "Семья")],
  CLASSIFY: [pair("Көлік пен жануарлар", "Транспорт и животные"), pair("Киім мен тағам", "Одежда и еда")],
  EMOTION: [pair("Сезімдерді тану", "Узнаём эмоции"), pair("Қуаныш пен қайғы", "Радость и грусть")],
  ROUTINE: [
    pair("Қол жуу", "Мыть руки"),
    pair("Тіс тазалау", "Чистить зубы"),
    pair("Киіну", "Одеваться"),
    pair("Сөмке жинау", "Собрать рюкзак"),
  ],
};
// Short button labels; the full names (skillNames) go into the topic field.
const skillShort: Record<Skill, [string, string]> = {
  COUNT: ["Санау", "Счёт"],
  ADD: ["Қосу", "Сложение"],
  READ: ["Оқу", "Чтение"],
  CLASSIFY: ["Топтау", "Группировка"],
  EMOTION: ["Сезімдер", "Эмоции"],
  ROUTINE: ["Күн тәртібі", "Распорядок"],
};
const readNames = {
  NONE: ["Оқуды енді бастады", "Начинает читать"],
  SYLLABLES: ["Буындап оқиды", "Читает по слогам"],
  WORDS: ["Сөздерді оқиды", "Читает слова"],
  TEXT: ["Мәтінді оқиды", "Читает текст"],
};
// What the child sees: 0 — a small «Көмек» button, the child must ask; 1 — the screen offers
// «Көмек керек пе?»; 2 — the hint is already on the screen.
const hintNames = {
  0: ["Тек өзі сұраса", "Только если попросит"],
  1: ["Ұсынылады", "Предлагается"],
  2: ["Бірден көрсетіледі", "Показана сразу"],
};
const themeNames = {
  ANIMALS: ["Жануарлар", "Животные"],
  NATURE: ["Табиғат", "Природа"],
  SPACE: ["Ғарыш", "Космос"],
};

// The child's attempts are a hint for the teacher; the mark is the teacher's decision.
function checkText(c: TaskCheck, lang: Lang) {
  const kk = lang === "kk";
  if (c.firstTry === null)
    return kk ? "Оқушы режимінде жауап тексерілмеді." : "В режиме ученика ответ не проверялся.";
  const n = c.attempts;
  if (c.firstTry)
    return kk ? "Бірінші әрекеттен дұрыс." : "Верно с первой попытки.";
  return kk
    ? "Бірінші әрекеттен дұрыс емес · әрекет саны: " + n + ". Белгіні өзіңіз қойыңыз."
    : "С первой попытки неверно · попыток: " + n + ". Отметку ставите вы.";
}
function uid() {
  return (
    crypto.randomUUID?.() ??
    "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
      (
        Number(c) ^
        (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))
      ).toString(16),
    )
  );
}
export function App({ offline = false }: { offline?: boolean }) {
  const [lang, L] = useState<Lang>("kk"),
    [ws, W] = useState<Workspace | null>(null),
    [needLogin, login] = useState(false),
    [pass, P] = useState("");
  const [code, C] = useState(demoCode),
    [skill, S] = useState<Skill>("COUNT"),
    [topic, T] = useState(skillNames.COUNT.kk),
    [mode, M] = useState<"demo" | "ai">("demo"),
    [planDay, setPlanDay] = useState("");
  const [calm, calmSet] = useState(true),
    [stage, G] = useState<Stage>("create"),
    [lesson, A] = useState<LessonView | null>(null),
    [result, R] = useState<Result | null>(null);
  const [marks, B] = useState<(Mark["outcome"] | null)[]>([]),
    [busy, U] = useState(false),
    [error, E] = useState(""),
    [qr, Q] = useState(""),
    [link, H] = useState("");
  const [checks, setChecks] = useState<TaskCheck[]>([]),
    [correcting, setCorrecting] = useState(false);
  const [draft, setDraft] = useState<ReturnType<typeof unfinishedLesson>>(null);
  const childProgress = useRef<ChildProgress | undefined>(undefined);
  const [editing, setEditing] = useState<number | null>(null),
    [editProblems, setEditProblems] = useState<string[]>([]);
  const [token, setToken] = useState("");
  const [card, K] = useState<Card | null>(null),
    [graphSkill, F] = useState<Skill>("COUNT");
  const [open, setOpen] = useState(true);
  const [welcome, setWelcome] = useState(false);
  useEffect(() => {
    try {
      setWelcome(offline && !localStorage.getItem("qadam.welcome.v1"));
    } catch {}
  }, [offline]);
  function closeWelcome() {
    try {
      localStorage.setItem("qadam.welcome.v1", "1");
    } catch {}
    setWelcome(false);
  }
  useEffect(() => setOpen(!offline || unlocked()), [offline]);
  // 2.5: the teacher's account on this device (registration), null until they register.
  const [me, setMe] = useState<Teacher | null>(null);
  useEffect(() => {
    if (offline) setMe(loadTeacher());
  }, [offline]);
  // A registered teacher with own students opens on their own first student, not on demo A-07.
  useEffect(() => {
    if (!offline || !me || !ws || !isDemo(code) || lesson) return;
    const first = ws.profiles.find((p) => !isDemo(p.code));
    if (first) pick(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offline, me, ws]);
  const [view, setView] = useState<"lesson" | "students" | "settings" | "register">("lesson"),
    [newStudent, setNewStudent] = useState(false),
    [stats, setStats] = useState<Record<string, StudentStats>>({});
  const requestId = useRef(""),
    lock = useRef(false),
    // 2.5 pilot: when the teacher started preparing this lesson (first touch of the form).
    prepStart = useRef<number | null>(null);
  const lessonHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (stage === "prepare" || stage === "rate" || stage === "result") lessonHeading.current?.focus();
  }, [stage]);
  useEffect(() => {
    if (offline && ws && open && stage === "create" && view === "lesson") {
      setDraft(unfinishedLesson());
    }
  }, [offline, ws, open, stage, view]);
  async function refreshStudents() {
    const w = await workspace(offline);
    W(w);
    if (offline) setStats(studentStats());
    return w;
  }
  function go(v: "lesson" | "students" | "settings", fresh = false) {
    if (v === "students" && offline) setStats(studentStats());
    setNewStudent(fresh);
    setView(v);
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>("#students-title, #settings-title")?.focus(),
    );
  }
  const p = ws?.profiles.find((p) => p.code === code) ?? profiles[0],
    k = lang === "kk" ? 0 : 1;
  const t = (kk: string, ru: string) => (lang === "kk" ? kk : ru);
  function showError(e: unknown) {
    const n = (e as Error).message;
    // Not signed in yet (first visit, expired session): the sign-in form is the answer, not an error.
    if (n === "401") return login(true);
    E(
      n === "400"
        ? "topic"
        : n === "422"
          ? "input"
          : n === "409"
            ? "conflict"
            : "network",
    );
  }
  async function action(f: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    U(true);
    E("");
    try {
      await f();
    } catch (e) {
      showError(e);
    } finally {
      lock.current = false;
      U(false);
    }
  }
  useEffect(() => {
    function readCard() {
      const match =
        /^#home\/(COUNT|ADD|READ|CLASSIFY|EMOTION|ROUTINE)\/(base|apple|spoon|letter-a|syllables-a|word-\d{1,2}|item-[a-z]+-\d{1,2}|group-[a-z]+-[a-z]+|sum-\d{1,2}-\d{1,2}|plus-\d{1,2}|emotion-[a-z]+(?:-[a-z]+){0,5}|routine-(?:hands|teeth|dress|breakfast|bag|sleep|toys|mix))(?:\/(kk|ru))?(?:\/h-([0-9A-F]{6}))?$/.exec(
          location.hash,
        );
      if (offline && match) {
        const skill = match[1] as Skill;
        K({
          ...parentCardFor(skill, match[2], adapt(profiles[0], skill, []).params),
          ...cardExtras(skill, match[2]),
        });
        setToken(match[4] ?? "");
        L(match[3] === "ru" ? "ru" : "kk");
      } else K(null);
    }
    readCard();
    window.addEventListener("hashchange", readCard);
    workspace(offline).then(W).catch(showError);
    return () => window.removeEventListener("hashchange", readCard);
  }, [offline]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  // After «Нәтижені сақтау» the long marking form is gone; without this the page stays
  // scrolled down at the chart and the teacher never sees «Келесі сабақ».
  useEffect(() => {
    if (stage !== "result") return;
    const h = document.getElementById("next-lesson");
    h?.scrollIntoView?.({ block: "start" });
    h?.focus?.({ preventScroll: true });
  }, [stage]);
  useEffect(() => {
    if (!result) return;
    let active = true;
    const base = new URL(location.href);
    base.hash = "";
    base.search = "";
    const address = offline
      ? base.toString() + result.path + "/" + lang + (result.token ? "/h-" + result.token : "")
      : new URL(result.path + "?lang=" + lang, base.origin).href;
    H(address);
    Q("");
    QRCode.toDataURL(
      base.protocol === "file:"
        ? result.card.summary[lang] + " " + result.card.home[lang]
        : address,
      { width: 208, margin: 4 },
    )
      .then((data) => {
        if (active) Q(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [result, lang, offline]);
  function pick(p: Profile) {
    C(p.code);
    L(p.language);
    T(skillNames[skill][p.language]);
    calmSet(p.calmColors);
    requestId.current = "";
  }
  function choose(s: Skill) {
    E("");
    S(s);
    T(skillNames[s][lang]);
    requestId.current = "";
  }
  function changeTopic(value: string) {
    E("");
    T(value);
    requestId.current = "";
    prepStart.current ??= Date.now();
  }
  function changeLang(l: Lang) {
    const example = topicExamples[skill].find((entry) => topic === entry[lang]);
    const translated = topic === skillNames[skill][lang] ? skillNames[skill][l] : example?.[l];
    if (translated && translated !== topic) {
      T(translated);
      requestId.current = "";
    }
    L(l);
    if (offline && lesson && (stage === "prepare" || stage === "child" || stage === "rate")) {
      const current = unfinishedLesson(lesson.id);
      if (current) checkpointLesson(lesson.id, { ...current.progress, language: l });
    }
  }
  function reset() {
    childProgress.current = undefined;
    setChecks([]);
    setCorrecting(false);
    setEditing(null);
    setEditProblems([]);
    A(null);
    R(null);
    B([]);
    G("create");
    E("");
    requestId.current = "";
    prepStart.current = null;
  }
  async function prepareLesson(input: Omit<Input, "requestId">) {
    prepStart.current ??= Date.now();
    await action(async () => {
      requestId.current ||= uid();
      const v = await start(offline, { ...input, requestId: requestId.current });
      childProgress.current = undefined;
      S(v.skill);
      A(v);
      B(v.material.tasks.map(() => null));
      if (welcome) closeWelcome();
      G("prepare");
    });
  }
  function resumeLesson() {
    if (!draft) return;
    const saved = unfinishedLesson(draft.lesson.id);
    const profile = saved && ws?.profiles.find((item) => item.code === saved.lesson.code);
    if (!saved || !profile) {
      setDraft(unfinishedLesson());
      return;
    }
    const { lesson, progress } = saved;
    C(lesson.code);
    S(lesson.skill);
    L(progress.language);
    T(lesson.topic ?? skillNames[lesson.skill][progress.language]);
    M("demo");
    calmSet(profile.calmColors);
    A(lesson);
    childProgress.current = progress.stage === "child" ? progress : undefined;
    setChecks(progress.stage === "rate" ? progress.checks : []);
    B(progress.stage === "rate" ? progress.marks : lesson.material.tasks.map(() => null));
    if (welcome) closeWelcome();
    G(progress.stage);
  }
  function startDemoLesson() {
    const demo = ws?.profiles.find((profile) => profile.code === demoCode);
    if (!demo) return;
    C(demo.code);
    S("COUNT");
    M("demo");
    calmSet(demo.calmColors);
    changeTopic(demoTopic[lang]);
    void prepareLesson({
      code: demo.code,
      skill: "COUNT",
      language: lang,
      topic: demoTopic[lang],
      mode: "demo",
    });
  }
  async function save() {
    if (!lesson || marks.some((m) => !m)) return;
    await action(async () => {
      const r = await finish(offline, {
        id: lesson.id,
        marks: marks as Mark["outcome"][],
        ...(checks.length === marks.length ? { checks } : {}),
      });
      setCorrecting(false);
      R(r);
      F(skill);
      // 2.6: the next lesson is planned right away (same skill and topic, next school day);
      // a corrected marking keeps the day the teacher may already have chosen.
      if (offline) {
        const before = planOf(lesson.code);
        savePlan({
          code: lesson.code,
          skill: lesson.skill,
          topic: lesson.topic ?? topic,
          date: before && before.after === lesson.id ? before.date : nextSchoolDay(),
          after: lesson.id,
        });
        setPlanDay(planOf(lesson.code)?.date ?? "");
      }
      G("result");
    });
  }
  /** Starts the planned lesson at once: the teacher sees ready tasks, nothing to type. */
  function startPlanned(p: { code: string; skill: Skill; topic: string; language: Lang }) {
    reset();
    C(p.code);
    S(p.skill);
    T(p.topic);
    L(p.language);
    void prepareLesson({ code: p.code, skill: p.skill, language: p.language, topic: p.topic, mode });
  }
  const msg =
    error === "input"
      ? t(
          "Жеке деректерді өшіріп, оқу тақырыбын енгізіңіз.",
          "Удалите личные данные и введите учебную тему.",
        )
      : error === "conflict" && correcting
        ? t(
            "Бұл дағды бойынша келесі сабақ басталып кетті, сондықтан бұл сабақтың белгілерін өзгерту мүмкін емес. Түзетуді келесі сабақтың белгілерінде ескеріңіз.",
            "Следующий урок по этому навыку уже начат, поэтому отметки этого урока изменить нельзя. Учтите поправку в отметках следующего урока.",
          )
        : error === "conflict"
        ? t("Жаңа сабақ ашыңыз.", "Откройте новое занятие.")
        : t(
            "Әрекет орындалмады. Қайталап көріңіз.",
            "Не удалось выполнить действие. Попробуйте ещё раз.",
          );
  // A new card link (hash) remounts the page, so its own language from the link applies.
  if (card) return <Parent key={card.home.kk + lang + token} card={card} initial={lang} token={token} />;
  const count = lesson?.material.tasks.length ?? 0;
  return (
    <div className={calm ? "shell calm" : "shell"} lang={lang}>
      <header>
        <div className="bar">
          <div className="brand">
            <span className="brandmark">
              <Sprout size={26} />
            </span>
            Бейім <em>AI</em>
          </div>
          {/* The child's screen has no way into the teacher's sections: only «Сабаққа» leads back. */}
          {offline && ws && open && !(stage === "child" && lesson && view === "lesson") && (
            <nav className="mainnav" aria-label={t("Бөлімдер", "Разделы")}>
              <button aria-current={view === "students" ? "page" : undefined} onClick={() => go("students")}>
                <UsersRound aria-hidden="true" />
                {t("Оқушылар", "Ученики")}
              </button>
              <button aria-current={view === "lesson" ? "page" : undefined} onClick={() => setView("lesson")}>
                <NotebookPen aria-hidden="true" />
                {t("Сабақ", "Занятие")}
              </button>
              <button aria-current={view === "settings" ? "page" : undefined} onClick={() => go("settings")}>
                <Settings2 aria-hidden="true" />
                {t("Баптаулар", "Настройки")}
              </button>
            </nav>
          )}
          <div className="barEnd">
            {offline && open && me && !(stage === "child" && lesson && view === "lesson") && (
              <button className="me" onClick={() => go("students")} aria-label={t("Менің сыныбым", "Мой класс") + ": " + teacherLabel(me, lang)}>
                <span aria-hidden="true">{(me.name || teacherLabel(me, lang)).slice(0, 1).toUpperCase()}</span>
                <b>{teacherLabel(me, lang)}</b>
                {me.group && <small>{me.group}</small>}
              </button>
            )}
            <div className="langs" aria-label={t("Тіл", "Язык")}>
              {(["kk", "ru"] as const).map((l) => (
                <button
                  aria-label={l === "kk" ? "Қазақша" : "Русский"}
                  key={l}
                  aria-pressed={l === lang}
                  onClick={() => changeLang(l)}
                >
                  {l === "kk" ? "ҚАЗ" : "РУС"}
                </button>
              ))}
            </div>
            {ws && !offline && (
              <Button
                variant="plain"
                onClick={() =>
                  action(async () => {
                    const r = await fetch("/api/session", { method: "DELETE" });
                    if (!r.ok) throw Error();
                    W(null);
                    reset();
                    login(true);
                  })
                }
              >
                {t("Шығу", "Выйти")}
              </Button>
            )}
          </div>
        </div>
      </header>
      <main>
        {!open ? (
          <LockScreen lang={lang} onOpen={() => setOpen(true)} />
        ) : needLogin ? (
          <section className="panel login">
            <Landmark />
            <h1>{t("Педагог кабинеті", "Кабинет педагога")}</h1>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void action(async () => {
                  await api("session", { password: pass });
                  W(await workspace(false));
                  login(false);
                  P("");
                });
              }}
            >
              <label>
                {t("Педагог құпиясөзі", "Пароль педагога")}
                <input
                  type="password"
                  autoComplete="current-password"
                  value={pass}
                  onChange={(e) => P(e.target.value)}
                  required
                />
              </label>
              <Button variant="primary" disabled={busy}>
                {t("Кіру", "Войти")}
              </Button>
            </form>
          </section>
        ) : !ws ? (
          <p role="status">{t("Жүктелуде…", "Загрузка…")}</p>
        ) : offline && view === "register" ? (
          <Register
            lang={lang}
            initial={me}
            onCancel={() => setView(me ? "settings" : "lesson")}
            onDone={(next, acc) => {
              setMe(acc);
              if (next === "student") go("students", true);
              else if (next === "settings") go("settings");
              else setView("lesson");
            }}
          />
        ) : offline && view === "students" ? (
          <Students
            key={newStudent ? "new" : "list"}
            lang={lang}
            students={ws.profiles}
            stats={stats}
            startNew={newStudent}
            teacher={me}
            onRegister={() => setView("register")}
            onChanged={() => {
              setNewStudent(false);
              void refreshStudents();
            }}
            onOpen={(s) => {
              reset();
              pick(s);
              setView("lesson");
            }}
            onStartPlan={(pl) => {
              setView("lesson");
              startPlanned({ ...pl, language: lang });
            }}
          />
        ) : offline && view === "settings" ? (
          <Settings
            lang={lang}
            teacher={me}
            onTeacher={(acc) => (acc === "edit" ? setView("register") : setMe(acc))}
            onChanged={async () => {
              const w = await refreshStudents();
              if (!w.profiles.some((x) => x.code === code)) pick(w.profiles[0]);
            }}
          />
        ) : stage === "child" && lesson ? (
          <Child
            lesson={lesson}
            lang={lang}
            offline={offline}
            quiet={p.quietSound}
            progress={childProgress.current}
            onProgress={offline ? (progress) => {
              childProgress.current = progress;
              checkpointLesson(lesson.id, { stage: "child", language: lang, ...progress });
            } : undefined}
            onBack={() => {
              childProgress.current = undefined;
              if (offline) checkpointLesson(lesson.id, { stage: "prepare", language: lang });
              G("prepare");
            }}
            onDone={(c) => {
              childProgress.current = undefined;
              setChecks(c);
              if (offline)
                checkpointLesson(lesson.id, { stage: "rate", language: lang, checks: c, marks });
              G("rate");
            }}
          />
        ) : (
          <>
            <div className="heading">
              <div className="eyebrow">
                <span className="dot" />
                {(offline ? !me : mode === "demo")
                  ? t("Демо режимі", "Деморежим")
                  : t("Педагог кабинеті", "Кабинет педагога") + (me?.group ? " · " + me.group : "")}
              </div>
              {offline && !me && stage === "create" && (
                <Button
                  variant="plain"
                  className="demoreset"
                  onClick={() => {
                    // Restores the fictional demo story; the teacher's own students are kept.
                    try {
                      resetDemoStory();
                    } catch {}
                    location.hash = "";
                    location.reload();
                  }}
                >
                  {t("Демоны басынан бастау", "Начать демо заново")}
                </Button>
              )}
              <h1 ref={lessonHeading} tabIndex={-1}>
                {stage === "create"
                  ? t("Сабақ шеберханасы", "Мастерская урока")
                  : stage === "prepare"
                    ? t("Сабақ дайын", "Занятие готово")
                    : stage === "rate"
                      ? t("Сабақ қалай өтті?", "Как прошло занятие?")
                      : t("Сабақ қорытындысы", "Итоги занятия")}
              </h1>
              <p>
                {stage === "create"
                  ? t(
                      "Оқушыны таңдап, тапсырмаларды бейімдеңіз.",
                      "Выберите ученика и адаптируйте задания.",
                    )
                  : t("Оқушы", "Ученик") +
                    " " +
                    code +
                    " · " +
                    skillNames[skill][lang]}
              </p>
            </div>
            {stage === "create" && draft && (
              <section className="panel" aria-labelledby="draft-title">
                <h2 id="draft-title">{t("Аяқталмаған сабақ", "Незавершённое занятие")}</h2>
                <p>{draft.lesson.code} · {skillNames[draft.lesson.skill][lang]}</p>
                <Button variant="primary" disabled={busy} onClick={resumeLesson}>
                  {t("Сабақты жалғастыру", "Продолжить занятие")}
                </Button>
              </section>
            )}
            {stage === "create" && welcome && (
              <section className="panel welcome" aria-labelledby="welcome-title">
                <h2 id="welcome-title">{t("Демо сабақты байқап көріңіз", "Попробуйте демоурок")}</h2>
                <p>{t(
                  "A-07 профилімен санау сабағын өткізіп, белгілеріңіз келесі сабаққа қалай әсер ететінін көріңіз.",
                  "Проведите урок счёта с профилем A-07 и посмотрите, как ваши отметки меняют следующее занятие.",
                )}</p>
                <div className="toolbar">
                  <Button
                    variant="primary"
                    disabled={busy}
                    onClick={startDemoLesson}
                  >
                    {t("Демо сабақты дайындау", "Подготовить демоурок")}
                  </Button>
                  <Button
                    disabled={busy}
                    onClick={() => {
                      closeWelcome();
                      if (me) go("students", true);
                      else setView("register");
                    }}
                  >
                    {me ? t("Өз оқушымды қосу", "Добавить своего ученика") : t("Тіркелу және өз оқушымды қосу", "Зарегистрироваться и добавить ученика")}
                  </Button>
                </div>
              </section>
            )}
            {stage === "create" && (
              <div className="layout">
                <div className="panel compose">
                  <div className="sectiontitle">
                    <span className="icon lavender">
                      <NotebookPen />
                    </span>
                    <h2>{t("Жаңа сабақ", "Новое занятие")}</h2>
                  </div>
                  <label htmlFor="student">{t("Оқушы", "Ученик")}</label>
                  <select
                    id="student"
                    value={code}
                    onChange={(e) =>
                      pick(ws.profiles.find((p) => p.code === e.target.value)!)
                    }
                  >
                    {ws.profiles
                      .filter((p) => !(offline && me && isDemo(p.code)))
                      .map((p) => (
                        <option key={p.code} value={p.code}>
                          {p.code}
                          {offline && isDemo(p.code) ? " · " + t("демо", "демо") : ""}
                        </option>
                      ))}
                    {/* A registered teacher's own class comes first; the fictional profiles stay one tap away. */}
                    {offline && me && ws.profiles.some((p) => isDemo(p.code)) && (
                      <optgroup label={t("Демо-оқушылар", "Демо-ученики")}>
                        {ws.profiles
                          .filter((p) => isDemo(p.code))
                          .map((p) => (
                            <option key={p.code} value={p.code}>
                              {p.code} · {t("демо", "демо")}
                            </option>
                          ))}
                      </optgroup>
                    )}
                  </select>
                  {offline && (
                    <Button variant="plain" className="addinline" onClick={() => go("students", true)}>
                      <Plus aria-hidden="true" />
                      {t("Жаңа оқушы", "Новый ученик")}
                    </Button>
                  )}
                  <fieldset>
                    <legend>{t("Сабақ дағдысы", "Навык занятия")}</legend>
                    <div className="skills">
                      {skills.map((s) => {
                        const Icon = skillIcons[s];
                        return (
                          <button
                            key={s}
                            aria-pressed={skill === s}
                            onClick={() => choose(s)}
                          >
                            <Icon />
                            {t(...skillShort[s])}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                  {ws.ai && (
                    <label>
                      {t("Материал көзі", "Источник материала")}
                      <select
                        value={mode}
                        onChange={(e) => {
                          M(e.target.value as typeof mode);
                          requestId.current = "";
                        }}
                      >
                        <option value="demo">
                          {t("Сақталған үлгі", "Сохранённый пример")}
                        </option>
                        <option value="ai">
                          {ws.cloudAi
                            ? t("AI · кез келген тақырып (интернет)", "AI · любая тема (интернет)")
                            : ws.geminiTopics
                              ? t("Gemini (сынақ)", "Gemini (эксперимент)")
                              : "OpenAI"}
                        </option>
                      </select>
                    </label>
                  )}
                  <label htmlFor="topic">
                    {t("Тақырып және мақсат", "Тема и цель")}
                  </label>
                  <textarea
                    id="topic"
                    value={topic}
                    maxLength={1000}
                    onChange={(e) => changeTopic(e.target.value)}
                  />
                  {mode === "demo" && error !== "topic" && (
                    <fieldset className="topic-examples">
                      <legend>{t("Дайын тақырыптар", "Готовые темы")}</legend>
                      <div className="answers">
                        {topicExamples[skill].map((example) => (
                          <Button
                            key={example.kk}
                            aria-pressed={topic === example[lang]}
                            disabled={busy}
                            onClick={() => changeTopic(example[lang])}
                          >
                            {example[lang]}
                          </Button>
                        ))}
                      </div>
                    </fieldset>
                  )}
                  {mode === "ai" && (
                    <p className="small">
                      {ws.cloudAi
                        ? t(
                            "AI тек тақырып мәтінін алады: оқушы коды, профилі мен белгілері жіберілмейді. Аты-жөн мен диагнозды жазбаңыз. Интернет болмаса, сабақ жергілікті жиналады.",
                            "AI получает только текст темы: код ученика, профиль и отметки не отправляются. Не пишите имён и диагнозов. Без интернета урок соберётся локально.",
                          )
                        : ws.geminiTopics
                        ? t(
                            "Gemini екі дайын оқу үлгісімен жұмыс істейді. Сынау үшін B-12 профилін таңдаңыз.",
                            "Gemini работает с двумя готовыми примерами чтения. Для прогона выберите профиль B-12.",
                          )
                        : t(
                            "Оқулық мәтінін де енгізуге болады. Жеке деректерді жазбаңыз.",
                            "Можно вставить фрагмент учебника. Используйте только учебный текст.",
                          )}
                    </p>
                  )}
                  {mode === "ai" && ws.geminiTopics && (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        choose("READ");
                        T(ws.geminiTopics![lang]);
                      }}
                    >
                      {t("Сынақ тақырыбын қою", "Вставить тему эксперимента")}
                    </Button>
                  )}
                  {error === "topic" && (
                    <section className="notice" role="alert">
                      <strong>
                        {t("Тақырып танылмады", "Тема не распознана")}
                      </strong>
                      {refusalReason(skill, topic) && (
                        <p>{refusalReason(skill, topic)![lang]}</p>
                      )}
                      <p>
                        {t(
                          "Тақырыпты өзгертіңіз немесе ұсынылған тақырыпты таңдаңыз.",
                          "Измените тему или выберите пример из банка.",
                        )}
                      </p>
                      <div className="answers">
                        {suggestions(effectiveSkill(skill, topic), topic).map(
                          (x) => (
                            <Button
                              key={x.kk}
                              onClick={() => {
                                S(effectiveSkill(skill, topic));
                                changeTopic(x[lang]);
                              }}
                            >
                              {x[lang]}
                            </Button>
                          ),
                        )}
                      </div>
                      {ws.ai && !ws.geminiTopics && (
                        <Button
                          onClick={() => {
                            M("ai");
                            E("");
                            requestId.current = "";
                          }}
                        >
                          {ws.cloudAi ? t("AI-мен жазу", "Написать с AI") : "OpenAI"}
                        </Button>
                      )}
                    </section>
                  )}
                  <Button
                    variant="primary"
                    disabled={busy || topic.trim().length < 2}
                    onClick={() => prepareLesson({ code, skill, language: lang, topic, mode })}
                  >
                    <Layers3 />
                    {busy
                      ? t("Дайындалуда…", "Готовим…")
                      : t("Бейімдеу", "Адаптировать")}
                  </Button>
                </div>
                <aside className="panel profile">
                  <div className="profileArt" aria-hidden="true">
                    <div className="artstep a1" />
                    <div className="artstep a2" />
                    <div className="artstep a3" />
                    <div className="sun" />
                    <Sprout className="artleaf" />
                  </div>
                  <div className="profileBody">
                    <div className="eyebrow">
                      {t("Оқушы профилі", "Профиль ученика")}
                    </div>
                    <h2>
                      {t("Оқушы", "Ученик")} {code}
                    </h2>
                    <dl>
                      {[
                        [t("Оқу", "Чтение"), readNames[p.reading][k]],
                        [
                          t("Зейін", "Внимание"),
                          p.attentionMinutes + " " + t("минут", "мин"),
                        ],
                        [
                          t("Жауап", "Ответ"),
                          formatNames[p.answerFormat][lang],
                        ],
                        [
                          t("Қызығушылығы", "Интерес"),
                          themeNames[p.interestTheme][k],
                        ],
                        [
                          t("Көрнекі тірек", "Визуальная опора"),
                          p.visualSupport
                            ? t("Қажет", "Нужна")
                            : t("Таңдау бойынша", "По выбору"),
                        ],
                        [
                          t("Дыбыс", "Звук"),
                          p.quietSound
                            ? t("Бәсең", "Тихий")
                            : t("Қалыпты", "Обычный"),
                        ],
                      ].map(([a, b]) => (
                        <div key={a}>
                          <dt>{a}</dt>
                          <dd>{b}</dd>
                        </div>
                      ))}
                    </dl>
                    <Button aria-pressed={calm} onClick={() => calmSet(!calm)}>
                      <Leaf />
                      {t("Тынық түстер", "Спокойные цвета")}
                      {calm && <Check />}
                    </Button>
                  </div>
                </aside>
              </div>
            )}
            {stage === "prepare" && lesson && (
              <>
                <div className="toolbar">
                  <Button
                    variant="primary"
                    disabled={editing !== null}
                    onClick={() => {
                      if (offline && prepStart.current) {
                        try {
                          recordPrep(lesson.id, (Date.now() - prepStart.current) / 1000);
                        } catch {}
                        prepStart.current = null;
                      }
                      if (offline)
                        checkpointLesson(lesson.id, {
                          stage: "child",
                          language: lang,
                          step: 0,
                          checks: lesson.material.tasks.map(() => ({ firstTry: null, attempts: 0 })),
                        });
                      G("child");
                    }}
                  >
                    <MousePointer2 />
                    {t("Оқушы режимін ашу", "Открыть режим ребёнка")}
                  </Button>
                  <Button onClick={() => print()}>
                    <Printer />
                    {t("Басып шығару", "Распечатать")}
                  </Button>
                  <Button variant="plain" onClick={reset}>
                    {t("Жаңа сабақ", "Новое занятие")}
                  </Button>
                </div>
                {lesson.source === "fallback" && (
                  <p className="notice">
                    {t(
                      "Таңдалған дағды бойынша жергілікті үлгі қолданылды.",
                      "Использован локальный пример по выбранному навыку.",
                    )}
                  </p>
                )}
                {lesson.source === "ai" && !!lesson.repairs && (
                  <p className="notice" role="note">
                    {t(
                      "AI жауабы тексерушінің ескертулері бойынша " + lesson.repairs + " рет түзетілді.",
                      "Ответ AI исправлен по замечаниям проверки: " + lesson.repairs + " раз.",
                    )}
                  </p>
                )}
                {lesson.notice && (
                  <p className="notice" role="note">
                    {lesson.notice[lang]}
                  </p>
                )}
                <div
                  className="panel lesson-settings"
                  aria-label={t("Сабақ параметрлері", "Параметры занятия")}
                >
                  <h2>
                    {t("Сабақ қалай бейімделді?", "Как адаптировано занятие")}
                  </h2>
                  <dl>
                    <div>
                      <dt>{t("Тапсырма саны", "Заданий")}</dt>
                      <dd>{lesson.material.tasks.length}</dd>
                    </div>
                    <div>
                      <dt>
                        {t(
                          "Бір тапсырмадағы қадам шегі",
                          "До скольких шагов в задании",
                        )}
                      </dt>
                      <dd>{lesson.params.stepsPerTask}</dd>
                    </div>
                    <div>
                      <dt>{t("Жауап беру тәсілі", "Способ ответа")}</dt>
                      <dd>{formatNames[lesson.params.answerFormat][lang]}</dd>
                    </div>
                    <div>
                      <dt>{t("Көмек", "Подсказка")}</dt>
                      <dd>{hintNames[lesson.params.hintLevel][k]}</dd>
                    </div>
                  </dl>
                </div>
                <div className="panel">
                  <h2>{t("Сабақ реті", "Расписание занятия")}</h2>
                  <div className="schedule">
                    {lesson.material.schedule.map((s, i) => (
                      <span key={i}>
                        {
                          [
                            <ScanLine key="s" />,
                            <NotebookPen key="n" />,
                            <Check key="c" />,
                          ][i % 3]
                        }
                        {s[lang]}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="taskgrid">
                  {lesson.material.tasks.map((s, i) => (
                    <article className="panel task" key={i}>
                      <div className="eyebrow">
                        {t("Тапсырма", "Задание")} {i + 1}
                        {lesson.edited?.includes(i) &&
                          " · " + t("педагог өзгертті", "изменено педагогом")}
                      </div>
                      {editing === i ? (
                        <TaskEditor
                          task={s}
                          index={i}
                          lang={lang}
                          busy={busy}
                          problems={editProblems}
                          onCancel={() => {
                            setEditing(null);
                            setEditProblems([]);
                          }}
                          onSave={(task) =>
                            void action(async () => {
                              try {
                                const v = await editTask(offline, {
                                  id: lesson.id,
                                  index: i,
                                  task,
                                });
                                A(v);
                                setEditing(null);
                                setEditProblems([]);
                              } catch (e) {
                                if (e instanceof EditRejected)
                                  setEditProblems(
                                    e.problems.length ? e.problems : ["?"],
                                  );
                                else throw e;
                              }
                            })
                          }
                        />
                      ) : (
                        <>
                          <div className="taskvis">
                            <Pics text={s.visual[lang]} />
                          </div>
                          <h3>{s.steps.map((v) => v[lang]).join(" ")}</h3>
                          <p className="taskopts">
                            {s.options.length ? (
                              s.options.map((v, k) => (
                                <span key={k}>
                                  {k > 0 && " · "}
                                  <Pics text={v[lang]} />
                                </span>
                              ))
                            ) : (
                              formatNames[s.format][lang]
                            )}
                          </p>
                          <Button
                            variant="plain"
                            disabled={editing !== null}
                            onClick={() => {
                              setEditProblems([]);
                              setEditing(i);
                            }}
                          >
                            <PencilLine />
                            {t("Өңдеу", "Изменить")}
                          </Button>
                        </>
                      )}
                    </article>
                  ))}
                </div>
              </>
            )}
            {stage === "rate" && lesson && (
              <div className="panel">
                <p>
                  {t(
                    "Әр тапсырмаға бір белгі қойыңыз.",
                    "Поставьте одну отметку для каждого задания.",
                  )}
                </p>
                {lesson.material.tasks.map((task, i) => (
                  <fieldset key={i}>
                    <legend>
                      {i + 1}. {task.steps[0][lang]} {task.visual[lang]}
                    </legend>
                    {checks[i] && (
                      <p className="small autocheck">
                        {checkText(checks[i], lang)}
                      </p>
                    )}
                    <div className="answers">
                      {outcomes.map((o) => (
                        <Button
                          key={o}
                          aria-pressed={marks[i] === o}
                          onClick={() => {
                            const next = marks.map((v, j) => (j === i ? o : v));
                            B(next);
                            if (offline && !correcting)
                              checkpointLesson(lesson.id, { stage: "rate", language: lang, checks, marks: next });
                          }}
                        >
                          {marksNames[o][lang]}
                        </Button>
                      ))}
                    </div>
                  </fieldset>
                ))}
                <Button
                  variant="primary"
                  disabled={busy || marks.filter(Boolean).length !== count}
                  onClick={save}
                >
                  {correcting
                    ? t("Түзетуді сақтау", "Сохранить исправление")
                    : t("Нәтижені сақтау", "Сохранить результат")}
                </Button>
              </div>
            )}
            {stage === "result" && result && (
              <>
                <div className="layout">
                  <div>
                    <div className="panel">
                      <h2 id="next-lesson" tabIndex={-1}>{t("Келесі сабақ", "Следующее занятие")}</h2>
                      {(() => {
                        // One row per changed parameter: first "before", last "after".
                        const order = [
                          "stepsPerTask",
                          "hintLevel",
                          "answerFormat",
                          "tasksPerLesson",
                        ] as const;
                        const label = {
                          stepsPerTask: t("Қадам саны", "Шагов в задании"),
                          hintLevel: t("Көмек", "Подсказка"),
                          answerFormat: t("Жауап беру тәсілі", "Способ ответа"),
                          tasksPerLesson: t("Тапсырма саны", "Заданий"),
                        };
                        const show = (f: (typeof order)[number], v: number | string) =>
                          f === "answerFormat"
                            ? formatNames[v as keyof typeof formatNames][lang]
                            : f === "hintLevel"
                              ? hintNames[v as 0 | 1 | 2][k]
                              : String(v);
                        const span = new Map<string, { before: number | string; after: number | string }>();
                        for (const d of result.decisions.filter((x) => !x.vetoed && !x.learned))
                          for (const c of d.changes) {
                            const prev = span.get(c.field);
                            span.set(c.field, { before: prev ? prev.before : c.before, after: c.after });
                          }
                        const rows = order.filter((f) => {
                          const s = span.get(f);
                          return s && s.before !== s.after;
                        });
                        return rows.length ? (
                          <ul
                            className="diff"
                            aria-label={t("Өзгерістер", "Изменения")}
                          >
                            {rows.map((f) => {
                              const s = span.get(f)!;
                              return (
                                <li key={f}>
                                  <span className="diff-k">{label[f]}</span>
                                  <span className="diff-v">
                                    <span className="chip was">{show(f, s.before)}</span>
                                    <span className="diff-arrow" aria-label={t("енді", "теперь")}>
                                      →
                                    </span>
                                    <span className="chip now">{show(f, s.after)}</span>
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        ) : null;
                      })()}
                      {result.decisions.length ? (
                        <div className="why">
                          <h3>{t("Неге?", "Почему?")}</h3>
                          {result.decisions.map((d, i) => (
                            <div className={d.vetoed || d.learned ? "decision vetoed" : "decision"} key={i}>
                              <p className="notice">{d.explanation[lang]}</p>
                              {d.learned ? (
                                <p className="small learned">
                                  <Sparkles aria-hidden="true" />
                                  {t(
                                    "Педагогтан үйрендім: сіз бұл ережені осы оқушыға екі рет қабылдамадыңыз, сондықтан енді ұсынбаймын — параметрлер бұрынғыдай.",
                                    "Учусь у педагога: вы дважды не приняли это правило для этого ученика, поэтому я больше его не предлагаю — параметры остаются прежними.",
                                  )}
                                </p>
                              ) : offline && lesson && (
                                <div
                                  className="decide"
                                  role="group"
                                  aria-label={t("Бұл өзгеріс туралы шешім", "Решение по этому изменению")}
                                >
                                  <Button
                                    aria-pressed={!d.vetoed}
                                    disabled={busy}
                                    onClick={() =>
                                      d.vetoed &&
                                      action(async () => R(await decide(offline, lesson.id, d, true)))
                                    }
                                  >
                                    <Check aria-hidden="true" />
                                    {t("Қабылдау", "Принять")}
                                  </Button>
                                  <Button
                                    aria-pressed={!!d.vetoed}
                                    disabled={busy}
                                    onClick={() =>
                                      !d.vetoed &&
                                      action(async () => R(await decide(offline, lesson.id, d, false)))
                                    }
                                  >
                                    {t("Өзгертпеу", "Не менять")}
                                  </Button>
                                </div>
                              )}
                              {d.vetoed && (
                                <p className="small">
                                  {t(
                                    "Сіз бұл өзгерісті қабылдамадыңыз: келесі сабақта бұрынғыдай қалады.",
                                    "Вы не приняли это изменение: в следующем занятии останется как было.",
                                  )}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p>
                          {t(
                            "Параметрлер сақталды. Өзгертуге жеткілікті қатарлас белгі жоқ немесе шекке жетті.",
                            "Параметры сохранены. Серия отметок ещё не набрана или достигнут предел.",
                          )}
                        </p>
                      )}
                      {(() => {
                        // Changed parameters are shown above as "before → after"; here only the rest.
                        const net = new Map<string, number | string>();
                        const first = new Map<string, number | string>();
                        for (const d of result.decisions.filter((x) => !x.vetoed && !x.learned))
                          for (const c of d.changes) {
                            if (!first.has(c.field)) first.set(c.field, c.before);
                            net.set(c.field, c.after);
                          }
                        const changed = (f: string) => first.has(f) && first.get(f) !== net.get(f);
                        const items = [
                          ["tasksPerLesson", t("Тапсырма саны", "Заданий"), String(result.params.tasksPerLesson)],
                          ["stepsPerTask", t("Қадам саны", "Шагов в задании"), String(result.params.stepsPerTask)],
                          ["answerFormat", t("Жауап беру тәсілі", "Способ ответа"), formatNames[result.params.answerFormat][lang]],
                          ["hintLevel", t("Көмек", "Подсказка"), hintNames[result.params.hintLevel][k]],
                        ].filter(([f]) => !changed(f));
                        return items.length ? (
                          <>
                            {items.length < 4 && (
                              <p className="small">{t("Өзгеріссіз:", "Без изменений:")}</p>
                            )}
                            <dl className="next-params">
                              {items.map(([f, dt, dd]) => (
                                <div key={f}>
                                  <dt>{dt}</dt>
                                  <dd>{dd}</dd>
                                </div>
                              ))}
                            </dl>
                          </>
                        ) : null;
                      })()}
                      {offline && lesson && planDay && (
                        <div className="plannote">
                          <p>
                            <CalendarCheck aria-hidden="true" />
                            <b>{t("Келесі сабақ жоспарланды", "Следующее занятие запланировано")}</b>
                            {" · «" + (lesson.topic ?? topic) + "» · "}
                            {dayLabel(planDay, lang)}
                          </p>
                          <label>
                            {t("Күні", "День")}
                            <input
                              type="date"
                              value={planDay}
                              onChange={(e) => {
                                setPlanDate(lesson.code, e.target.value);
                                setPlanDay(planOf(lesson.code)?.date ?? planDay);
                              }}
                            />
                          </label>
                          <p className="small">
                            {t(
                              "Сабақ жаңа параметрлермен сынып журналында тұр: келесі жолы бір батырмамен ашылады.",
                              "Занятие с новыми параметрами стоит в журнале класса: в следующий раз откроется одной кнопкой.",
                            )}
                          </p>
                        </div>
                      )}
                      <div className="toolbar">
                        <Button
                          variant="primary"
                          onClick={() =>
                            lesson
                              ? startPlanned({ code: lesson.code, skill: lesson.skill, topic: lesson.topic ?? topic, language: lang })
                              : reset()
                          }
                        >
                          {t(
                            "Келесі сабақты дайындау",
                            "Подготовить следующее занятие",
                          )}
                        </Button>
                        <Button
                          onClick={() => {
                            setCorrecting(true);
                            E("");
                            G("rate");
                          }}
                        >
                          {t("Белгілерді түзету", "Исправить отметки")}
                        </Button>
                      </div>
                    </div>
                    <div className="panel">
                      <h2>{t("Дағды динамикасы", "Динамика навыка")}</h2>
                      <label>
                        {t("Дағды", "Навык")}
                        <select
                          value={graphSkill}
                          onChange={(e) => F(e.target.value as Skill)}
                        >
                          {skills.map((s) => (
                            <option key={s} value={s}>
                              {skillNames[s][lang]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <p>
                        {t(
                          "Өздігінен орындалған тапсырмалар",
                          "Самостоятельно выполненные задания",
                        )}
                      </p>
                      {result.points.some((p) => p.skill === graphSkill) ? (
                        <>
                          <div className="chart">
                            <ResponsiveContainer width="100%" height={180}>
                              <BarChart
                                data={result.points
                                  .filter((p) => p.skill === graphSkill)
                                  .map((p, n) => ({
                                    ...p,
                                    // Lessons of this skill counted 1, 2, 3… (the internal sequence is shared by all skills).
                                    label: t("Сабақ ", "Занятие ") + (n + 1),
                                    pct: Math.round((100 * p.alone) / p.total),
                                  }))}
                                margin={{ top: 24, right: 8, bottom: 0, left: 0 }}
                                barCategoryGap="30%"
                              >
                                <CartesianGrid
                                  strokeDasharray="3 3"
                                  vertical={false}
                                />
                                <XAxis
                                  dataKey="label"
                                  type="category"
                                  interval={0}
                                  padding={{ left: 0, right: 0 }}
                                />
                                <YAxis domain={[0, 100]} unit="%" width={48} />
                                <Tooltip />
                                <Bar
                                  name={t("Өздігінен, %", "Самостоятельно, %")}
                                  dataKey="pct"
                                  fill="#397460"
                                  radius={[5, 5, 0, 0]}
                                  maxBarSize={56}
                                  minPointSize={4}
                                  isAnimationActive={false}
                                >
                                  <LabelList
                                    dataKey="pct"
                                    position="top"
                                    formatter={(v: unknown) => `${v}%`}
                                    fill="#294a36"
                                    fontWeight={700}
                                  />
                                </Bar>
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                          <ul>
                            {result.points
                              .filter((p) => p.skill === graphSkill)
                              .map((p, n) => (
                                <li key={p.sequence}>
                                  {t("Сабақ", "Занятие")} {n + 1} ·{" "}
                                  {p.alone} / {p.total}
                                </li>
                              ))}
                          </ul>
                          <Button
                            onClick={() => {
                              // Pilot log: only the anonymous code, skill and counts — no names, no answers.
                              const rows = [
                                ["student", "skill", "lesson", "independent", "tasks", "independent_pct"],
                                ...result.points.map((p) => [
                                  code,
                                  p.skill,
                                  String(p.sequence),
                                  String(p.alone),
                                  String(p.total),
                                  String(Math.round((100 * p.alone) / p.total)),
                                ]),
                              ];
                              // Semicolons: Excel with a Russian or Kazakh locale splits columns on ";".
                              const blob = new Blob(["\ufeff" + rows.map((r) => r.join(";")).join("\r\n")], {
                                type: "text/csv;charset=utf-8",
                              });
                              const a = document.createElement("a");
                              a.href = URL.createObjectURL(blob);
                              a.download = `qadam-${code}-dynamics.csv`;
                              a.click();
                              setTimeout(() => URL.revokeObjectURL(a.href), 2000);
                            }}
                          >
                            {t("Пилот үшін CSV жүктеу", "Скачать CSV для пилота")}
                          </Button>
                        </>
                      ) : (
                        <p>
                          {t(
                            "Бұл дағды бойынша сабақ әлі жоқ.",
                            "По этому навыку занятий пока нет.",
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                  <aside className="panel parentCard">
                    <span className="icon lavender">
                      <Home />
                    </span>
                    <h2>{t("Ата-анаға", "Родителю")}</h2>
                    <p>{result.card.summary[lang]}</p>
                    <h3>{t("Үйге тапсырма", "Дома")}</h3>
                    <p>
                      {result.card.icon && (
                        <span className="card-icon-inline" aria-hidden="true">
                          {result.card.icon}{" "}
                        </span>
                      )}
                      {result.card.home[lang]}
                    </p>
                    {result.card.ifHard && (
                      <p className="if-hard">{result.card.ifHard[lang]}</p>
                    )}
                    {link.startsWith("file:") && (
                      <p className="small">
                        {t(
                          "QR-кодта жаттығудың мәтіні бар.",
                          "В QR-коде текст упражнения для телефона.",
                        )}
                      </p>
                    )}
                    {qr && (
                      <img
                        src={qr}
                        alt={t("Карточканың QR-коды", "QR-код карточки")}
                        width={172}
                        height={172}
                      />
                    )}
                    {link && (
                      <a
                        className="btn secondary"
                        href={link}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t("Карточканы ашу", "Открыть карточку")}
                      </a>
                    )}
                    {link && (
                      // 2.2: in the survey six of seven parents said the teacher writes to them in WhatsApp.
                      <a
                        className="btn secondary"
                        href={
                          "https://wa.me/?text=" +
                          encodeURIComponent(
                            [
                              t("Бүгін сабақта: ", "Сегодня на занятии: ") + result.card.summary[lang],
                              t("Үйде: ", "Дома: ") + result.card.home[lang],
                              result.card.ifHard?.[lang] ?? "",
                              link.startsWith("file:") ? "" : link,
                            ]
                              .filter(Boolean)
                              .join("\n"),
                          )
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        <MessageCircle aria-hidden="true" />
                        {t("WhatsApp-қа жіберу", "Отправить в WhatsApp")}
                      </a>
                    )}
                    {link && !link.startsWith("file:") && (
                      <label>
                        {t("Карточка сілтемесі", "Ссылка на карточку")}
                        <input
                          readOnly
                          value={link}
                          onFocus={(e) => e.target.select()}
                        />
                      </label>
                    )}
                  </aside>
                </div>
              </>
            )}
          </>
        )}
        {error && error !== "topic" && (
          <p role="alert" className="notice">
            {msg}
          </p>
        )}
      </main>
    </div>
  );
}
