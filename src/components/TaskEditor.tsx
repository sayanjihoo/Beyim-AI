"use client";
import { useState } from "react";
import { Button } from "./ui/button";
import { teacherProblem, type Lang, type Material } from "../lib/lesson/material";

type Task = Material["tasks"][number];
// Edits the text of one task in both languages. The parent validates and saves.
export function TaskEditor({
  task,
  index,
  lang,
  problems,
  busy,
  onSave,
  onCancel,
}: {
  task: Task;
  index: number;
  lang: Lang;
  problems: string[];
  busy: boolean;
  onSave: (t: Task) => void;
  onCancel: () => void;
}) {
  const [draft, set] = useState<Task>(() => structuredClone(task));
  const t = (kk: string, ru: string) => (lang === "kk" ? kk : ru);
  const field = (
    label: string,
    get: (d: Task) => { kk: string; ru: string },
    key: string,
  ) => (
    <fieldset className="edit-field" key={key}>
      <legend>{label}</legend>
      {(["kk", "ru"] as const).map((l) => (
        <label key={l}>
          {l === "kk" ? "Қаз" : "Рус"}
          <input
            value={get(draft)[l]}
            maxLength={220}
            onChange={(e) =>
              set((d) => {
                const next = structuredClone(d);
                get(next)[l] = e.target.value;
                return next;
              })
            }
          />
        </label>
      ))}
    </fieldset>
  );
  return (
    <form
      className="task-editor"
      aria-label={t("Тапсырманы өңдеу", "Редактирование задания") + " " + (index + 1)}
      onSubmit={(e) => {
        e.preventDefault();
        onSave(draft);
      }}
    >
      {draft.steps.map((_, i) =>
        field(t("Қадам", "Шаг") + " " + (i + 1), (d) => d.steps[i], "s" + i),
      )}
      {field(t("Көрнекі бөлігі", "Наглядная часть"), (d) => d.visual, "v")}
      {draft.options.map((_, i) =>
        field(t("Нұсқа", "Вариант") + " " + (i + 1), (d) => d.options[i], "o" + i),
      )}
      {field(t("Дұрыс жауап", "Правильный ответ"), (d) => d.answer, "a")}
      {field(t("Көмек", "Подсказка"), (d) => d.hint, "h")}
      {problems.length > 0 && (
        <div role="alert" className="notice">
          <strong>{t("Тексеруден өтпеді", "Проверка не пройдена")}</strong>
          <ul>
            {problems.map((p) => (
              <li key={p}>{teacherProblem(p, lang)}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="toolbar">
        <Button variant="primary" disabled={busy}>
          {t("Тексеріп сақтау", "Проверить и сохранить")}
        </Button>
        <Button type="button" variant="plain" onClick={onCancel}>
          {t("Болдырмау", "Отмена")}
        </Button>
      </div>
    </form>
  );
}
