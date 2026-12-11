"use client";
// 2.3: the student's journal on this device. Survey 9.12: four of six teachers keep lesson
// results on paper ("Папкадағы қағаздарға толтырамын"); this page replaces that folder.
import { useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "./ui/button";
import type { Profile } from "../lib/adaptation/types";
import { skillNames, marksNames, type Lang } from "../lib/lesson/material";
import { journal, setNote, type JournalEntry } from "../lib/client";

const T = (lang: Lang) => (kk: string, ru: string) => (lang === "kk" ? kk : ru);
// The teacher's own calendar day (an ISO time is UTC: 01:00 in Almaty would show the day before).
export const day = (iso: string) => {
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, "0");
  return two(d.getDate()) + "." + two(d.getMonth() + 1) + "." + d.getFullYear();
};

function Note({ entry, lang, onSaved }: { entry: JournalEntry; lang: Lang; onSaved: () => void }) {
  const t = T(lang);
  const [text, setText] = useState(entry.note ?? "");
  const [status, setStatus] = useState<"" | "saved" | "unsafe">("");
  const id = "note-" + entry.id;
  return (
    <form
      className="note"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          setNote(entry.id!, text);
          setStatus("saved");
          onSaved();
        } catch (err) {
          setStatus((err as Error).message === "unsafe" ? "unsafe" : "");
        }
      }}
    >
      <label htmlFor={id}>{t("Педагог жазбасы", "Заметка педагога")}</label>
      <textarea
        id={id}
        rows={2}
        maxLength={300}
        value={text}
        placeholder={t(
          "Мысалы: санағанда саусағымен көрсетті. Аты-жөнін, диагнозын жазбаңыз.",
          "Например: при счёте показывал пальцем. Без имени и диагноза.",
        )}
        onChange={(e) => {
          setText(e.target.value);
          setStatus("");
        }}
      />
      <div className="toolbar">
        <Button disabled={text.trim() === (entry.note ?? "")}>{t("Жазбаны сақтау", "Сохранить заметку")}</Button>
        {status === "saved" && (
          <span role="status" className="small">
            {t("Сақталды", "Сохранено")}
          </span>
        )}
      </div>
      {status === "unsafe" && (
        <p role="alert" className="small">
          {t(
            "Жазбада диагноз, дәрі, телефон не сілтеме болмауы керек. Тек сабақтағы бақылау.",
            "В заметке не должно быть диагнозов, лекарств, телефонов и ссылок. Только наблюдение на занятии.",
          )}
        </p>
      )}
    </form>
  );
}

export function Journal({ student, lang, onBack }: { student: Profile; lang: Lang; onBack: () => void }) {
  const t = T(lang);
  const [version, setVersion] = useState(0);
  const entries = journal(student.code);
  void version;
  const count = (e: JournalEntry) =>
    (["ALONE", "WITH_HINT", "UNCOMPLETED"] as const)
      .map((o) => [o, e.marks.filter((m) => m === o).length] as const)
      .filter(([, n]) => n > 0);
  return (
    <section aria-labelledby="journal-title" className="journal">
      <div className="toolbar noprint">
        <Button onClick={onBack}>
          <ArrowLeft aria-hidden="true" />
          {t("Оқушыларға", "К ученикам")}
        </Button>
        <Button onClick={() => print()}>
          <Printer aria-hidden="true" />
          {t("Басып шығару / PDF", "Печать / PDF")}
        </Button>
      </div>
      <div className="heading">
        <h1 id="journal-title" tabIndex={-1}>
          {t("Журнал", "Журнал")} · {t("Оқушы", "Ученик")} {student.code}
        </h1>
        <p>
          {t(
            "Барлық сабақ, белгі, өзгеріс, үйден жауап және жазбаларыңыз бір жерде. Тек осы құрылғыда сақталады.",
            "Все занятия, отметки, изменения, ответы из дома и ваши заметки в одном месте. Хранится только на этом устройстве.",
          )}
        </p>
      </div>
      {!entries.length ? (
        <p className="emptyhint">{t("Әзірге сабақ жоқ.", "Занятий пока нет.")}</p>
      ) : (
        <ol className="journal-list">
          {entries.map((e) => (
            <li key={e.id ?? "h" + e.sequence} className="panel">
              <h2>
                {e.createdAt ? day(e.createdAt) : t("Демо-тарих", "Демо-история")} · {skillNames[e.skill][lang]}
              </h2>
              {e.topic && <p className="small">{t("Тақырып", "Тема")}: {e.topic}</p>}
              <p>
                <b>{t("Белгілер", "Отметки")}:</b>{" "}
                {e.marks.length
                  ? count(e)
                      .map(([o, n]) => marksNames[o][lang] + " — " + n)
                      .join(" · ")
                  : t("әлі қойылмаған", "ещё не поставлены")}
              </p>
              {e.decisions.map((d, i) => (
                <p key={i} className={d.vetoed || d.learned ? "small vetoed" : "small"}>
                  {d.learned
                    ? t("↺ Педагогтан үйренді, өзгертілмеді: ", "↺ Выучено у педагога, не изменено: ")
                    : d.vetoed
                      ? t("✗ Қабылданбады: ", "✗ Не принято: ")
                      : t("✓ Қабылданды: ", "✓ Принято: ")}
                  {d.explanation[lang]}
                </p>
              ))}
              {e.home && (
                <p>
                  <b>{t("Үйден", "Из дома")}:</b>{" "}
                  {e.home.outcome === "DONE"
                    ? t("✅ шықты", "✅ получилось")
                    : t("⚠️ қиын болды", "⚠️ было трудно")}{" "}
                  <span className="small">({day(e.home.at)})</span>
                </p>
              )}
              {e.id && e.marks.length > 0 ? (
                <Note entry={e} lang={lang} onSaved={() => setVersion((v) => v + 1)} />
              ) : null}
              {e.note && (
                <p className="printonly">
                  <b>{t("Педагог жазбасы", "Заметка педагога")}:</b> {e.note}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
