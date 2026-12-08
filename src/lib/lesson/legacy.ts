import cache from "./cache.json";
import {
  skillNames,
  lessonWords,
  validateMaterial,
  template,
  pair,
  type Input,
} from "./material";
import type { AdaptationParams } from "../adaptation/types";

const apples = /алма|яблок/iu,
  spoons = /қасық|ложк/iu;
export function legacyMaterial(
  v: { topic: string; skill: Exclude<Input["skill"], "ADD"> },
  params: AdaptationParams,
) {
  const words = v.skill === "READ" ? extractWords(v.topic) : [];
  if (words.length)
    return {
      material: template(v.skill, params, words),
      source: "demo" as const,
      variant: "word-" + words[0],
    };
  const packed = (cache as Record<string, unknown>)[
    JSON.stringify([v.skill, params])
  ];
  const material = packed
    ? validateMaterial(packed, params)
    : template(v.skill, params);
  let variant = "base";
  if (v.skill === "COUNT" && (apples.test(v.topic) || spoons.test(v.topic))) {
    variant = apples.test(v.topic) ? "apple" : "spoon";
    const fruit = variant === "apple";
    for (const [i, t] of material.tasks.entries()) {
      const strip = (fruit ? "🍎" : "🥄").repeat(i + 1);
      t.visual = pair(strip, strip);
    }
    material.summary = fruit
      ? pair("Алмаларды санадық.", "Мы считали яблоки.")
      : pair("Қасықтарды санадық.", "Мы считали ложки.");
    material.home = fruit
      ? pair("Екі алманы сана.", "Посчитай два яблока.")
      : pair("Үш қасықты сана.", "Посчитай три ложки.");
  }
  const known =
    variant !== "base" ||
    Object.values(skillNames[v.skill]).includes(v.topic.trim());
  return {
    material: validateMaterial(material, params),
    source: known ? ("demo" as const) : ("fallback" as const),
    variant,
  };
}

function extractWords(text: string): number[] {
  const tokens =
    text
      .normalize("NFC")
      .toLocaleLowerCase()
      .match(/[\p{L}]+/gu) ?? [];
  const result = new Set<number>();
  for (const token of tokens) {
    const index = lessonWords.findIndex(
      ([, kk, ru]) =>
        token === kk || token.replaceAll("ё", "е") === ru.replaceAll("ё", "е"),
    );
    if (index >= 0) result.add(index);
  }
  return [...result];
}

export function legacyCardTopic(
  skill: Exclude<Input["skill"], "ADD">,
  variant: string,
): string {
  if (variant.startsWith("word-") && skill === "READ")
    return lessonWords[Number(variant.slice(5))]?.[1] ?? skillNames.READ.kk;
  if (variant === "apple") return "алма";
  if (variant === "spoon") return "қасық";
  return skillNames[skill].kk;
}
