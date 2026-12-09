"use client";
import { useState } from "react";
import { Sprout, Printer, Home, BookOpen } from "lucide-react";
import { Button } from "./ui/button";
import type { Card } from "../lib/lesson/session";
import type { Lang } from "../lib/lesson/material";
export function Parent({
  card,
  initial = "kk",
  token = "",
}: {
  card: Card;
  initial?: Lang;
  /** 2.3: code of the lesson; the parent's answer goes back to the teacher with it. */
  token?: string;
}) {
  const [l, set] = useState<Lang>(initial);
  return (
    <main lang={l} className="parent">
      <div className="topline">
        <b className="brand">
          <Sprout /> Қадам AI
        </b>
        <Button onClick={() => set(l === "kk" ? "ru" : "kk")}>
          {l === "kk" ? "Русский" : "Қазақша"}
        </Button>
      </div>
      <h1>{l === "kk" ? "Үйде бірге орындаймыз" : "Занятие дома"}</h1>
      <div className="panel">
        <BookOpen />
        <h2>{l === "kk" ? "Бүгінгі сабақ" : "Сегодня на занятии"}</h2>
        <p>{card.summary[l]}</p>
      </div>
      <div className="panel mint">
        <Home />
        <h2>{l === "kk" ? "Үйге бір тапсырма" : "Одно упражнение дома"}</h2>
        {card.icon && (
          <div className="card-icon" aria-hidden="true">
            {card.icon}
          </div>
        )}
        <p className="home-task">{card.home[l]}</p>
        {card.ifHard && <p className="if-hard">{card.ifHard[l]}</p>}
      </div>
      {/^[0-9A-F]{6}$/.test(token) && (
        <div className="panel homereply">
          <h2>{l === "kk" ? "Үйде қалай болды?" : "Как получилось дома?"}</h2>
          <p className="small">
            {l === "kk"
              ? "Батырманы басыңыз — WhatsApp ашылады. Мұғалімді таңдап, жіберіңіз. Хабарламада баланың аты жоқ."
              : "Нажмите кнопку — откроется WhatsApp. Выберите педагога и отправьте. Имени ребёнка в сообщении нет."}
          </p>
          <div className="toolbar">
            <a
              className="btn primary"
              href={
                "https://wa.me/?text=" +
                encodeURIComponent(
                  (l === "kk" ? "Қадам · үй жаттығуы: шықты ✅ · " : "Қадам · упражнение дома: получилось ✅ · ") + "H-" + token,
                )
              }
              target="_blank"
              rel="noreferrer"
            >
              {l === "kk" ? "✅ Шықты" : "✅ Получилось"}
            </a>
            <a
              className="btn secondary"
              href={
                "https://wa.me/?text=" +
                encodeURIComponent(
                  (l === "kk" ? "Қадам · үй жаттығуы: қиын болды ⚠️ · " : "Қадам · упражнение дома: было трудно ⚠️ · ") + "H-" + token,
                )
              }
              target="_blank"
              rel="noreferrer"
            >
              {l === "kk" ? "⚠️ Қиын болды" : "⚠️ Было трудно"}
            </a>
          </div>
        </div>
      )}
      <Button onClick={() => print()}>
        <Printer />
        {l === "kk" ? "Басып шығару" : "Распечатать"}
      </Button>
    </main>
  );
}
