// Life skills for direction 1 of the case: recognising emotions and following a daily routine.
// Both use the same task format as the other skills, so the validator, the child screen,
// one-button access and the adaptation engine work unchanged.
import { pair, validateMaterial, type Bi, type Material } from "./material";
import { recognize } from "./bank";
import type { AdaptationParams } from "../adaptation/types";

export interface LifeLocal {
  material: Material;
  variant: string;
  notice?: Bi;
}

const schedule = [pair("Қара", "Посмотри"), pair("Орында", "Выполни"), pair("Аяқта", "Заверши")];
const prompts = {
  POINT: pair("Жауапты көрсет.", "Покажи ответ."),
  CHOOSE: pair("Жауапты таңда.", "Выбери ответ."),
  SAY: pair("Жауапты айт.", "Скажи ответ."),
  WRITE: pair("Жауапты жаз.", "Запиши ответ."),
};
const selectable = (p: AdaptationParams) => p.answerFormat === "POINT" || p.answerFormat === "CHOOSE";
/** Easier profiles (short sentences) see fewer options. */
const optionCount = (p: AdaptationParams) => (p.maxSentenceWords <= 3 ? 2 : p.maxSentenceWords <= 4 ? 3 : 4);
const steps = (first: Bi, extra: Bi, p: AdaptationParams): Bi[] => [
  first,
  ...(p.stepsPerTask >= 3 ? [extra] : []),
  ...(p.stepsPerTask >= 2 ? [prompts[p.answerFormat]] : []),
  ...(p.stepsPerTask >= 4 ? [pair("Жауабыңды тексер.", "Проверь свой ответ.")] : []),
];
// Deterministic rotation instead of randomness: the same lesson is reproducible for the parent card.
const rotate = <T,>(xs: T[], n: number) => xs.map((_, i) => xs[(i + n) % xs.length]);

// ---------------- Emotions ----------------
export const emotionKeys = ["joy", "sad", "anger", "fear", "surprise", "calm"] as const;
type Emotion = (typeof emotionKeys)[number];
const emotions: Record<Emotion, { word: Bi; noun: string }> = {
  joy: { word: pair("😊 Қуанады", "😊 Радуется"), noun: "қуаныш" },
  sad: { word: pair("😢 Мұңаяды", "😢 Грустит"), noun: "қайғы" },
  anger: { word: pair("😠 Ашуланады", "😠 Злится"), noun: "ашу" },
  fear: { word: pair("😨 Қорқады", "😨 Боится"), noun: "қорқыныш" },
  surprise: { word: pair("😮 Таң қалады", "😮 Удивляется"), noun: "таңданыс" },
  calm: { word: pair("😌 Тыныш", "😌 Спокоен"), noun: "тыныштық" },
};
// Short situations: at most three words, so they fit the strictest reading profile.
const situations: Record<Emotion, Bi[]> = {
  joy: [pair("🎁 Сыйлық алды.", "🎁 Получил подарок."), pair("🍦 Балмұздақ жеді.", "🍦 Съел мороженое.")],
  sad: [pair("🎈 Шар ұшты.", "🎈 Шарик улетел."), pair("🧸 Ойыншық сынды.", "🧸 Игрушка сломалась.")],
  anger: [pair("🧱 Мұнарасын бұзды.", "🧱 Башню сломали."), pair("🛝 Әткеншегін алды.", "🛝 Отняли качели.")],
  fear: [pair("⛈️ Күн күркіреді.", "⛈️ Гремит гром."), pair("🐕 Ит ырылдады.", "🐕 Собака рычит.")],
  surprise: [pair("🐱 Қораптан мысық!", "🐱 Котёнок выскочил!"), pair("🎆 Кенет салют!", "🎆 Вдруг салют!")],
  calm: [pair("🛁 Жылы ванна.", "🛁 Тёплая ванна."), pair("📖 Ертегі тыңдайды.", "📖 Слушает сказку.")],
};
// Emotions a child could reasonably name for the same situation are never offered together
// (a gift can also surprise, thunder can also startle), unless the teacher asked for exactly them.
const close: Record<Emotion, Emotion[]> = {
  joy: ["surprise", "calm"],
  surprise: ["joy", "fear"],
  calm: ["joy"],
  sad: ["anger"],
  anger: ["sad"],
  fear: ["surprise"],
};
const byNoun = Object.fromEntries(emotionKeys.map((k) => [emotions[k].noun, k])) as Record<string, Emotion>;

