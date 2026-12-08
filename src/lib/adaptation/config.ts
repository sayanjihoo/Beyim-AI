// All adaptation thresholds in one place.
// Гипотеза для пилота: эти числа выбраны командой для MVP и не проверены на реальных уроках.
// Их нужно подтвердить или изменить по итогам пилота с педагогами.
export const rules = {
  note: "Гипотеза для пилота: пороги не проверены на реальных уроках.",
  // Per task (within and across lessons of one skill).
  aloneStreak: 3, // подряд «өздігінен» → шагов +1, подсказка −1, предпочтительный формат
  difficultStreak: 2, // подряд «әзірге қиын» → шагов −1, подсказка +1, выбор ответа
  hintStreak: 3, // подряд «көмекпен» → подсказка +1 (сразу на экране), шаги без изменений
  // Per complete lesson (every task of the lesson is marked).
  highShare: 0.75, // доля «өздігінен» не меньше…
  highLessons: 2, // …в стольких уроках подряд → заданий +1
  lowShare: 0.25, // доля «өздігінен» не больше → заданий −1
  minTasks: 2,
  maxTasks: 5,
  extraTasks: 1, // сколько заданий можно добавить сверх стартового числа по вниманию
  // Starting number of tasks by attention span (minutes).
  tasksByAttention: [
    { below: 6, tasks: 3 },
    { below: 12, tasks: 4 },
    { below: Infinity, tasks: 5 },
  ],
  // Fewer than this many minutes of attention: one step per task.
  oneStepBelowMinutes: 5,
  readingLimits: {
    NONE: { words: 3, steps: 1, scale: 1.6 },
    SYLLABLES: { words: 4, steps: 2, scale: 1.5 },
    WORDS: { words: 6, steps: 3, scale: 1.35 },
    TEXT: { words: 9, steps: 4, scale: 1.2 },
  },
} as const;
