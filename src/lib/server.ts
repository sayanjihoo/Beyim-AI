import { PrismaClient } from "@prisma/client";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
const globalDb = globalThis as unknown as { qadamDb?: PrismaClient };
export const db = (globalDb.qadamDb ??= new PrismaClient());
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export function equal(a: string, b: string) {
  return timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));
}
export function secret() {
  const v = process.env.TEACHER_SECRET;
  if (!v || v.length < 24) throw new Error("Configure TEACHER_SECRET");
  return v;
}
export function token(domain: string, id: string) {
  return createHmac("sha256", secret())
    .update(domain + ":" + id)
    .digest("base64url");
}
export async function signedIn() {
  const value = (await cookies()).get("qadam_session")?.value || "";
  const [end, sig] = value.split(".");
  return Number(end) > Date.now() && !!sig && equal(token("login", end), sig);
}
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  return !origin || new URL(origin).host === req.headers.get("host");
}
export const fail = (status: number) =>
  Response.json({ error: status }, { status });
export async function allowed(req: Request) {
  return sameOrigin(req) && (await signedIn());
}
