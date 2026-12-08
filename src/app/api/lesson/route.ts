import { db, allowed, fail } from "../../../lib/server";
import { inputSchema, acceptable } from "../../../lib/lesson/material";
import { nextAdaptation } from "../../../lib/adaptation/from-db";
import { effectiveSkill } from "../../../lib/lesson/offline";
import { generate } from "../../../lib/lesson/generate";
import type { LessonView } from "../../../lib/lesson/session";
import type { Prisma } from "@prisma/client";
export async function POST(req: Request) {
  if (!(await allowed(req))) return fail(401);
  const parsed = inputSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !acceptable(parsed.data.topic)) return fail(422);
  const v = {
    ...parsed.data,
    skill: effectiveSkill(parsed.data.skill, parsed.data.topic),
  };
  const existing = await db.lesson.findUnique({ where: { id: v.requestId } });
  if (existing) {
    if (
      existing.studentCode !== v.code ||
      existing.skill !== v.skill ||
      existing.topic !== v.topic
    )
      return fail(409);
    return Response.json(existing.schedule);
  }
  if (!(await db.student.findUnique({ where: { code: v.code } })))
    return fail(404);
  const { params } = await nextAdaptation(db, v.code, v.skill);
  const output = await generate(v, params);
  if (!output.material.tasks.length) return fail(400);
  const saved = await db.$transaction(async (tx) => {
    const copy = await tx.lesson.findUnique({ where: { id: v.requestId } });
    if (copy) return copy.schedule;
    const prev = await tx.lesson.aggregate({
      where: { studentCode: v.code },
      _max: { sequence: true },
    });
    const view: LessonView = {
      id: v.requestId,
      code: v.code,
      skill: v.skill,
      params,
      sequence: (prev._max.sequence ?? 0) + 1,
      ...output,
    };
    await tx.lesson.create({
      data: {
        id: view.id,
        studentCode: v.code,
        sequence: view.sequence,
        skill: v.skill,
        topic: v.topic,
        language: v.language,
        params: { ...params },
        schedule: view as unknown as Prisma.InputJsonValue,
        tasks: {
          create: output.material.tasks.map((content, i) => ({
            position: i + 1,
            content,
          })),
        },
      },
    });
    return view;
  });
  return Response.json(saved);
}
