"use client";
import { useEffect, useRef, useState } from "react";
import { Pics, PicOption } from "./Pics";
import { Volume2, Eye, Lightbulb, Check, ChevronLeft, CircleDot, Usb } from "lucide-react";
import {
  serialSupported,
  serialConnected,
  connectSerialButton,
  disconnectSerialButton,
  onSerialPress,
  onSerialState,
} from "../lib/serialButton";
import { Button } from "./ui/button";
import { CountingBoard, countingObjects, rowsOfFive } from "./CountingBoard";
import { formatNames, type Lang } from "../lib/lesson/material";
import type { LessonView, Check as Result, ChildProgress } from "../lib/lesson/session";

// «Бір батырма» (one-button / switch access): the buttons of the task are highlighted
// one after another and the child presses ONE big button (Space, Enter, or a USB switch
// that sends Space) when the right one is highlighted. Stored on this device only.
const SCAN_KEY = "qadam:scan";
const SCAN_STEPS = [1500, 2000, 3000] as const;
function readScan(): { on: boolean; ms: number } {
  try {
    const v = JSON.parse(localStorage.getItem(SCAN_KEY) ?? "null");
    if (v && typeof v.on === "boolean" && SCAN_STEPS.includes(v.ms)) return v;
  } catch {}
  return { on: false, ms: 2000 };
}

