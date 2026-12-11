import { ensureSqlite } from "../scripts/init-sqlite.mjs";
import { beforeAll, afterAll, beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { geminiSampleParams, geminiTopics } from "../src/lib/lesson/gemini";
import { localMaterial } from "../src/lib/lesson/offline";
const cookies = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => ({ value: cookies.get(k) }),
    set: (k: string, v: string) => cookies.set(k, v),
    delete: (k: string) => cookies.delete(k),
  }),
}));
const directory = mkdtempSync(join(tmpdir(), "qadam-test-"));
let login: typeof import("../src/app/api/session/route"),
  lessons: typeof import("../src/app/api/lesson/route"),
  finish: typeof import("../src/app/api/complete/route"),
  edit: typeof import("../src/app/api/task/route"),
  srv: typeof import("../src/lib/server");
beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", "file:" + join(directory, "test.db"));
  vi.stubEnv("TEACHER_SECRET", "synthetic-test-secret-more-than-24");
  vi.stubEnv("OPENAI_API_KEY", "");
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("GEMINI_MODEL", "");
  ensureSqlite(process.env.DATABASE_URL);
  execFileSync(
    "node",
    ["node_modules/prisma/build/index.js", "migrate", "deploy"],
    { stdio: "pipe" },
  );
  execFileSync("node", ["--import", "tsx", "prisma/seed.ts"], {
    stdio: "pipe",
  });
  login = await import("../src/app/api/session/route");
  lessons = await import("../src/app/api/lesson/route");
  finish = await import("../src/app/api/complete/route");
  edit = await import("../src/app/api/task/route");
  srv = await import("../src/lib/server");
});
afterAll(async () => {
  await srv?.db.$disconnect();
  vi.unstubAllEnvs();
  rmSync(directory, { recursive: true, force: true });
});
const post = (v: unknown) =>
  new Request("http://localhost/api", {
    method: "POST",
    body: JSON.stringify(v),
  });
