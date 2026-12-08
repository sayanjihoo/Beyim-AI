"use client";
import { useState } from "react";
import { Sprout, Printer, Home, BookOpen } from "lucide-react";
import { Button } from "./ui/button";
import type { Card } from "../lib/lesson/session";
import type { Lang } from "../lib/lesson/material";
export function Parent({
  card,
  initial = "kk",
}: {
  card: Card;
  initial?: Lang;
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
      <Button onClick={() => print()}>
        <Printer />
        {l === "kk" ? "Басып шығару" : "Распечатать"}
      </Button>
    </main>
  );
}
