import type { Skill } from "../src/lib/adaptation/types";
export interface Case {
  lang: "kk" | "ru";
  topic: string;
  input: Skill;
  wanted: Skill;
  evidence: string[];
  // Must not appear anywhere in the shown lesson.
  forbid?: string[];
}
export const cases: Case[] = [
  {
    lang: "kk",
    topic: "Ана тілі: Менің отбасым. Әке, шеше, бала.",
    input: "COUNT",
    wanted: "READ",
    evidence: ["әке", "шеше", "бала"],
  },
  {
    lang: "kk",
    topic: "Қосу: 2 + 3",
    input: "COUNT",
    wanted: "ADD",
    evidence: ["🍎🍎 + 🍎🍎🍎"],
  },
  {
    lang: "kk",
    topic: "Жемістер мен көкөністер",
    input: "COUNT",
    wanted: "CLASSIFY",
    evidence: ["жеміс", "көкөніс", "сәбіз"],
  },
  {
    lang: "kk",
    topic: "Алмаларды 10-ға дейін санау",
    input: "COUNT",
    wanted: "COUNT",
    evidence: ["🍎".repeat(10)],
  },
  {
    lang: "kk",
    topic: "Жануарлар: мысықты және қоянды сипаттау",
    input: "READ",
    wanted: "READ",
    evidence: ["мысық", "қоян"],
  },
  {
    lang: "kk",
    topic: "Мектеп: кітаптар мен дәптерлер",
    input: "READ",
    wanted: "READ",
    evidence: ["кітап", "дәптер"],
  },
  {
    lang: "kk",
    topic: "Түстер: қызыл және сары",
    input: "READ",
    wanted: "READ",
    evidence: ["қызыл", "сары"],
  },
  {
    lang: "kk",
    topic: "Киімдерді топтастыр",
    input: "CLASSIFY",
    wanted: "CLASSIFY",
    evidence: ["киім", "жейде"],
  },
  {
    lang: "kk",
    topic: "Көлік: автобустар мен ұшақтар",
    input: "READ",
    wanted: "READ",
    evidence: ["автобус", "ұшақ"],
  },
  {
    lang: "kk",
    topic: "Жыл мезгілдері: қыс пен жаз",
    input: "READ",
    wanted: "READ",
    // 1.2 stage 1-FIX added the seasons group; this topic is now recognised.
    evidence: ["қыс", "жаз"],
  },
  {
    lang: "ru",
    topic: "Моя семья: о папе и бабушке",
    input: "READ",
    wanted: "READ",
    evidence: ["папа", "бабушка"],
  },
  {
    lang: "ru",
    topic: "Сложение: 4 + 6",
    input: "COUNT",
    wanted: "ADD",
    evidence: ["🍎🍎🍎🍎 + 🍎🍎🍎🍎🍎🍎"],
  },
  {
    lang: "ru",
    topic: "Группировка: фрукты и овощи",
    input: "CLASSIFY",
    wanted: "CLASSIFY",
    evidence: ["фрукты", "овощи", "морковь"],
  },
  {
    lang: "ru",
    topic: "Счёт карандашей до 8",
    input: "COUNT",
    wanted: "COUNT",
    evidence: ["✏️".repeat(8)],
  },
  {
    lang: "ru",
    topic: "Домашние животные: коровы и козы",
    input: "READ",
    wanted: "READ",
    evidence: ["корова", "коза"],
  },
  {
    lang: "ru",
    topic: "Читаем названия цветов: синий, белый",
    input: "READ",
    wanted: "READ",
    evidence: ["синий", "белый"],
  },
  {
    lang: "ru",
    topic: "Зимняя одежда: шарфы и шапки",
    input: "READ",
    wanted: "READ",
    evidence: ["шарф"],
  },
  {
    lang: "ru",
    topic: "Школьные вещи: книги и тетради",
    input: "READ",
    wanted: "READ",
    evidence: ["книга", "тетрадь"],
  },
  {
    lang: "ru",
    topic: "Транспорт: поезд и автобус",
    input: "READ",
    wanted: "READ",
    evidence: ["поезд", "автобус"],
  },
  {
    lang: "ru",
    topic: "Дни недели: понедельник и вторник",
    input: "READ",
    wanted: "READ",
    evidence: [],
  },
  // Five topics on which the jury found confident errors (stage 1-FIX).
  {
    lang: "kk",
    topic: "Апам мен атам ауылда тұрады",
    input: "READ",
    wanted: "READ",
    evidence: ["апа", "ата"],
    forbid: ["әпке"],
  },
  {
    lang: "kk",
    topic: "Балаларға арналған ойыншықтар: доп, қуыршақ",
    input: "READ",
    wanted: "READ",
    evidence: ["доп", "қуыршақ"],
    forbid: ["бала"],
  },
  {
    lang: "kk",
    topic: "Шарларды 7-ге дейін санау",
    input: "COUNT",
    wanted: "COUNT",
    evidence: ["🎈🎈🎈🎈🎈🎈🎈"],
    forbid: ["🍎"],
  },
  {
    lang: "kk",
    topic: "Есептер: 3 алма қосу 4 алма",
    input: "COUNT",
    wanted: "ADD",
    evidence: ["3+4", "🍎🍎🍎 + 🍎🍎🍎🍎"],
  },
  {
    lang: "kk",
    topic: "Жабайы және үй жануарлары",
    input: "CLASSIFY",
    wanted: "CLASSIFY",
    evidence: ["жабайы аңдар", "үй жануарлары"],
    forbid: ["кітап", "мектеп"],
  },
];
