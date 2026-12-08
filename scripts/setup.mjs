import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
let env = readFileSync(existsSync(".env") ? ".env" : ".env.example", "utf8");
if (!/^TEACHER_SECRET=.{24,}$/m.test(env)) {
  const password = randomBytes(24).toString("base64url");
  env =
    env.replace(/^TEACHER_SECRET=.*$/gm, "").trimEnd() +
    "\nTEACHER_SECRET=" +
    password +
    "\n";
  writeFileSync(".env", env, { mode: 0o600 });
  console.log("Локальный пароль педагога (сохранён в .env): " + password);
}
