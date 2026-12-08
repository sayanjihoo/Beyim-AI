import { closeSync, mkdirSync, openSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
export function ensureSqlite(url) {
  if (!url?.startsWith("file:"))
    throw Error("DATABASE_URL must use SQLite file:");
  const path = resolve(
    dirname(fileURLToPath(new URL("../prisma/schema.prisma", import.meta.url))),
    url.slice(5).split("?")[0],
  );
  mkdirSync(dirname(path), { recursive: true });
  closeSync(openSync(path, "a", 0o600));
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  ensureSqlite(process.env.DATABASE_URL);