export function emotionMaterial(topic: string, p: AdaptationParams, generic: boolean): LifeLocal | null {
  const found = recognize(topic).items.filter((c) => c.category === "emotion");
  const named = [...new Set(found.map((c) => byNoun[c.kk]).filter(Boolean))] as Emotion[];
  const unsupported = found.filter((c) => !byNoun[c.kk]);
  const asksEmotions = generic || named.length > 0 || recognize(topic).named.includes("emotion");
  if (!asksEmotions) return null;
  // Start with the easiest contrast (joy / sadness), then widen.
  const order: Emotion[] = named.length >= 2 ? named : named.length === 1 ? [named[0], ...emotionKeys.filter((k) => k !== named[0])].slice(0, 3) : ["joy", "sad", "fear", "anger", "surprise", "calm"];
  const pool: Emotion[] = named.length >= 2 ? named : [...new Set([...order, "joy", "sad"])] as Emotion[];
  const tasks = Array.from({ length: p.tasksPerLesson }, (_, i) => {
    const target = order[i % order.length];
    const visual = situations[target][Math.floor(i / order.length) % 2];
    const rest = pool.filter((k) => k !== target);
    const clear = rest.filter((k) => !close[target].includes(k));
    const others = rotate(clear.length ? clear : rest, i);
    const pick = [target, ...others].slice(0, optionCount(p));
    const options = rotate(pick, i % pick.length).map((k) => emotions[k].word);
    return {
      steps: steps(pair("Ол не сезінеді?", "Что он чувствует?"), pair("Суретке қара.", "Посмотри на картинку."), p),
      visual,
      format: p.answerFormat,
      options: selectable(p) ? options : [],
      answer: emotions[target].word,
      hint: pair("Өзіңді елестет.", "Представь себя."),
    };
  });
  const material = validateMaterial(
    {
      schedule,
      tasks,
      summary: pair("Сезімдерді таныдық.", "Узнавали эмоции."),
      home: pair("Бүгін не қуантты?", "Что сегодня порадовало?"),
    },
    p,
  );
  return {
    material,
    // One named emotion leads the lesson too, and the parent card repeats that lesson.
    variant: "emotion-" + (named.length >= 1 ? named.join("-") : "base"),
    notice: unsupported.length
      ? pair(
          "«" + unsupported.map((c) => c.kk).join(", ") + "» әзірге жоқ — негізгі сезімдер көрсетілді.",
          "«" + unsupported.map((c) => c.ru).join(", ") + "» пока нет — показаны основные эмоции.",
        )
      : undefined,
  };
}