it("school API enforces login, persists all three lessons and isolates expiring cards", async () => {
  expect((await login.GET()).status).toBe(401);
  expect((await lessons.POST(post({}))).status).toBe(401);
  expect((await login.POST(post({ password: "wrong" }))).status).toBe(401);
  expect(
    (await login.POST(post({ password: process.env.TEACHER_SECRET }))).status,
  ).toBe(200);
  const w = await (await login.GET()).json();
  expect(w.profiles.length).toBe(3);
  for (const p of w.profiles) {
    const v = {
      code: p.code,
      topic: "Считаем яблоки",
      language: "kk",
      skill: "COUNT",
      mode: "demo",
      requestId: crypto.randomUUID(),
    };
    const lesson = await (await lessons.POST(post(v))).json();
    expect(lesson.id).toBe(v.requestId);
    expect(await (await lessons.POST(post(v))).json()).toEqual(lesson);
    const body = {
      id: lesson.id,
      marks: lesson.material.tasks.map(() => "ALONE"),
    };
    const saved = await (await finish.POST(post(body))).json();
    expect(saved.card.home.ru).toBe("Посчитай два яблока.");
    expect(saved.points.length).toBe(2);
    expect(await (await finish.POST(post(body))).json()).toEqual(saved);
    // 1.2 stage 4: marks can be corrected only until the next lesson of this skill starts.
    await lessons.POST(post({ ...v, requestId: crypto.randomUUID() }));
    expect(
      (
        await finish.POST(
          post({ ...body, marks: body.marks.map(() => "WITH_HINT") }),
        )
      ).status,
    ).toBe(409);
    const record = await srv.db.parentCard.findUniqueOrThrow({
      where: { tokenHash: srv.hash(saved.path.split("/").pop()) },
    });
    expect(record.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(Object.keys(record.content as object).sort()).toEqual([
      "home",
      "summary",
    ]);
  }
  expect(await srv.db.parentCard.count()).toBe(3);
  expect((await login.DELETE(post({}))).status).toBe(200);
  expect((await login.GET()).status).toBe(401);
});

it("stores inferred addition separately and refuses unsupported demo topics before writing", async () => {
  await login.POST(post({ password: process.env.TEACHER_SECRET }));
  const input = {
    code: "A-07",
    topic: "Қосу: 2 + 3",
    language: "kk",
    skill: "COUNT",
    mode: "demo",
    requestId: crypto.randomUUID(),
  };
  const r = await lessons.POST(post(input));
  expect(r.status).toBe(200);
  const view = await r.json();
  expect(view.skill).toBe("ADD");
  expect(view.material.tasks[0].answer.ru).toBe("5");
  expect(
    (await srv.db.lesson.findUniqueOrThrow({ where: { id: view.id } })).skill,
  ).toBe("ADD");
  const path = (
    await (
      await finish.POST(
        post({ id: view.id, marks: view.material.tasks.map(() => "ALONE") }),
      )
    ).json()
  ).path;
  expect(path).toMatch(/^\/home\//);
  const id = crypto.randomUUID();
  expect(
    (
      await lessons.POST(
        post({ ...input, requestId: id, topic: "Архитектурный ансамбль" }),
      )
    ).status,
  ).toBe(400);
  expect(await srv.db.lesson.count({ where: { id } })).toBe(0);
});

it("saves a validated teacher edit and refuses invalid or late edits", async () => {
  await login.POST(post({ password: process.env.TEACHER_SECRET }));
  const input = {
    code: "C-03",
    topic: "Мектеп: кітаптар мен дәптерлер",
    language: "ru",
    skill: "READ",
    mode: "demo",
    requestId: crypto.randomUUID(),
  };
  const view = await (await lessons.POST(post(input))).json();
  const task = structuredClone(view.material.tasks[0]);
  task.steps[0].ru = "Прочитай слово вслух.";
  const ok = await edit.POST(post({ id: view.id, index: 0, task }));
  expect(ok.status).toBe(200);
  const saved = await ok.json();
  expect(saved.material.tasks[0].steps[0].ru).toBe("Прочитай слово вслух.");
  expect(saved.edited).toEqual([0]);
  const row = await srv.db.task.findFirstOrThrow({ where: { lessonId: view.id, position: 1 } });
  expect((row.content as { steps: { ru: string }[] }).steps[0].ru).toBe("Прочитай слово вслух.");
  // The idempotent replay of the original request returns the edited lesson.
  expect((await (await lessons.POST(post(input))).json()).material.tasks[0].steps[0].ru).toBe(
    "Прочитай слово вслух.",
  );
  const bad = structuredClone(task);
  bad.hint.kk = "дәрі-дәрмек ішу";
  const rejected = await edit.POST(post({ id: view.id, index: 0, task: bad }));
  expect(rejected.status).toBe(422);
  expect((await rejected.json()).problems).toContain(
    "task 1 hint (kk): medical words, contacts or links are not allowed",
  );
  await finish.POST(post({ id: view.id, marks: view.material.tasks.map(() => "ALONE") }));
  expect((await edit.POST(post({ id: view.id, index: 0, task }))).status).toBe(409);
});

it("corrects marks before the next lesson, recalculates adaptation and keeps the service result", async () => {
  await login.POST(post({ password: process.env.TEACHER_SECRET }));
  const input = {
    code: "B-12",
    topic: "Жемістер мен көкөністер",
    language: "kk",
    skill: "CLASSIFY",
    mode: "demo",
    requestId: crypto.randomUUID(),
  };
  const view = await (await lessons.POST(post(input))).json();
  const n = view.material.tasks.length;
  const checks = view.material.tasks.map((_: unknown, i: number) => ({ firstTry: i === 0, attempts: i === 0 ? 1 : 2 }));
  const first = await finish.POST(post({ id: view.id, marks: Array(n).fill("ALONE"), checks }));
  expect(first.status).toBe(200);
  const rows = await srv.db.task.findMany({ where: { lessonId: view.id }, orderBy: { position: "asc" } });
  expect(rows.map((r) => r.autoCheck)).toEqual(checks);
  const fixed = await finish.POST(post({ id: view.id, marks: Array(n).fill("WITH_HINT") }));
  expect(fixed.status).toBe(200);
  const r = await fixed.json();
  expect(r.decisions.map((d: { rule: string }) => d.rule)).toContain("hints");
  expect(r.card.ifHard.kk).toMatch(/^Егер қиын болса/);
  expect(
    (await srv.db.task.findMany({ where: { lessonId: view.id } })).every((t) => t.outcome === "WITH_HINT"),
  ).toBe(true);
  // The child's service result is not overwritten by the correction.
  expect((await srv.db.task.findFirstOrThrow({ where: { lessonId: view.id, position: 1 } })).autoCheck).toEqual(checks[0]);
  await lessons.POST(post({ ...input, requestId: crypto.randomUUID() }));
  expect((await finish.POST(post({ id: view.id, marks: Array(n).fill("ALONE") }))).status).toBe(409);
});

describe("school Gemini experiment", () => {
  const preset = {
    code: "B-12",
    topic: geminiTopics.kk,
    language: "kk",
    skill: "READ",
    mode: "ai",
  };
  const prepare = (input = preset) =>
    lessons.POST(post({ ...input, requestId: crypto.randomUUID() }));

  beforeEach(async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubEnv("GEMINI_MODEL", "gemini-test");
    await login.POST(post({ password: process.env.TEACHER_SECRET }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GEMINI_MODEL", "");
  });

  it("advertises the examples and sends only the fixed bilingual exercise request", async () => {
    const fetchGemini = vi.fn(async (_url: string, options: RequestInit) => {
      const body = JSON.parse(String(options.body));
      const topic = body.contents[0].parts[0].text;
      const { material } = localMaterial({ skill: "READ", topic }, geminiSampleParams);
      return Response.json({
        candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(material) }] } }],
      });
    });
    vi.stubGlobal("fetch", fetchGemini);
    const workspace = await (await login.GET()).json();
    expect(workspace).toMatchObject({ ai: true, geminiTopics });
    expect(workspace).not.toHaveProperty("apiKey");
    for (const language of ["kk", "ru"] as const) {
      const response = await prepare({ ...preset, topic: geminiTopics[language], language });
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ source: "ai", repairs: 0 });
    }
    expect(fetchGemini).toHaveBeenCalledTimes(2);
    for (const [i, [url, options]] of fetchGemini.mock.calls.entries()) {
      expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent");
      expect(options.headers).toMatchObject({ "x-goog-api-key": "test-key" });
      expect(options.body).not.toMatch(/B-12|code|attentionMinutes|history|test-key/);
      expect(JSON.parse(String(options.body)).contents).toEqual([
        { parts: [{ text: i === 0 ? geminiTopics.kk : geminiTopics.ru }] },
      ]);
    }
  });

  it("keeps other topics and the local demo off the provider, even when configured", async () => {
    const request = vi.fn();
    vi.stubGlobal("fetch", request);
    const otherTopic = await prepare({ ...preset, topic: "Семья" });
    expect(otherTopic.status).toBe(200);
    expect(await otherTopic.json()).toMatchObject({ source: "fallback" });
    expect(await (await prepare({ ...preset, mode: "demo" })).json()).toMatchObject({ source: "demo" });
    expect(request).not.toHaveBeenCalled();
  });

  it("uses the local lesson after quota errors or invalid Gemini material", async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockResolvedValueOnce(Response.json({
        candidates: [{ finishReason: "STOP", content: { parts: [{ text: '{"tasks":[]}' }] } }],
      }));
    vi.stubGlobal("fetch", request);
    for (let i = 0; i < 2; i++) {
      const result = await prepare();
      expect(result.status).toBe(200);
      expect(await result.json()).toMatchObject({
        source: "fallback",
        notice: { ru: expect.stringContaining("Ответ Gemini недоступен или не прошёл проверку") },
      });
    }
    expect(request).toHaveBeenCalledTimes(2);
  });
});
