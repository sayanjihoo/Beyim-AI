"use client";
import { useEffect, useRef, useState } from "react";
import { Volume2, Eye, Lightbulb, Check, ChevronLeft } from "lucide-react";
import { Button } from "./ui/button";
import { CountingBoard, countingObjects, rowsOfFive } from "./CountingBoard";
import { formatNames, type Lang } from "../lib/lesson/material";
import type { LessonView, Check as Result } from "../lib/lesson/session";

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
  onDone: (checks: Result[]) => void;
  onBack: () => void;
}) {
  // Service result per task: correct on the first try and attempts. Never the answer itself.
  const checks = useRef<Result[]>(
    lesson.material.tasks.map(() => ({ firstTry: null, attempts: 0 })),
  );
  const [feedback, setFeedback] = useState<"" | "right" | "again">("");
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
    setFeedback("");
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
  const plain = (x: string) =>
    x.normalize("NFC").toLowerCase().replaceAll("ё", "е").replace(/[^\p{L}\p{N}]+/gu, "");
  function answer(value: string, exact: boolean) {
    setResponse(value);
    const goal = task.answer[lang];
    // Pictures cannot be typed: a written answer is checked only against letters or digits.
    if (!exact && !plain(goal)) return;
    const right = exact ? value === goal : plain(value) === plain(goal);
    const c = checks.current[i];
    c.attempts++;
    if (c.attempts === 1) c.firstTry = right;
    setFeedback(right ? "right" : "again");
    if (right) chime(quiet);
    else setHint(true);
  }
  const selectable = task.options.length > 0;
  const groups =
    lesson.skill !== "CLASSIFY"
      ? []
      : selectable
        ? task.options.map((o) => o[lang])
        : task.visual[lang].includes("·")
          ? task.visual[lang].split("·")[1].split("/")
          : task.hint[lang].split(/ \/ |\n/u);
  const item =
    lesson.skill === "CLASSIFY" ? task.visual[lang].split("·")[0] : "";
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
        {lesson.skill === "CLASSIFY" ? (
          <div className="classify">
            <div className="itemcard">{item}</div>
            {lesson.variant?.startsWith("group-") && !selectable && (
              <p className="lines caption">
                {t("Топтар", "Группы")}: {task.hint[lang]}
              </p>
            )}
            <div className="groupcards">
              {groups.map((g) =>
                selectable ? (
                  <button
                    type="button"
                    className="groupcard"
                    key={g}
                    aria-pressed={response === g}
                    onClick={() => answer(g, true)}
                  >
                    {g}
                    {response === g && <Check aria-hidden="true" />}
                  </button>
                ) : (
                  <div className="groupcard" key={g}>
                    {g}
                  </div>
                ),
              )}
            </div>
          </div>
        ) : objects.length ? (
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
        {selectable && lesson.skill !== "CLASSIFY" ? (
          <div className="answers">
            {task.options.map((o) => (
              <Button
                key={o[lang]}
                aria-pressed={response === o[lang]}
                onClick={() => answer(o[lang], true)}
              >
                {o[lang]}
                {response === o[lang] && <Check />}
              </Button>
            ))}
          </div>
        ) : task.format === "WRITE" ? (
          <form
            className="write"
            onSubmit={(e) => {
              e.preventDefault();
              answer(response, false);
            }}
          >
            <input
              aria-label={t("Жауап", "Ответ")}
              value={response}
              onChange={(e) => {
                setResponse(e.target.value);
                setFeedback("");
              }}
              maxLength={100}
            />
            <Button disabled={!response.trim()}>{t("Тексеру", "Проверить")}</Button>
          </form>
        ) : null}
        {feedback === "right" && (
          <p role="status" className="feedback ok">
            <Check aria-hidden="true" />
            {t("Жарайсың!", "Молодец!")}
          </p>
        )}
        {feedback === "again" && (
          <p role="status" className="feedback again">
            {t("Тағы қарайық.", "Давай посмотрим ещё раз.")}
          </p>
        )}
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
            i + 1 === lesson.material.tasks.length
              ? onDone(checks.current.map((c) => ({ ...c })))
              : setI(i + 1)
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

// A short, soft two-note chime; silent for profiles with quiet sound.
function chime(quiet: boolean) {
  if (quiet || typeof window === "undefined") return;
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [523, 659].forEach((f, k) => {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + k * 0.15);
      g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + k * 0.15 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + k * 0.15 + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + k * 0.15);
      o.stop(ctx.currentTime + k * 0.15 + 0.32);
    });
    setTimeout(() => void ctx.close(), 800);
  } catch {}
}