// ---------------- Daily routine: "what comes next?" ----------------
export const routineKeys = ["hands", "teeth", "dress", "breakfast", "bag", "sleep", "toys"] as const;
type Routine = (typeof routineKeys)[number];
const routines: Record<Routine, { name: Bi; home: Bi; steps: Bi[] }> = {
  hands: {
    name: pair("Қол жуу", "Мыть руки"),
    home: pair("Бірге қол жуыңыз.", "Помойте руки вместе."),
    steps: [pair("🚰 Суды аш", "🚰 Открой воду"), pair("🧼 Қолды сабында", "🧼 Намыль руки"), pair("💧 Көбікті шай", "💧 Смой пену"), pair("🧻 Қолды сүрт", "🧻 Вытри руки")],
  },
  teeth: {
    name: pair("Тіс тазалау", "Чистить зубы"),
    home: pair("Бірге тіс тазалаңыз.", "Почистите зубы вместе."),
    steps: [pair("🪥 Паста жақ", "🪥 Выдави пасту"), pair("😁 Тісті тазала", "😁 Почисти зубы"), pair("🥛 Ауызды шай", "🥛 Прополощи рот"), pair("💦 Щетканы жу", "💦 Помой щётку")],
  },
  dress: {
    name: pair("Киіну", "Одеваться"),
    home: pair("Бірге киініңіз.", "Оденьтесь вместе."),
    steps: [pair("🧦 Шұлық ки", "🧦 Надень носки"), pair("👖 Шалбар ки", "👖 Надень брюки"), pair("🧥 Күрте ки", "🧥 Надень куртку"), pair("👟 Бәтеңке ки", "👟 Надень ботинки")],
  },
  breakfast: {
    name: pair("Таңғы ас", "Завтрак"),
    home: pair("Бірге тамақтаныңыз.", "Позавтракайте вместе."),
    steps: [pair("🧼 Қолды жу", "🧼 Вымой руки"), pair("🥣 Ботқа іш", "🥣 Съешь кашу"), pair("🍽️ Ыдысты жина", "🍽️ Убери посуду"), pair("🙏 Рахмет айт", "🙏 Скажи «спасибо»")],
  },
  bag: {
    name: pair("Сөмке жинау", "Собрать рюкзак"),
    home: pair("Сөмкені бірге жинаңыз.", "Соберите рюкзак вместе."),
    steps: [pair("📚 Кітапты сал", "📚 Положи книги"), pair("✏️ Қаламды сал", "✏️ Положи ручку"), pair("🎒 Сөмкені жап", "🎒 Закрой рюкзак"), pair("👋 Қоштас", "👋 Попрощайся")],
  },
  toys: {
    name: pair("Ойыншық жинау", "Убрать игрушки"),
    home: pair("Ойыншықты бірге жинаңыз.", "Уберите игрушки вместе."),
    steps: [pair("🧸 Ойыншықты жина", "🧸 Подними игрушки"), pair("🧺 Себетті толтыр", "🧺 Наполни корзину"), pair("🗄️ Себетті қой", "🗄️ Убери корзину"), pair("👏 Өзіңді мақта", "👏 Похвали себя")],
  },
  sleep: {
    name: pair("Ұйқыға дайындалу", "Готовиться ко сну"),
    home: pair("Бірге ұйқыға дайындалыңыз.", "Вместе готовьтесь спать."),
    steps: [pair("🪥 Тісті тазала", "🪥 Почисти зубы"), pair("👕 Пижама ки", "👕 Надень пижаму"), pair("📖 Ертегі тыңда", "📖 Послушай сказку"), pair("🛏️ Төсекке жат", "🛏️ Ложись спать")],
  },
};
const routineWords: [Routine, RegExp][] = [
  ["hands", /қол\s*жу|қолды\s*жу|мыть\s*рук|мыть[её]\s*рук|мо[ею]м?\s*рук|помой\s*рук|руки\s*мо|гигиен/iu],
  ["teeth", /тіс|зуб/iu],
  ["breakfast", /таңғы\s*ас|завтрак/iu],
  ["bag", /сөмке|рюкзак|портфел|мектепке\s*(?:жина|дайын)|в\s*школу|собира/iu],
  ["sleep", /ұйқ|ұйықта|спать|ко\s*сну|перед\s*сном|(?<!\p{L})сна(?!\p{L})|кешкі|вечер/iu],
  ["dress", /киін|одева|оден|одежд|киім/iu],
  ["toys", /ойыншық|игрушк|уборк|жинастыр/iu],
];
/** A topic that names an emotion or a daily routine: the teacher means a life-skill lesson. */
export function lifeSkillOf(topic: string): "EMOTION" | "ROUTINE" | null {
  const r = recognize(topic);
  // Only emotions the lesson can show; any other feeling word keeps the teacher's skill.
  if (r.items.some((c) => c.category === "emotion" && byNoun[c.kk]) || /эмоци|сезім|чувств/iu.test(topic))
    return "EMOTION";
  // Only routine ACTIONS: «ойыншықтар», «киімдер», «завтрак: хлеб…» are objects to count or sort.
  if (/күн\s*тәртіб|распоряд|қол(?:ды)?\s*жу|мыть\s*рук|тіс\s*тазала|чист\p{L}*\s*зуб|ойыншық\p{L}*\s*жина|убра\p{L}*\s*игрушк|убир\p{L}*\s*игрушк|ұйқыға\s*дайында|готов\p{L}*\s*ко\s*сну/iu.test(topic))
    return "ROUTINE";
  return null;
}
const mix: Routine[] = ["hands", "teeth", "dress", "breakfast"];
export const routineCardTopic = (key: string) =>
  (routines as Record<string, { name: Bi }>)[key]?.name.kk ?? "Күн тәртібі";
