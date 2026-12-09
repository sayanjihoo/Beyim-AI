"use client";
import { useState } from "react";
import { Plus, PencilLine, Trash2, Play, ShieldCheck, Sparkles, NotebookText, MessageCircle, UserRoundPlus } from "lucide-react";
import { Journal } from "./Journal";
import { recordHome, classSummary } from "../lib/client";
import { roles, type Teacher } from "../lib/teacher";
import { Button } from "./ui/button";
import type { Profile } from "../lib/adaptation/types";
import type { Lang } from "../lib/lesson/material";
import { skillNames } from "../lib/lesson/material";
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

function Trend({ values, lang }: { values: number[]; lang: Lang }) {
  const t = T(lang);
  if (!values.length) return <p className="small">{t("Сабақ әлі жоқ", "Занятий пока нет")}</p>;
  const last = values.slice(-6);
  return (
    <div className="trend" role="img" aria-label={t("Өздігінен орындалғаны, %: ", "Самостоятельно, %: ") + last.join(", ")}>
      {last.map((v, i) => (
        <span key={i} style={{ height: Math.max(6, v * 0.44) + "px" }} title={v + "%"} />
      ))}
      <b>{last.at(-1)}%</b>
    </div>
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
}: {
  lang: Lang;
  students: Profile[];
  stats: Record<string, StudentStats>;
  onOpen: (p: Profile) => void;
  onChanged: () => void;
  startNew?: boolean;
  teacher?: Teacher | null;
  onRegister?: () => void;
}) {
  const t = T(lang);
  const [editing, setEditing] = useState<Profile | "new" | null>(startNew ? "new" : null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [journalOf, setJournalOf] = useState<Profile | null>(null);
  const own = students.filter((s) => !isDemo(s.code));
  if (journalOf)
    return <Journal student={journalOf} lang={lang} onBack={() => setJournalOf(null)} />;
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
      {own.length > 0 && <ClassBoard lang={lang} students={students} onOpen={onOpen} />}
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
      <h2 className="demotitle">{t("Демо-оқушылар", "Демо-ученики")}</h2>
      <ul className="studentgrid">{demo.map(card)}</ul>
    </section>
  );
}

/** 2.5: the class at a glance — what happened this week and who needs a lesson next. */
function ClassBoard({ lang, students, onOpen }: { lang: Lang; students: Profile[]; onOpen: (p: Profile) => void }) {
  const t = T(lang);
  const c = classSummary();
  const due = c.due.map((code) => students.find((s) => s.code === code)).filter((s): s is Profile => !!s);
  const tiles: [number, string, string][] = [
    [c.codes.length, t("оқушы", "учеников"), ""],
    [c.lessonsWeek, t("сабақ осы аптада", "занятий за неделю"), ""],
    [c.homeWeek, t("үйден жауап", "ответов из дома"), c.waitingHome ? t("күтуде: ", "ждём: ") + c.waitingHome : ""],
    [c.growing.length, t("оқушы өсіп келеді", "учеников растут"), c.growing.slice(0, 3).join(", ")],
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
        placeholder="Қадам · үй жаттығуы: шықты ✅ · H-1A2B3C"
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
