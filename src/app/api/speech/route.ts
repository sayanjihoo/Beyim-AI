import OpenAI from "openai";
import { allowed, fail, db } from "../../../lib/server";
import { z } from "zod";
import type { LessonView } from "../../../lib/lesson/session";
export async function POST(req: Request) {
  if (!(await allowed(req))) return fail(401);
  if (!process.env.OPENAI_API_KEY) return fail(503);
  const data = z
    .object({
      id: z.string().uuid(),
      index: z.number().int().min(0).max(4),
      language: z.enum(["kk", "ru"]),
    })
    .safeParse(await req.json().catch(() => null));
  if (!data.success) return fail(422);
  const v = data.data;
  const lesson = await db.lesson.findUnique({ where: { id: v.id } });
  const task = (lesson?.schedule as unknown as LessonView)?.material?.tasks[
    v.index
  ];
  if (!task) return fail(404);
  try {
    const audio = await new OpenAI({
      timeout: 8000,
      maxRetries: 0,
    }).audio.speech.create({
      model: "tts-1",
      voice: "nova",
      input: task.steps.map((s) => s[v.language]).join(" "),
    });
    return new Response(await audio.arrayBuffer(), {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
    });
  } catch {
    return fail(503);
  }
}
