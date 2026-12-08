// Holdout topics written BEFORE the stage "1-FIX" implementation (see git history:
// this file is committed separately and earlier than the code changes).
// They are NOT copied into src/. They describe what a correct offline lesson must show.
//
// Fields
//   lang     — language the expectations are written in
//   input    — skill the teacher selected
//   wanted   — skill the lesson must end up with
//   unknown  — true: the honest answer is "topic not recognised" (no tasks)
//   first    — visuals of the first tasks, in order (READ / CLASSIFY items)
//   contains — strings that must appear somewhere in the shown lesson
//   anyOf    — at least one of these must appear
//   forbid   — must not appear anywhere in the shown lesson
//   notice   — must appear in the teacher notice (e.g. "word is not in the bank")
//   sum      — [a, b, answer] of the first addition task
import type { Skill } from "../src/lib/adaptation/types";

export interface Holdout {
  lang: "kk" | "ru";
  topic: string;
  input: Skill;
  wanted: Skill;
  unknown?: true;
  first?: string[];
  contains?: string[];
  anyOf?: string[];
  forbid?: string[];
  notice?: string;
  sum?: [number, number, number];
}

export const holdout: Holdout[] = [
  // Family: the child sees the teacher's word, not a synonym.
  { lang: "kk", topic: "Менің әжем мен ағам ауылда", input: "READ", wanted: "READ", first: ["әже", "аға"] },
  { lang: "ru", topic: "Мой старший брат и младшая сестра", input: "READ", wanted: "READ", first: ["старший брат", "младшая сестра"] },
  // Toys: a named group wins over an incidental word; no word more than twice.
  { lang: "kk", topic: "Ойыншықтар дүкені: қуыршақ пен доп", input: "READ", wanted: "READ", first: ["қуыршақ", "доп"], forbid: ["бала"] },
  { lang: "ru", topic: "Игрушки: мяч, кукла и пирамидка", input: "READ", wanted: "READ", first: ["мяч", "кукла"] },
  // Counting keeps the named object for the whole lesson.
  { lang: "kk", topic: "Қарындаштарды 6-ға дейін санау", input: "COUNT", wanted: "COUNT", contains: ["✏️✏️✏️✏️✏️✏️"], forbid: ["🍎"] },
  { lang: "ru", topic: "Считаем мячи до 9", input: "COUNT", wanted: "COUNT", contains: ["⚽⚽⚽⚽⚽⚽⚽⚽⚽"], forbid: ["🍎"] },
  { lang: "ru", topic: "Счёт до 7: машинки", input: "COUNT", wanted: "COUNT", contains: ["🚗🚗🚗🚗🚗🚗🚗"], forbid: ["🍎"] },
  // Unknown object: say so to the teacher instead of silently swapping it.
  { lang: "kk", topic: "Жұлдыздарды 5-ке дейін санау", input: "COUNT", wanted: "COUNT", notice: "Жұлдыздарды" },
  // Addition: the teacher's example comes first.
  { lang: "ru", topic: "Сложение: 5 плюс 2", input: "COUNT", wanted: "ADD", sum: [5, 2, 7] },
  { lang: "kk", topic: "Есеп: 1 қоян қосу 3 қоян", input: "COUNT", wanted: "ADD", sum: [1, 3, 4], contains: ["🐇"] },
  { lang: "ru", topic: "Сложи 4 и 3 груши", input: "ADD", wanted: "ADD", sum: [4, 3, 7], contains: ["🍐"] },
  { lang: "ru", topic: "6 + 4 = ?", input: "ADD", wanted: "ADD", sum: [6, 4, 10] },
  // Domestic / wild animals.
  { lang: "kk", topic: "Үй жануарлары: сиыр, қой, ешкі", input: "READ", wanted: "READ", first: ["сиыр", "қой", "ешкі"], forbid: ["қасқыр", "аю", "түлкі"] },
  { lang: "ru", topic: "Дикие животные леса", input: "READ", wanted: "READ", anyOf: ["заяц", "лиса", "медведь", "волк"], forbid: ["кот", "собака", "корова", "коза", "овца", "книга", "конь"] },
  { lang: "ru", topic: "Домашние и дикие звери: сортируем", input: "CLASSIFY", wanted: "CLASSIFY", contains: ["домашние", "дикие"], forbid: ["школа", "книга", "фрукты"] },
  // New grade-1 vocabulary groups.
  { lang: "ru", topic: "Части тела: рука, нога, голова", input: "READ", wanted: "READ", first: ["рука", "нога", "голова"] },
  { lang: "kk", topic: "Жыл мезгілдері: көктем мен күз", input: "READ", wanted: "READ", first: ["көктем", "күз"] },
  { lang: "ru", topic: "Погода: дождь и снег", input: "READ", wanted: "READ", first: ["дождь", "снег"] },
  { lang: "kk", topic: "Мамандықтар: дәрігер мен мұғалім", input: "READ", wanted: "READ", first: ["дәрігер", "мұғалім"] },
  { lang: "ru", topic: "Завтрак: хлеб, молоко и каша", input: "READ", wanted: "READ", first: ["хлеб", "молоко", "каша"] },
  { lang: "kk", topic: "Менің үйім: терезе мен есік", input: "READ", wanted: "READ", first: ["терезе", "есік"] },
  { lang: "kk", topic: "Киімдер мен ойыншықтарды топтастыр", input: "CLASSIFY", wanted: "CLASSIFY", contains: ["киім", "ойыншық"], forbid: ["мектеп", "жеміс"] },
  // Honest "not recognised".
  { lang: "ru", topic: "Геометрические фигуры: круг и квадрат", input: "READ", wanted: "READ", unknown: true },
  { lang: "kk", topic: "Ертегі: Алдар Көсе", input: "READ", wanted: "READ", unknown: true },
  { lang: "ru", topic: "Счёт до 20", input: "COUNT", wanted: "COUNT", unknown: true },
];
