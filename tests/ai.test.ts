import { describe, it, expect, vi } from "vitest";
import { profiles } from "../src/lib/fixtures";
import { adapt } from "../src/lib/adaptation/engine";
import { template, materialProblems, validateMaterial, teacherProblem, type Input } from "../src/lib/lesson/material";
import { generate } from "../src/lib/lesson/generate";
import { evaluate, main, topics } from "../scripts/eval-ai";
import { evaluateTopics, predictTopic, trainTopics } from "../scripts/train-topics";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const params = adapt(profiles[0], "COUNT", []).params;
const input: Input = {
  code: "A-07",
  topic: "Считаем яблоки",
  language: "ru",
  requestId: crypto.randomUUID(),
  skill: "COUNT",
  mode: "ai",
};
const good = () => template("COUNT", params);

it("learns topic labels from examples and evaluates on separate bilingual topics", () => {
  const labels = [
    { skill: "READ", language: "ru", topic: "Разбери слоги" },
    { skill: "COUNT", language: "kk", topic: "Текшелерді сана" },
  ] as const;
  const training = labels.map((row) => ({ ...row }));
  expect(predictTopic(trainTopics(training), labels[0].topic)).toBe("READ");
  expect(predictTopic(trainTopics(training.map((row) => ({
    ...row,
    skill: row.skill === "READ" ? "COUNT" : "READ",
  }))), labels[0].topic)).toBe("COUNT");
  const report = evaluateTopics(trainTopics());
  expect(report.languages.map(({ language }) => language)).toEqual(["kk", "ru"]);
  expect(report.details).toHaveLength(report.evaluation);
});

describe("AI repair instead of blind retries", () => {
  it("lists every concrete problem the validator finds", () => {
    const m = good();
    m.tasks.pop();
    m.tasks[0].steps[0].ru = "один два три четыре пять шесть семь";
    m.home.kk = "дәрі-дәрмек";
    const problems = materialProblems(m, params);
    expect(problems).toContain(`tasks: need exactly ${params.tasksPerLesson} tasks, got ${params.tasksPerLesson - 1}`);
    expect(problems.some((x) => x.startsWith("task 1 step 1 (ru): a sentence has 7 words"))).toBe(true);
    expect(problems).toContain("home (kk): medical words, contacts or links are not allowed");
    expect(materialProblems({ tasks: 1 }, params)[0]).toMatch(/^JSON field/);
    expect(materialProblems(good(), params)).toEqual([]);
    expect(() => validateMaterial(m, params)).toThrow(/tasks: need exactly/);
  });
  it("sends the previous answer and its errors back to the model", async () => {
    const broken = good();
    broken.tasks[1].format = "WRITE";
    const ask = vi.fn().mockResolvedValueOnce(broken).mockResolvedValueOnce(good());
    const r = await generate(input, params, ask);
    expect(r.source).toBe("ai");
    expect(r.repairs).toBe(1);
    expect(ask).toHaveBeenCalledTimes(2);
    expect(ask.mock.calls[0][0]).toBeUndefined();
    const repair = ask.mock.calls[1][0];
    expect(repair.previous).toBe(broken);
    expect(repair.problems).toContain("task 2: format must be SAY, got WRITE");
  });
  it("stops after two repair rounds and marks the local material for the teacher", async () => {
    const ask = vi.fn().mockResolvedValue({ tasks: [] });
    const r = await generate(input, params, ask);
    expect(ask).toHaveBeenCalledTimes(3);
    expect(r.source).toBe("fallback");
    expect(r.repairs).toBe(2);
    expect(r.notice?.ru).toContain("Ответ AI не прошёл проверку");
    expect(r.material.tasks.length).toBe(params.tasksPerLesson);
  });
  it("asks afresh after a failed request instead of repairing nothing", async () => {
    const ask = vi.fn().mockRejectedValueOnce(Error("timeout")).mockResolvedValueOnce(good());
    const r = await generate(input, params, ask);
    expect(r.source).toBe("ai");
    expect(ask.mock.calls[1][0]).toBeUndefined();
  });
  it("says AI is not connected when no key is configured", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const r = await generate(input, params);
    expect(r.source).toBe("fallback");
    expect(r.notice?.ru).toContain("AI не подключён");
    vi.unstubAllEnvs();
  });
});

describe("AI evaluation script", () => {
  it("counts passes, repairs and time with a scripted provider", async () => {
    let t = 0;
    let n = 0;
    // Every third lesson needs one repair; nothing else fails.
    const report = await evaluate(
      (input, p) => async (repair) => {
        if (!repair && n++ % 3 === 0) return { tasks: [] };
        return template(input.skill === "ADD" ? "COUNT" : (input.skill as "COUNT" | "READ" | "CLASSIFY"), p);
      },
      () => (t += 100),
    );
    expect(topics).toHaveLength(20);
    expect(report.runs).toBe(60);
    expect(report.passedWithoutFallback).toBe(60);
    expect(report.repairsTotal).toBe(20);
    expect(report.passedFirstTry).toBe(40);
    expect(report.msAverage).toBe(100);
    expect(report.msMax).toBe(100);
  });
  it("writes 'не запускался' and no numbers without a key", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const out = join(mkdtempSync(join(tmpdir(), "qadam-eval-")), "ai-eval.json");
    await main(out);
    const r = JSON.parse(readFileSync(out, "utf8"));
    expect(r.status).toBe("не запускался");
    expect(r).not.toHaveProperty("passedShare");
    expect(r).not.toHaveProperty("msAverage");
    vi.unstubAllEnvs();
  });
});

it("translates validator problems for the teacher", () => {
  expect(teacherProblem("task 2 step 1 (ru): a sentence has 8 words, limit 6", "kk")).toBe(
    "2-тапсырма, 1-қадам (орыс.): сөйлемде 8 сөз, шегі 6",
  );
  expect(teacherProblem('task 3: answer "5" is not among the ru options', "ru")).toBe(
    "Задание 3: ответа «5» нет среди вариантов",
  );
  expect(teacherProblem("home (kk): empty", "ru")).toBe("Задание домой (каз.): пустой текст");
});
