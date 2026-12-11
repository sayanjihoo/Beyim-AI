import { afterEach, expect, it, vi } from "vitest";
import { draftLesson } from "../src/lib/lesson/ai-topic";
import { localMaterial } from "../src/lib/lesson/offline";
import { adapt } from "../src/lib/adaptation/engine";
import { profiles } from "../src/lib/fixtures";

const params = adapt(profiles[0], "COUNT", []).params;
const good = localMaterial({ skill: "COUNT", topic: "Алмаларды санау" }, params).material;
const config = { apiKey: "test", model: "gemini-2.5-flash" };
const reply = (body: unknown) =>
  new Response(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(body) }] } }] }));
const req = (topic: string) => ({ topic, skill: "COUNT", language: "kk", params });
afterEach(() => vi.unstubAllGlobals());

it("sends only the topic and limits, and returns a draft that passes the validator", async () => {
  const fetch = vi.fn(async () => reply(good));
  vi.stubGlobal("fetch", fetch);
  const r = await draftLesson(req("Алмаларды санау"), config);
  expect(r).toMatchObject({ ok: true, repairs: 0 });
  const sent = JSON.parse((fetch.mock.calls[0] as unknown as [string, { body: string }])[1].body);
  expect(JSON.stringify(sent)).not.toMatch(/A-07|studentCode|history/);
});

it("refuses a topic with personal or medical data before calling the model", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  expect(await draftLesson(req("Ерлан ЗПР санау"), config)).toEqual({ ok: false, reason: "input" });
  expect(fetch).not.toHaveBeenCalled();
});

it("asks once more with the validator's problems, then gives up so the lesson is built locally", async () => {
  const fetch = vi.fn(async () => reply({ tasks: [] }));
  vi.stubGlobal("fetch", fetch);
  expect(await draftLesson(req("Алмаларды санау"), config)).toEqual({ ok: false, reason: "invalid" });
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(await draftLesson(req("Алмаларды санау"), undefined)).toEqual({ ok: false, reason: "config" });
});
