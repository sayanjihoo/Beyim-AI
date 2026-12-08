"use client";
import { useEffect, useRef, useState } from "react";
import { Volume2, Eye, Lightbulb, Check, ChevronLeft } from "lucide-react";
import { Button } from "./ui/button";
import { CountingBoard, countingObjects, rowsOfFive } from "./CountingBoard";
import { formatNames, type Lang } from "../lib/lesson/material";
import type { LessonView } from "../lib/lesson/session";

export function Child({
  lesson,
  lang,
  offline,
  quiet,
  onDone,
  onBack,
}: {
  lesson: LessonView;
  lang: Lang;
  offline: boolean;
  quiet: boolean;
  onDone: () => void;
  onBack: () => void;
}) {
  const [i, setI] = useState(0),
    [hint, setHint] = useState(false),
    [response, setResponse] = useState(""),
    [message, setMessage] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const audio = useRef<HTMLAudioElement | null>(null),
    serial = useRef(0);
  const t = (kk: string, ru: string) => (lang === "kk" ? kk : ru);
  const task = lesson.material.tasks[i],
    text = task.steps.map((s) => s[lang]).join(" ");
  const strip =
    lesson.skill === "COUNT" ? countingObjects(task.visual[lang]) : [];
  const objects = lesson.params.usePictograms ? strip : [];
  useEffect(() => {
    heading.current?.focus();
    setHint(false);
    setResponse("");
    setMessage("");
    return () => {
      serial.current++;
      window.speechSynthesis?.cancel();
      if (audio.current) {
        audio.current.pause();
        URL.revokeObjectURL(audio.current.src);
        audio.current = null;
      }
    };
  }, [i, lang]);
  async function speak() {
    const request = ++serial.current;
    window.speechSynthesis?.cancel();
    audio.current?.pause();
    const v = window.speechSynthesis
      ?.getVoices()
      .find((v) => v.lang.toLowerCase().startsWith(lang));
    async function fallback() {
      if (request !== serial.current) return;
      try {
        if (offline) throw Error();
        const r = await fetch("/api/speech", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: lesson.id, index: i, language: lang }),
        });
        if (!r.ok) throw Error();
        const blob = await r.blob();
        if (request !== serial.current) return;
        if (audio.current) URL.revokeObjectURL(audio.current.src);
        audio.current = new Audio(URL.createObjectURL(blob));
        audio.current.volume = quiet ? 0.4 : 0.75;
        await audio.current.play();
      } catch {
        if (request === serial.current)
          setMessage(t("Дауыстап оқып беріңіз.", "Прочитайте задание вслух."));
      }
    }
    if (!v) {
      await fallback();
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.voice = v;
    u.lang = v.lang;
    u.volume = quiet ? 0.4 : 0.75;
    u.rate = 0.85;
    u.onerror = () => void fallback();
    window.speechSynthesis.speak(u);
  }
  return (
    <section className="child">
      <div className="topline">
        <Button onClick={onBack}>
          <ChevronLeft />
          {t("Сабаққа", "К уроку")}
        </Button>
        <span>
          {i + 1} / {lesson.material.tasks.length}
        </span>
      </div>
      <div
        className="childbox"
        style={{ fontSize: lesson.params.fontScale + "rem" }}
      >
        <div className="childformat">
          {lesson.params.usePictograms && <Eye />}
          {formatNames[task.format][lang]}
        </div>
        <h1 ref={heading} tabIndex={-1}>
          {task.steps[0][lang]}
        </h1>
        {task.steps.slice(1).map((s, j) => (
          <p key={j}>{s[lang]}</p>
        ))}
        {objects.length ? (
          <CountingBoard
            key={lesson.id + ":" + i}
            objects={objects}
            lang={lang}
          />
        ) : strip.length > 5 ? (
          <div className="visual visual-rows">
            {rowsOfFive(strip).map((row, r) => (
              <span key={r}>{row.join("")}</span>
            ))}
          </div>
        ) : (
          <div className="visual">{task.visual[lang]}</div>
        )}
        {lesson.skill==="CLASSIFY" && lesson.variant?.startsWith("group-") && task.options.length===0 && (
          <p className="lines">{t("Топтар","Группы")}: {task.hint[lang]}</p>
        )}
        {task.options.length > 0 ? (
          <div className="answers">
            {task.options.map((o) => (
              <Button
                key={o[lang]}
                aria-pressed={response === o[lang]}
                onClick={() => setResponse(o[lang])}
              >
                {o[lang]}
                {response === o[lang] && <Check />}
              </Button>
            ))}
          </div>
        ) : task.format === "WRITE" ? (
          <input
            aria-label={t("Жауап", "Ответ")}
            value={response}
            onChange={(e) => setResponse(e.target.value)}
            maxLength={100}
          />
        ) : null}
        <div className="childtools">
          <Button onClick={speak}>
            <Volume2 />
            {t("Тыңдау", "Послушать")}
          </Button>
          {lesson.params.hintLevel < 2 && (
            <Button aria-expanded={hint} onClick={() => setHint(!hint)}>
              <Lightbulb />
              {lesson.params.hintLevel === 1
                ? t("Көмек керек пе?", "Нужна подсказка?")
                : t("Көмек", "Помощь")}
            </Button>
          )}
        </div>
        {(hint || lesson.params.hintLevel === 2) && (
          <p className="notice lines">{task.hint[lang]}</p>
        )}
        {message && <p role="status">{message}</p>}
        <Button
          variant="primary"
          onClick={() =>
            i + 1 === lesson.material.tasks.length ? onDone() : setI(i + 1)
          }
        >
          {i + 1 === lesson.material.tasks.length
            ? t("Аяқтау", "Завершить")
            : t("Келесі", "Дальше")}
        </Button>
      </div>
    </section>
  );
}
