import { it, expect } from "vitest";
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ensureSqlite } from "../scripts/init-sqlite.mjs";
it("creates the SQLite file in a new directory and preserves existing bytes on retry", () => {
  const dir = mkdtempSync(join(tmpdir(), "qadam-init-"));
  try {
    const file = join(dir, "nested", "test.db");
    ensureSqlite("file:" + file);
    expect(readFileSync(file).byteLength).toBe(0);
    writeFileSync(file, "sentinel");
    ensureSqlite("file:" + file);
    expect(readFileSync(file, "utf8")).toBe("sentinel");
    expect(() => ensureSqlite("other")).toThrow();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
