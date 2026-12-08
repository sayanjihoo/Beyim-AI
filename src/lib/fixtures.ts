import type { Profile, Mark } from "./adaptation/types";
export const profiles: Profile[] = [
  {
    code: "A-07",
    reading: "WORDS",
    visualSupport: true,
    attentionMinutes: 8,
    answerFormat: "SAY",
    quietSound: true,
    calmColors: true,
    interestTheme: "ANIMALS",
    language: "kk",
  },
  {
    code: "B-12",
    reading: "NONE",
    visualSupport: true,
    attentionMinutes: 4,
    answerFormat: "POINT",
    quietSound: true,
    calmColors: true,
    interestTheme: "NATURE",
    language: "kk",
  },
  {
    code: "C-03",
    reading: "TEXT",
    visualSupport: false,
    attentionMinutes: 14,
    answerFormat: "WRITE",
    quietSound: false,
    calmColors: false,
    interestTheme: "SPACE",
    language: "ru",
  },
];
export const outcomes: Mark["outcome"][][] = [
  // Synthetic demo history (not real children). A-07 shows the "two difficulties" rule.
  ["ALONE", "ALONE", "UNCOMPLETED", "UNCOMPLETED"],
  ["WITH_HINT", "ALONE", "WITH_HINT"],
  ["WITH_HINT", "WITH_HINT", "ALONE", "ALONE", "ALONE"],
];
