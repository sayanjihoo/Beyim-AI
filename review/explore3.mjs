// Round 3: odd inputs — hostile topic, very long topic, empty topic, broken backup, double clicks.
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
const url = pathToFileURL(resolve("dist/index.html")).href;
const out = resolve("review/evidence/explore");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QADAM_CHROMIUM || undefined });
const problems = [];
const ctx = await browser.newContext({ offline: true, viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
page.on("pageerror", (e) => problems.push("pageerror " + e.message));
page.on("console", (m) => m.type() === "error" && problems.push("console " + m.text()));
page.on("dialog", (d) => { problems.push("dialog " + d.message()); d.dismiss(); });
const log = (m) => console.log("·", m);
const topics = [
  '<img src=x onerror=alert(1)>',
  "А".repeat(600),
  "   ",
  "🍎🍎🍎",
  "Алмаларды санау; DROP TABLE students;",
  "5 + 5",
  "9 + 9",
  "Счёт до 100",
  "санау",
];
try {
  await page.goto(url);
  for (const topic of topics) {
    await page.getByRole("button", { name: "Сабақ", exact: true }).first().click();
    if (await page.getByRole("button", { name: "Жаңа сабақ" }).count()) await page.getByRole("button", { name: "Жаңа сабақ" }).click();
    const field = page.getByLabel("Тақырып және мақсат");
    await field.fill(topic);
    const value = await field.inputValue();
    const btn = page.getByRole("button", { name: "Бейімдеу", exact: true });
    const disabled = await btn.isDisabled();
    if (!disabled) { await btn.dblclick(); await page.waitForTimeout(400); }
    const body = (await page.locator("main").innerText()).slice(0, 4000);
    const opened = await page.getByRole("button", { name: "Оқушы режимін ашу" }).count();
    const errorText = (await page.locator('[role="alert"]').allInnerTexts()).join(" | ");
    log(JSON.stringify(topic.slice(0, 30)) + " len=" + value.length + " disabled=" + disabled + " lesson=" + opened + " alert=" + errorText.slice(0, 160));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    if (overflow) problems.push("horizontal overflow for " + topic.slice(0, 20));
    if (/undefined|NaN|\[object/.test(body)) problems.push("bad text for " + topic.slice(0, 20) + ": " + body.match(/.{0,40}(undefined|NaN|\[object).{0,40}/)[0]);
  }
  await page.screenshot({ path: resolve(out, "r3-last.png"), fullPage: true });
  // Broken backup
  await page.getByRole("button", { name: "Баптаулар" }).first().click();
  const bad = resolve(out, "broken.json");
  for (const [name, content] of [["not json", "{oops"], ["wrong shape", JSON.stringify({ hello: 1 })], ["array", "[1,2,3]"]]) {
    writeFileSync(bad, content);
    const input = page.locator('input[type="file"]').first();
    await input.setInputFiles(bad);
    await page.waitForTimeout(400);
    const msg = (await page.locator('[role="alert"], [role="status"]').allInnerTexts()).join(" | ");
    log("restore " + name + " → " + msg.slice(0, 160));
  }
  // App still works after a bad restore
  await page.getByRole("button", { name: "Оқушылар" }).first().click();
  const rows = await page.locator("table tbody tr, .student").count();
  log("students visible after bad restores: " + rows);
} catch (e) {
  problems.push("script " + e.message.split("\n")[0]);
}
await browser.close();
console.log(problems.length ? "PROBLEMS:\n" + problems.join("\n") : "no problems");
