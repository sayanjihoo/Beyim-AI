import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { Skill } from "../src/lib/adaptation/types";
import type { Lang } from "../src/lib/lesson/material";
import { evaluationTopics, trainingTopics } from "./topic-training-data";

const skills = Object.keys(trainingTopics) as Skill[];
const languages = ["kk", "ru"] as const;
const normalize = (text: string) => text.normalize("NFKC").toLowerCase().replaceAll("ё", "е").trim();

function features(text: string) {
  const words = normalize(text).match(/[\p{L}]+|\p{N}+|\+/gu) ?? [];
  return words.flatMap((word) => {
    if (/^\p{N}+$/u.test(word)) return ["number"];
    const padded = "^" + word + "$";
    const fragments = ["word:" + word];
    for (const size of [2, 3, 4])
      for (let i = 0; i + size <= padded.length; i++)
        fragments.push("fragment:" + padded.slice(i, i + size));
    return fragments;
  });
}

type Example = { skill: Skill; language: Lang; topic: string };
function examples(topics: typeof trainingTopics): Example[] {
  return skills.flatMap((skill) =>
    languages.flatMap((language) =>
      topics[skill][language].map((topic) => ({ skill, language, topic })),
    ),
  );
}
export interface TopicModel {
  version: 1;
  vocabulary: string[];
  classes: { skill: Skill; examples: number; featureCount: number; counts: Record<string, number> }[];
}

export function trainTopics(training = examples(trainingTopics)): TopicModel {
  const vocabulary = new Set<string>();
  const classes = skills.map((skill) => ({ skill, examples: 0, featureCount: 0, counts: {} as Record<string, number> }));
  for (const example of training) {
    const category = classes.find(({ skill }) => skill === example.skill)!;
    category.examples++;
    for (const feature of features(example.topic)) {
      vocabulary.add(feature);
      category.counts[feature] = (category.counts[feature] ?? 0) + 1;
      category.featureCount++;
    }
  }
  return { version: 1, vocabulary: [...vocabulary].sort(), classes };
}

export function predictTopic(model: TopicModel, topic: string): Skill | null {
  const vocabulary = new Set(model.vocabulary);
  const known = features(topic).filter((feature) => vocabulary.has(feature));
  if (!known.length) return null;
  const total = model.classes.reduce((sum, category) => sum + category.examples, 0);
  const scores = model.classes.map(({ skill, examples, counts, featureCount }) => {
    // Multinomial naïve Bayes with one pseudocount for every feature.
    const prior = Math.log(examples / total);
    const denominator = Math.log(featureCount + vocabulary.size);
    const score = known.reduce((sum, feature) => sum + Math.log((counts[feature] ?? 0) + 1) - denominator, prior);
    return { skill, score };
  });
  return scores.sort((a, b) => b.score - a.score)[0].skill;
}

export function evaluateTopics(model: TopicModel) {
  const training = examples(trainingTopics);
  const trainingInputs = new Set(training.map(({ topic }) => normalize(topic)));
  const evaluation = examples(evaluationTopics);
  if (evaluation.some(({ topic }) => trainingInputs.has(normalize(topic)))) {
    throw Error("An evaluation topic also appears in training.");
  }
  const details = evaluation.map((example) => ({ ...example, prediction: predictTopic(model, example.topic) }));
  return {
    training: training.length,
    evaluation: details.length,
    correct: details.filter(({ skill, prediction }) => skill === prediction).length,
    languages: languages.map((language) => {
      const rows = details.filter((row) => row.language === language);
      return { language, topics: rows.length, correct: rows.filter(({ skill, prediction }) => skill === prediction).length };
    }),
    details,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const model = trainTopics();
  const report = evaluateTopics(model);
  const out = "deliverables";
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "Beyim-AI-topic-model.json"), JSON.stringify(model) + "\n");
  writeFileSync(join(out, "Beyim-AI-topic-model-report.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(`Synthetic topics: ${report.training} training, ${report.evaluation} held out, ${report.correct} correct.`);
  const topic = process.argv.slice(2).join(" ").trim();
  if (topic) console.log("Predicted skill:", predictTopic(model, topic) ?? "unknown");
}
