import { PrismaClient } from "@prisma/client";
import { adapt } from "../src/lib/adaptation/engine";
import { profiles, outcomes } from "../src/lib/fixtures";

const db = new PrismaClient();
try {
  await db.$transaction(async (tx) => {
    for (const [i, p] of profiles.entries()) {
      await tx.student.upsert({
        where: { code: p.code },
        create: p,
        update: {},
      });
      const { params } = adapt(p, "COUNT", []);
      const kk = p.language === "kk";
      const prompt = ["Санын айт.", "Санды көрсет.", "Напиши число."][i];
      const icon = ["🐈", "🍃", "⭐"][i];
      const date = new Date("2026-12-08T08:00:00Z");
      await tx.lesson.upsert({
        where: { studentCode_sequence: { studentCode: p.code, sequence: 1 } },
        update: {},
        create: {
          studentCode: p.code,
          sequence: 1,
          skill: "COUNT",
          language: p.language,
          topic: kk ? "Беске дейін санау" : "Счёт до пяти",
          params: { ...params },
          createdAt: date,
          completedAt: new Date(date.getTime() + 300000),
          schedule: kk
            ? ["Қара", "Сана", "Жауап бер"]
            : ["Посмотри", "Посчитай", "Ответь"],
          tasks: {
            create: outcomes[i].map((outcome, j) => ({
              position: j + 1,
              outcome,
              content: {
                prompt,
                objects: icon.repeat(j + 1),
                expected: j + 1,
                answerFormat: p.answerFormat,
                choices: p.answerFormat === "POINT" ? [1, 2, 3] : [],
              },
            })),
          },
        },
      });
    }
  });
  console.log("Seed ready: A-07, B-12, C-03");
} finally {
  await db.$disconnect();
}
