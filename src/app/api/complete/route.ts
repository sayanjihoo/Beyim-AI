import { db, allowed, fail, hash, token } from "../../../lib/server";
import { finishSchema, points } from "../../../lib/lesson/session";
import type { LessonView, Result } from "../../../lib/lesson/session";
import { adapt } from "../../../lib/adaptation/engine";
import { cardExtras } from "../../../lib/lesson/offline";
import type { Prisma } from "@prisma/client";
export async function POST(req: Request) {
  if (!(await allowed(req))) return fail(401);
  const parsed = finishSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(422);
  const v = parsed.data;
  return db.$transaction(async (tx) => {
    const lesson = await tx.lesson.findUnique({
      where: { id: v.id },
      include: { student: true, tasks: { orderBy: { position: "asc" } } },
    });
    if (!lesson) return fail(404);
    if (lesson.tasks.length !== v.marks.length) return fail(422);
    if (v.checks && v.checks.length !== v.marks.length) return fail(422);
    const view = lesson.schedule as unknown as LessonView;
    if (!view.material) return fail(409);
    const changed = lesson.tasks.some((t, i) => t.outcome !== v.marks[i]);
    // Marks may be corrected until the next lesson of this skill is started.
    const later = await tx.lesson.count({
      where: {
        studentCode: lesson.studentCode,
        skill: lesson.skill,
        sequence: { gt: lesson.sequence },
        ...(lesson.completedAt ? {} : { completedAt: { not: null } }),
      },
    });
    if (later && (!lesson.completedAt || changed)) return fail(409);
    const card = { summary: view.material.summary, home: view.material.home };
    const key = token("parent", lesson.id);
    if (!lesson.completedAt || changed)
      for (const [i, t] of lesson.tasks.entries())
        await tx.task.update({
          where: { id: t.id },
          data: {
            outcome: v.marks[i],
            ...(v.checks && !lesson.completedAt
              ? { autoCheck: v.checks[i] as unknown as Prisma.InputJsonValue }
              : {}),
          },
        });
    if (!lesson.completedAt)
      await tx.lesson.update({
        where: { id: v.id },
        data: {
          completedAt: new Date(),
          parentCard: {
            create: {
              content: card,
              tokenHash: hash(key),
              expiresAt: new Date(Date.now() + 7 * 86400000),
            },
          },
        },
      });
    const rows = await tx.lesson.findMany({
      where: {
        studentCode: lesson.studentCode,
        completedAt: { not: null },
        sequence: { lte: lesson.sequence },
      },
      include: { tasks: true },
    });
    const history = rows.flatMap((l) =>
      l.tasks.flatMap((t) =>
        t.outcome
          ? [
              {
                studentCode: l.studentCode,
                skill: l.skill,
                sequence: l.sequence,
                position: t.position,
                outcome: t.outcome,
              },
            ]
          : [],
      ),
    );
    const a = adapt(lesson.student, lesson.skill, history);
    const result: Result = {
      params: a.params,
      decisions: a.decisions.filter((d) => d.sequence === lesson.sequence),
      points: points(history),
      card: { ...card, ...cardExtras(lesson.skill, view.variant) },
      path: "/home/" + key,
    };
    return Response.json(result);
  });
}
