import { db, hash } from "../../../lib/server";
import { Parent } from "../../../components/Parent";
import type { Card, LessonView } from "../../../lib/lesson/session";
import { cardExtras } from "../../../lib/lesson/offline";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const { token } = await params;
  const c = await db.parentCard.findFirst({
    where: { tokenHash: hash(token), expiresAt: { gt: new Date() } },
    include: { lesson: { select: { skill: true, schedule: true } } },
  });
  if (!c)
    return (
      <main className="parent">
        <h1>Сілтеме жарамсыз</h1>
        <p>Срок ссылки истёк или адрес неверен.</p>
      </main>
    );
  return (
    <Parent
      card={{
        ...(c.content as unknown as Card),
        ...cardExtras(
          c.lesson.skill,
          (c.lesson.schedule as unknown as LessonView).variant,
        ),
      }}
      initial={(await searchParams).lang === "ru" ? "ru" : "kk"}
    />
  );
}
