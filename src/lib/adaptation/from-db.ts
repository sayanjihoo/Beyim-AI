import type { PrismaClient } from "@prisma/client";
import { adapt } from "./engine";
import type { Skill } from "./types";

export async function nextAdaptation(
  db: PrismaClient,
  code: string,
  skill: Skill,
) {
  const { lessons, ...profile } = await db.student.findUniqueOrThrow({
    where: { code },
    include: {
      lessons: {
        where: { skill, completedAt: { not: null } },
        select: {
          sequence: true,
          tasks: { select: { position: true, outcome: true } },
        },
      },
    },
  });
  const marks = lessons.flatMap((lesson) =>
    lesson.tasks.map((task) => {
      if (!task.outcome)
        throw new Error("Completed lesson contains an unmarked task");
      return {
        studentCode: code,
        skill,
        sequence: lesson.sequence,
        position: task.position,
        outcome: task.outcome,
      };
    }),
  );
  return adapt(profile, skill, marks);
}
