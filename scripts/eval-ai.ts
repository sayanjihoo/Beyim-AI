// npm run eval:ai — 20 topics × 3 profiles through the real AI mode.
// Writes review/evidence/ai-eval.json. Without OPENAI_API_KEY it records that the run did
// not happen and invents no numbers.
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { generate, openAiAsk, type Ask } from "../src/lib/lesson/generate";
import { effectiveSkill } from "../src/lib/lesson/offline";
import { adapt } from "../src/lib/adaptation/engine";
import { profiles } from "../src/lib/fixtures";
import type { AdaptationParams } from "../src/lib/adaptation/types";
import type { Input } from "../src/lib/lesson/material";
import { holdout } from "../tests/holdout-topics";

export const topics = holdout.filter((h) => !h.unknown).slice(0, 20);
export const codes = ["A-07", "B-12", "C-03"];
export interface Run {
  topic: string;
  profile: string;
  skill: string;
  source: string;
  passedWithoutFallback: boolean;
  repairs: number;
  ms: number;
  calls: number;
}
export async function evaluate(
  make: (input: Input, p: AdaptationParams) => Ask,
  clock: () => number = () => performance.now(),
) {
  const runs: Run[] = [];
  for (const h of topics)
    for (const code of codes) {
      const profile = profiles.find((p) => p.code === code)!;
      const skill = effectiveSkill(h.input, h.topic);
      const p = adapt(profile, skill, []).params;
      const input: Input = {
        code,
        skill,
        topic: h.topic,
        language: h.lang,
        mode: "ai",
        requestId: crypto.randomUUID(),
      };
      const inner = make(input, p);
      let calls = 0;
      const ask: Ask = (repair) => {
        calls++;
        return inner(repair);
      };
      const start = clock();
      const r = await generate(input, p, ask);
      runs.push({
        topic: h.topic,
        profile: code,
        skill,
        source: r.source,
        passedWithoutFallback: r.source === "ai",
        repairs: r.repairs ?? 0,
        ms: Math.round(clock() - start),
        calls,
      });
    }
  const passed = runs.filter((r) => r.passedWithoutFallback).length;
  const times = runs.map((r) => r.ms);
  return {
    status: "запускался",
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    date: new Date().toISOString(),
    runs: runs.length,
    passedWithoutFallback: passed,
    passedShare: Math.round((1000 * passed) / runs.length) / 1000,
    passedFirstTry: runs.filter((r) => r.passedWithoutFallback && r.repairs === 0).length,
    repairsTotal: runs.reduce((a, r) => a + r.repairs, 0),
    msAverage: Math.round(times.reduce((a, b) => a + b, 0) / times.length),
    msMax: Math.max(...times),
    details: runs,
  };
}
export async function main(out = "review/evidence/ai-eval.json") {
  mkdirSync(dirname(out), { recursive: true });
  const report = process.env.OPENAI_API_KEY
    ? await evaluate(openAiAsk)
    : {
        status: "не запускался",
        reason: "OPENAI_API_KEY не задан. Цифры не приводятся.",
        date: new Date().toISOString(),
        plan: { topics: topics.length, profiles: codes, runs: topics.length * codes.length },
      };
  writeFileSync(out, JSON.stringify(report, null, 2) + "\n");
  console.log(
    report.status === "запускался"
      ? `AI eval: ${(report as { passedWithoutFallback: number }).passedWithoutFallback}/${(report as { runs: number }).runs} без фолбэка → ${out}`
      : `AI eval не запускался (нет OPENAI_API_KEY) → ${out}`,
  );
  return report;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
