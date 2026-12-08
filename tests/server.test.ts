import { beforeAll, afterAll, expect, it, vi } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
  srv: typeof import("../src/lib/server");
beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", "file:" + join(directory, "test.db"));
  vi.stubEnv("TEACHER_SECRET", "synthetic-test-secret-more-than-24");
  vi.stubEnv("OPENAI_API_KEY", "");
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
