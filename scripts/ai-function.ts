// Source of the Vercel function POST /api/ai-lesson (bundled to api/ai-lesson.mjs by
// `npm run build:ai`, because Node ESM on Vercel cannot load extensionless TS imports).
// The key lives only in Vercel environment variables (GEMINI_API_KEY, GEMINI_MODEL).
import { draftLesson, aiConfig, availableFlash } from "../src/lib/lesson/ai-topic";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

export async function GET(req: Request): Promise<Response> {
  const config = aiConfig();
  // ?models=1 lists the model names the function can fall back to (names only, no key).
  if (config && new URL(req.url).searchParams.get("models"))
    return json({ ai: true, configured: config.model, flash: await availableFlash(config.apiKey).catch(() => []) });
  return json({ ai: !!config });
}

export async function POST(req: Request): Promise<Response> {
  const text = await req.text();
  if (text.length > 4000) return json({ error: "input" }, 413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: "input" }, 400);
  }
  const r = await draftLesson(body);
  if (r.ok) return json({ material: r.material, repairs: r.repairs });
  return json(
    { error: r.reason, ...("detail" in r && r.detail ? { detail: r.detail } : {}) },
    r.reason === "input" ? 422 : r.reason === "config" ? 503 : 502,
  );
}

export const maxDuration = 60;
