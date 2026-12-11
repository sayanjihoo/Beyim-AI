import {
  db,
  equal,
  fail,
  secret,
  signedIn,
  sameOrigin,
  token,
} from "../../../lib/server";
import { cookies } from "next/headers";
import { geminiConfig, geminiTopics } from "../../../lib/lesson/gemini";
export const dynamic = "force-dynamic";
export async function GET() {
  if (!(await signedIn())) return fail(401);
  const gemini = geminiConfig();
  return Response.json({
    profiles: await db.student.findMany({ orderBy: { code: "asc" } }),
    ai: !!(gemini || process.env.OPENAI_API_KEY),
    ...(gemini ? { geminiTopics } : {}),
  });
}
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403);
  const body = await req.json().catch(() => null);
  if (typeof body?.password !== "string" || !equal(body.password, secret()))
    return fail(401);
  const end = String(Date.now() + 8 * 3600000);
  (await cookies()).set("qadam_session", end + "." + token("login", end), {
    httpOnly: true,
    sameSite: "strict",
    secure: new URL(req.url).protocol === "https:",
    path: "/",
    maxAge: 28800,
  });
  return Response.json({ ok: true });
}
export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return fail(403);
  (await cookies()).delete("qadam_session");
  return Response.json({ ok: true });
}
