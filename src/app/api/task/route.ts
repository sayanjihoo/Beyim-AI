import { db, allowed, fail } from "../../../lib/server";
import { editSchema, applyEdit } from "../../../lib/lesson/session";
import type { LessonView } from "../../../lib/lesson/session";
import type { Prisma } from "@prisma/client";
// The teacher edits one task before the child sees it; the validator checks the result again.
export async function POST(req: Request) {
  if (!(await allowed(req))) return fail(401);
  const parsed = editSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(422);
  const v = parsed.data;
  return db.$transaction(async (tx) => {
    const lesson = await tx.lesson.findUnique({
      where: { id: v.id },
      include: { tasks: true },
    });
    if (!lesson) return fail(404);
    if (lesson.completedAt) return fail(409);
    const view = lesson.schedule as unknown as LessonView;
    const result = applyEdit(view, v.index, v.task);
    if ("problems" in result)
      return Response.json({ error: 422, problems: result.problems }, { status: 422 });
    const row = lesson.tasks.find((t) => t.position === v.index + 1);
    if (!row) return fail(404);
    await tx.task.update({
      where: { id: row.id },
      data: { content: v.task as unknown as Prisma.InputJsonValue },
    });
    await tx.lesson.update({
      where: { id: v.id },
      data: { schedule: result.view as unknown as Prisma.InputJsonValue },
    });
    return Response.json(result.view);
  });
}