export function Child({
  lesson,
  lang,
  offline,
  quiet,
  progress,
  onProgress,
  onDone,
  onBack,
}: {
  lesson: LessonView;
  lang: Lang;
  offline: boolean;
  quiet: boolean;
  progress?: ChildProgress;
  onProgress?: (progress: ChildProgress) => void;
  onDone: (checks: Result[]) => void;
  onBack: () => void;
}) {
  // Service result per task: correct on the first try and attempts. Never the answer itself.
  const checks = useRef<Result[]>(
    progress?.checks.map((c) => ({ ...c })) ??
      lesson.material.tasks.map(() => ({ firstTry: null, attempts: 0 })),
  );
  const [feedback, setFeedback] = useState<"" | "right" | "again">("");
  const [i, setI] = useState(progress?.step ?? 0),
    [hint, setHint] = useState(false),
    [response, setResponse] = useState(""),
    [message, setMessage] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [scan, setScan] = useState<{ on: boolean; ms: number }>({ on: false, ms: 2000 });
  const pos = useRef(-1),
    hold = useRef(false);
  useEffect(() => setScan(readScan()), []);
  const [usb, setUsb] = useState({ supported: false, on: false, error: false });
  useEffect(() => {
    setUsb({ supported: serialSupported(), on: serialConnected(), error: false });
    return onSerialState((on) => setUsb((u) => ({ ...u, on, error: false })));
  }, []);
  function saveScan(next: { on: boolean; ms: number }) {
    setScan(next);
    try {
      localStorage.setItem(SCAN_KEY, JSON.stringify(next));
    } catch {}
  }
  const lastNext = useRef(-1000);
  const audio = useRef<HTMLAudioElement | null>(null),
    serial = useRef(0);
  const t = (kk: string, ru: string) => (lang === "kk" ? kk : ru);
  const task = lesson.material.tasks[i];
  // Life skills: the situation or the known steps are read too, without the pictures,
  // so a child who does not read yet hears what happened ("Сыйлық алды. Ол не сезінеді?").
  const said = (s: string) =>
    s
      .split("\n")
      .map((l) => l.replace(/[\p{Extended_Pictographic}\uFE0F\u200D❓]/gu, "").trim())
      .filter(Boolean)
      .map((l) => (/[.!?]$/.test(l) ? l : l + "."))
      .join(" ");
  const text = [
    ...(lesson.skill === "EMOTION" || lesson.skill === "ROUTINE" ? [said(task.visual[lang])] : []),
    ...task.steps.map((s) => s[lang]),
  ].join(" ");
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
  useEffect(() => {
    if (!scan.on) return;
    pos.current = -1;
    const items = () =>
      Array.from(
        box.current?.querySelectorAll<HTMLButtonElement>("button:not([disabled])") ?? [],
      );
    const tick = () => {
      if (hold.current) {
        hold.current = false;
        return;
      }
      const list = items();
      if (!list.length) return;
      pos.current = (pos.current + 1) % list.length;
      list[pos.current].focus();
    };
    const timer = window.setInterval(tick, scan.ms);
    // 2.4: a press of the Arduino button over USB serial — the same as Space.
    const onSerial = () => {
      const list = items();
      const active = document.activeElement;
      if (active instanceof HTMLButtonElement && list.includes(active)) {
        hold.current = true;
        active.click();
        return;
      }
      tick();
    };
    const onKey = (e: KeyboardEvent) => {
      // 2.4: a presentation clicker sends PageDown / PageUp — it works as the big button too.
      if (e.key === "PageDown" || e.key === "PageUp") {
        e.preventDefault();
        onSerial();
        return;
      }
      if (e.key !== " " && e.key !== "Enter") return;
      const list = items();
      const active = document.activeElement;
      if (active instanceof HTMLButtonElement && list.includes(active)) {
        // The browser clicks the focused button itself; wait one step before moving on.
        hold.current = true;
        return;
      }
      if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return;
      if (active instanceof HTMLButtonElement || active instanceof HTMLSelectElement) return;
      // Nothing highlighted yet: start the scan instead of scrolling the page.
      e.preventDefault();
      tick();
    };
    window.addEventListener("keydown", onKey);
    const off = onSerialPress(onSerial);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("keydown", onKey);
      off();
    };
  }, [scan, i, lang]);
  // A number may be written as a word: «үш», «три» count as 3.
  const words: Record<string, string> = {
    нөл: "0", ноль: "0", бір: "1", один: "1", одна: "1", екі: "2", два: "2", две: "2", үш: "3", три: "3",
    төрт: "4", четыре: "4", бес: "5", пять: "5", алты: "6", шесть: "6", жеті: "7", семь: "7",
    сегіз: "8", восемь: "8", тоғыз: "9", девять: "9", он: "10", десять: "10",
  };
  const flat = (w: string) =>
    w.replace(/[әғқңөұүһі]/g, (c) => ({ ә: "а", ғ: "г", қ: "к", ң: "н", ө: "о", ұ: "у", ү: "у", һ: "х", і: "и" })[c as "ә"]);
  const numbers = Object.fromEntries(Object.entries(words).map(([w, d]) => [flat(w), d]));
  const plain = (x: string) => {
    const p = x.normalize("NFC").toLowerCase().replaceAll("ё", "е").replace(/[^\p{L}\p{N}]+/gu, "");
    // Without a Kazakh keyboard «қол» is typed «кол»: compare without the Kazakh-only letters.
    const n = flat(p);
    return numbers[n] ?? n;
  };
  function answer(value: string, exact: boolean) {
    setResponse(value);
    const goal = task.answer[lang];
    // Pictures cannot be typed: a written answer is checked only against letters or digits.
    if (!exact && !plain(goal)) return;
    // Life skills: a written answer is a whole phrase ("Шалбар ки"); its main word is enough.
    const key = (g: string) =>
      (g.normalize("NFC").toLowerCase().match(/\p{L}{3,}/gu) ?? []).sort((x, y) => y.length - x.length)[0] ?? "";
    const life = lesson.skill === "EMOTION" || lesson.skill === "ROUTINE";
    const right = exact
      ? value === goal
      : plain(value) === plain(goal) || (life && key(goal) !== "" && plain(value).includes(plain(key(goal))));
    const c = checks.current[i];
    c.attempts = Math.min(c.attempts + 1, 50);
    if (c.attempts === 1) c.firstTry = right;
    onProgress?.({ step: i, checks: checks.current.map((item) => ({ ...item })) });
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
    // Chrome loads the voice list lazily: on the first press it can still be empty.
    const synth = window.speechSynthesis;
    if (synth && !synth.getVoices().length)
      await new Promise<void>((done) => {
        const stop = setTimeout(done, 1000);
        synth.addEventListener?.("voiceschanged", () => (clearTimeout(stop), done()), { once: true });
      });
    if (request !== serial.current) return;
    const v = synth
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
        <div className="scanctl">
          <Button
            aria-pressed={scan.on}
            onClick={() => saveScan({ ...scan, on: !scan.on })}
            title={t(
              "Нұсқалар кезекпен белгіленеді, бала бір үлкен батырманы басады",
              "Варианты подсвечиваются по очереди, ребёнок нажимает одну большую кнопку",
            )}
          >
            <CircleDot />
            {t("Бір батырма", "Одна кнопка")}
          </Button>
          {scan.on && (
            <label className="scanspeed">
              {t("Қадам", "Шаг")}
              <select
                value={scan.ms}
                onChange={(e) => saveScan({ ...scan, ms: Number(e.target.value) })}
              >
                {SCAN_STEPS.map((ms) => (
                  <option key={ms} value={ms}>
                    {(ms / 1000).toLocaleString(lang === "kk" ? "kk-KZ" : "ru-RU")} {t("сек", "сек")}
                  </option>
                ))}
              </select>
            </label>
          )}
          {scan.on && usb.supported && (
            <Button
              aria-pressed={usb.on}
              onClick={async () => {
                if (usb.on) return disconnectSerialButton();
                try {
                  await connectSerialButton();
                } catch (e) {
                  // Closing the port chooser is not an error.
                  if ((e as Error).name !== "NotFoundError") setUsb((u) => ({ ...u, error: true }));
                }
              }}
              title={t(
                "Arduino Uno, Nano, Mega немесе Leonardo-дағы үлкен батырма (USB арқылы)",
                "Большая кнопка на Arduino Uno, Nano, Mega или Leonardo (по USB)",
              )}
            >
              <Usb />
              {usb.on ? t("Arduino қосулы", "Arduino подключена") : t("Arduino батырмасы", "Кнопка Arduino")}
            </Button>
          )}
        </div>
        <span>
          {i + 1} / {lesson.material.tasks.length}
        </span>
      </div>
      {usb.error && (
        <p role="alert" className="scanhelp lines">
          {t(
            "Arduino қосылмады. Кабельді тексеріп, қайта басыңыз. Arduino IDE-дегі Serial Monitor жабық болсын.",
            "Arduino не подключилась. Проверьте кабель и нажмите ещё раз. Serial Monitor в Arduino IDE должен быть закрыт.",
          )}
        </p>
      )}
      {scan.on && (
        <p className="scanhelp lines">
          {t(
            "Белгіленген батырманы таңдау үшін бос орын пернесін, Enter немесе сыртқы батырманы басыңыз.",
            "Чтобы выбрать подсвеченную кнопку, нажмите пробел, Enter или внешнюю кнопку.",
          )}
        </p>
      )}
      <div
        ref={box}
        className={"childbox" + (scan.on ? " scanning" : "")}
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
            <div className="itemcard"><PicOption text={item} /></div>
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
                    <Pics text={g} />
                    {response === g && <Check aria-hidden="true" />}
                  </button>
                ) : (
                  <div className="groupcard" key={g}>
                    <Pics text={g} />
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
              <span key={r}>
                <Pics text={row.join("")} big />
              </span>
            ))}
          </div>
        ) : lesson.skill === "ROUTINE" ? (
          <ol className="visual routine" aria-label={t("Қадамдар", "Шаги")}>
            {task.visual[lang].split("\n").map((line, r) =>
              line === "❓" ? (
                <li key={r} className="routine-next" aria-label={t("Келесі қадам?", "Следующий шаг?")}>
                  ❓
                </li>
              ) : (
                <li key={r}>
                  <Pics text={line} />
                </li>
              ),
            )}
          </ol>
        ) : lesson.skill === "EMOTION" ? (
          <div className="visual scene">
            <span className="scene-pic" aria-hidden="true">
              <Pics text={task.visual[lang].split(" ")[0]} big />
            </span>
            <span className="scene-text">{task.visual[lang].split(" ").slice(1).join(" ")}</span>
          </div>
        ) : lesson.skill === "ADD" && task.visual[lang].includes(" + ") ? (
          // Each addend stays one unit when the line wraps, so "4 + 1" never reads as "4 +" / "1".
          <div className="visual sum" role="img" aria-label={task.visual[lang]}>
            {task.visual[lang].split(" + ").map((g, k) => (
              <span key={k} className="sumgroup">
                {k > 0 && <span className="sumplus" aria-hidden="true">+</span>}
                <span className="sumitems">
                  {(countingObjects(g).length ? rowsOfFive(countingObjects(g)) : [[g]]).map((row, r) => (
                    <span key={r}>
                      <Pics text={row.join("")} big />
                    </span>
                  ))}
                </span>
              </span>
            ))}
          </div>
        ) : (
          <div className="visual">
            <Pics text={task.visual[lang]} big />
          </div>
        )}
        {selectable && lesson.skill !== "CLASSIFY" ? (
          <div className="answers">
            {task.options.map((o) => (
              <Button
                key={o[lang]}
                aria-pressed={response === o[lang]}
                onClick={() => answer(o[lang], true)}
              >
                <PicOption text={o[lang]} />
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
          <p className="notice lines">
            <Pics text={task.hint[lang]} big />
          </p>
        )}
        {message && <p role="status">{message}</p>}
        <Button
          variant="primary"
          onClick={(e) => {
            // A double tap (tremor, an impatient finger) must not skip a task: the second click
            // of a double-click, or a real click right after the task changed, is ignored.
            if (e.detail > 1 || (e.isTrusted && e.timeStamp - lastNext.current < 450)) return;
            lastNext.current = e.timeStamp;
            if (i + 1 === lesson.material.tasks.length)
              onDone(checks.current.map((c) => ({ ...c })));
            else {
              onProgress?.({ step: i + 1, checks: checks.current.map((c) => ({ ...c })) });
              setI(i + 1);
            }
          }}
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
