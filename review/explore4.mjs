// Round 4: the smallest phone (320 px), language switch in the middle of a lesson, a name typed as a student code.
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { mkdirSync } from "node:fs";
const url = pathToFileURL(resolve("dist/index.html")).href;
const out = resolve("review/evidence/explore");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QADAM_CHROMIUM || undefined });
const problems = [];
const log = (m) => console.log("·", m);
const ctx = await browser.newContext({ offline: true, viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
page.on("pageerror", (e) => problems.push("pageerror " + e.message));
page.on("console", (m) => m.type() === "error" && problems.push("console " + m.text()));
const wide = async (where) => {
  const w = await page.evaluate(() => {
    const over = [...document.querySelectorAll("body *")].filter((el) => { const r = el.getBoundingClientRect(); return r.width && r.right > innerWidth + 1; });
    // On a phone the browser zooms the page out instead of scrolling: innerWidth grows past 320.
    return { doc: Math.max(document.documentElement.scrollWidth, innerWidth) - 320, els: over.slice(0, 4).map((e) => e.tagName + "." + e.className + " «" + (e.textContent || "").trim().slice(0, 30) + "»") };
  });
  if (w.doc > 1) problems.push(where + ": page wider by " + w.doc + "px " + w.els.join(" ; "));
};
try {
  await page.goto(url);
  await wide("start");
  for (const skill of ["Санау", "Қосу", "Оқу", "Топтау", "Сезімдер", "Күн тәртібі"]) {
    if (await page.getByRole("button", { name: "Сабаққа" }).count()) await page.getByRole("button", { name: "Сабаққа" }).click();
    await page.getByRole("button", { name: "Сабақ", exact: true }).first().click();
    if (await page.getByRole("button", { name: "Жаңа сабақ" }).count()) await page.getByRole("button", { name: "Жаңа сабақ" }).click();
    await page.getByRole("button", { name: skill, exact: true }).click();
    const example = await page.locator(".small").first().innerText();
    const topic = (example.match(/«([^»]+)»/) ?? [])[1] ?? skill;
    await page.getByLabel("Тақырып және мақсат").fill(topic);
    await page.getByRole("button", { name: "Бейімдеу", exact: true }).click();
    await page.getByRole("button", { name: "Оқушы режимін ашу" }).waitFor();
    await wide(skill + " teacher");
    await page.screenshot({ path: out + "/w320-" + skill + "-teacher.png", fullPage: true });
    await page.getByRole("button", { name: "Оқушы режимін ашу" }).click();
    await wide(skill + " child");
    await page.screenshot({ path: out + "/w320-" + skill + "-child.png", fullPage: true });
    // switch language mid-lesson: the task must stay the same and in Russian
    const before = await page.locator(".topline span").last().textContent();
    await page.getByRole("button", { name: "РУС" }).click();
    const after = await page.locator(".topline span").last().textContent();
    if (before !== after) problems.push(skill + ": language switch moved the task " + before + " → " + after);
    const kkLeft = await page.locator("main").innerText();
    const kkWords = (kkLeft.match(/[ӘәҒғҚқҢңӨөҰұҮүҺһІі][\p{L}]*/gu) ?? []).filter((w) => !/Қадам/.test(w));
    if (kkWords.length) problems.push(skill + ": Kazakh left after РУС: " + [...new Set(kkWords)].slice(0, 6).join(", "));
    await wide(skill + " child ru");
    await page.getByRole("button", { name: "ҚАЗ" }).click();
    log(skill + " ok (" + topic + ")");
  }
  // A name typed where a code goes
  if (await page.getByRole("button", { name: "Сабаққа" }).count()) await page.getByRole("button", { name: "Сабаққа" }).click();
  await page.getByRole("button", { name: "Оқушылар" }).first().click();
  await page.getByRole("button", { name: "Жаңа оқушы қосу" }).click();
  const code = page.getByLabel(/код/i).first();
  if (await code.count()) {
    await code.fill("Айгерім");
    await page.getByRole("button", { name: "Сақтау", exact: true }).click();
    const alert = (await page.locator('[role="alert"]').allInnerTexts()).join(" | ");
    const saved = await page.getByText("Айгерім").count();
    log("name as code → alert «" + alert.slice(0, 120) + "», visible " + saved);
    if (saved && !alert) problems.push("a child's name was saved as a code");
  } else log("no code field");
  await wide("students");
} catch (e) {
  problems.push("script " + e.message.split("\n")[0]);
  await page.screenshot({ path: out + "/w320-failure.png", fullPage: true });
}
await browser.close();
console.log(problems.length ? "PROBLEMS:\n" + problems.join("\n") : "no problems");
