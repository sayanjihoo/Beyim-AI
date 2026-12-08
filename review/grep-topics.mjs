// node --import tsx review/grep-topics.mjs — law 2: no test topic phrase in src/.
// Prints every topic (and multi-word fragment) with the number of grep hits in src/.
import { execFileSync } from "node:child_process";
import { cases } from "../tests/topic-cases.ts";
import { holdout } from "../tests/holdout-topics.ts";
import { bank, categories, subgroups } from "../src/lib/lesson/bank.ts";
const topics = [...cases.map((c) => c.topic), ...holdout.map((h) => h.topic)];
// Subject names steer skill detection; they are not lesson topics.
// Dictionary entries (concepts and group labels) are allowed by law 2.
const allowed = new Set(
  [
    "ана тілі",
    ...bank.flatMap((c) => [c.kk, c.ru]),
    ...Object.values(categories).flatMap((c) => [c[0], c[1]]),
    ...Object.values(subgroups).flatMap((s) => [...s.label]),
  ].map((s) => s.toLowerCase()),
);
let hits = 0;
for (const t of topics) {
  const parts = [t, ...t.split(/[:.,;!?=]/u).map((s) => s.trim()).filter((s) => s.split(/\s+/).length >= 2)];
  for (const f of [...new Set(parts)]) {
    let out = "";
    try {
      out = execFileSync("grep", ["-rniF", "--", f, "src"], {
        encoding: "utf8",
        env: { ...process.env, LC_ALL: "C.UTF-8" },
      });
    } catch {}
    const n = out ? out.trim().split("\n").length : 0;
    const ok = allowed.has(f.toLowerCase());
    if (!ok) hits += n;
    console.log((n ? (ok ? "DICT " : "HIT ") : "ok  ") + n + "  " + f + (n ? "\n" + out : ""));
  }
}
console.log("Total hits outside the dictionary and subject names:", hits);
