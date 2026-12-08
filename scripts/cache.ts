import { writeFileSync } from "node:fs";
import { adapt } from "../src/lib/adaptation/engine";
import { profiles, outcomes } from "../src/lib/fixtures";
import { template } from "../src/lib/lesson/material";
const cache: Record<string, unknown> = {};
for (const [i, p] of profiles.entries())
  for (const skill of ["COUNT", "READ", "CLASSIFY"] as const) {
    const history = outcomes[i].map((outcome, j) => ({
      studentCode: p.code,
      skill: "COUNT" as const,
      sequence: 1,
      position: j + 1,
      outcome,
    }));
    const { params } = adapt(p, skill, history);
    cache[JSON.stringify([skill, params])] = template(skill, params);
  }
writeFileSync("src/lib/lesson/cache.json", JSON.stringify(cache, null, 2));