export const emotionCardTopic = (keys: string[]) =>
  keys.map((k) => (emotions as Record<string, { noun: string }>)[k]?.noun).filter(Boolean).join(", ");

export function routineMaterial(topic: string, p: AdaptationParams, generic: boolean): LifeLocal | null {
  const found = routineWords.filter(([, re]) => re.test(topic)).map(([k]) => k);
  // "Собираем игрушки" is tidying up, not packing the school bag.
  const chosen = found.includes("toys") ? found.filter((k) => k !== "bag") : found;
  const mixed = !chosen.length && (generic || /күн\s*тәртіб|распоряд|режим|күнделікті|бытов|самообслуж|өзіне-өзі\s*қызмет|утр|таңертең|таңғы\s*тәртіп/iu.test(topic));
  if (!chosen.length && !mixed) return null;
  const list: Routine[] = chosen.length ? chosen : mix;
  const many = p.maxSentenceWords > 3;
  const tasks = Array.from({ length: p.tasksPerLesson }, (_, i) => {
    const key = list[i % list.length];
    const r = routines[key].steps;
    // Stronger profiles see the first 1..3 steps; the easiest profile sees ONE step, and that
    // step moves along the routine (1st → ?, 2nd → ?, 3rd → ?) so no two tasks are the same.
    const start = many ? 0 : i % 3;
    const known = many ? 1 + (i % 3) : start + 1;
    const answer = r[known];
    const later = [...r.slice(known + 1), ...r.slice(0, start)];
    // Distractors also come from a different routine, so the child compares meaning, not position.
    const otherKey = list.find((k) => k !== key) ?? mix.find((k) => k !== key)!;
    const other = routines[otherKey].steps;
    const distractors = [...later, ...other.filter((s) => !r.some((x) => x.kk === s.kk))];
    const pick = [answer, ...distractors].slice(0, Math.min(optionCount(p), 3));
    return {
      steps: steps(pair("Келесі не?", "Что дальше?"), pair("Суреттерді ретімен қара.", "Смотри по порядку."), p),
      visual: pair(
        [...r.slice(start, known).map((s) => s.kk), "❓"].join("\n"),
        [...r.slice(start, known).map((s) => s.ru), "❓"].join("\n"),
      ),
      format: p.answerFormat,
      options: selectable(p) ? rotate(pick, i % pick.length) : [],
      answer,
      hint: pair("Өзің қалай істейсің?", "Как делаешь ты?"),
    };
  });
  const main = list[0];
  const material = validateMaterial(
    {
      schedule,
      tasks,
      summary: pair("Ретімен жасадық.", "Делали по порядку."),
      home: routines[main].home,
    },
    p,
  );
  return { material, variant: "routine-" + (chosen.length === 1 ? main : "mix") };
}

export const lifeSuggestions = {
  EMOTION: [pair("Қуаныш пен қайғы", "Радость и грусть"), pair("Ашу мен қорқыныш", "Злость и страх"), pair("Сезімдер", "Эмоции"), pair("Таңданыс пен тыныштық", "Удивление и спокойствие")],
  ROUTINE: routineKeys.slice(0, 4).map((k) => routines[k].name),
};
