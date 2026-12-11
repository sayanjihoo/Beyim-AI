// Round 2: PIN, backup → wipe → restore (journal keeps notes and answers from home), demo reset.
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { mkdirSync, readFileSync } from "node:fs";
const url = pathToFileURL(resolve("dist/index.html")).href;
const out = resolve("review/evidence/explore");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QADAM_CHROMIUM || undefined });
const problems = [];
const ctx = await browser.newContext({ offline: true, viewport: { width: 1280, height: 800 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on("pageerror", (e) => problems.push("pageerror " + e.message));
page.on("console", (m) => m.type() === "error" && problems.push("console " + m.text()));
const log = (m) => console.log("·", m);
try {
  await page.goto(url);
  await page.getByRole("button", { name: "Оқушылар" }).first().click();
  await page.getByRole("button", { name: "Жаңа оқушы қосу" }).click();
  await page.getByRole("button", { name: "Сақтау", exact: true }).click();
  await page.getByRole("button", { name: "Сабақ дайындау" }).first().click();
  await page.getByLabel("Тақырып және мақсат").fill("Алмаларды санау");
  await page.getByRole("button", { name: "Бейімдеу", exact: true }).click();
  await page.getByRole("button", { name: "Оқушы режимін ашу" }).click();
  const total = Number((await page.locator(".topline span").last().textContent()).split("/")[1]);
  for (let i = 0; i < total; i++) { await page.waitForTimeout(460); await page.getByRole("button", { name: i === total - 1 ? "Аяқтау" : "Келесі", exact: true }).click(); }
  for (const g of await page.getByRole("group").all()) await g.getByRole("button", { name: "Өздігінен", exact: true }).click();
  await page.getByRole("button", { name: "Нәтижені сақтау" }).click();
  const href = await page.getByRole("link", { name: "Карточканы ашу" }).getAttribute("href");
  const token = /h-([0-9A-F]{6})$/.exec(href)[1];
  await page.getByRole("button", { name: "Оқушылар" }).first().click();
  await page.getByLabel(/WhatsApp-та жіберген/).fill("Қадам · үй жаттығуы: қиын болды ⚠️ · H-" + token);
  await page.getByRole("button", { name: "Журналға жазу" }).click();
  await page.getByRole("button", { name: "Журнал D-01", exact: true }).click();
  await page.getByLabel("Педагог жазбасы").first().fill("Саусағымен көрсетті.");
  await page.getByRole("button", { name: "Жазбаны сақтау" }).first().click();
  await page.getByText("Сақталды").first().waitFor();
  log("lesson + home answer + note");
  // PIN
  await page.getByRole("button", { name: "Баптаулар" }).first().click();
  await page.getByLabel("Жаңа PIN (4–6 сан)").fill("2580");
  await page.getByLabel("PIN-ді қайталаңыз").fill("2580");
  await page.getByRole("button", { name: "PIN орнату" }).click();
  await page.getByText("PIN орнатылды.").waitFor();
  // Backup
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Көшірмені жүктеу" }).click()]);
  const file = resolve(out, "backup.json");
  await dl.saveAs(file);
  const backup = JSON.parse(readFileSync(file, "utf8"));
  const txt = JSON.stringify(backup);
  if (!txt.includes("Саусағымен көрсетті.")) problems.push("backup lost the teacher's note");
  if (!txt.includes('"HARD"')) problems.push("backup lost the answer from home");
  if (txt.includes("A-07")) problems.push("backup contains demo students");
  log("backup: " + Math.round(txt.length / 1024) + " KB, suggested name " + dl.suggestedFilename());
  // A new tab (a new session) must ask for the PIN.
  const tab = await ctx.newPage();
  await tab.goto(url);
  await tab.getByLabel(/PIN/).first().fill("1111");
  await tab.getByRole("button", { name: "Кіру" }).click();
  await tab.getByText("PIN дұрыс емес.").waitFor();
  await tab.getByLabel(/PIN/).first().fill("2580");
  await tab.getByRole("button", { name: "Кіру" }).click();
  await tab.getByRole("button", { name: "Оқушылар" }).first().waitFor();
  await tab.close();
  log("PIN lock works in a new tab");
  if (false) {
  await page.getByLabel(/PIN/).first().fill("1111");
  await page.getByRole("button", { name: "Кіру" }).click();
  await page.getByText("PIN дұрыс емес.").waitFor();
  await page.getByLabel(/PIN/).first().fill("2580");
  await page.getByRole("button", { name: "Кіру" }).click();
  }
  // Wipe and restore
  await page.getByRole("button", { name: "Баптаулар" }).first().click();
  await page.getByRole("button", { name: "Құрылғыдағы барлық деректерді өшіру" }).click();
  await page.getByRole("button", { name: "Иә, бәрін өшіру" }).click();
  await page.waitForTimeout(800);
  await page.getByRole("button", { name: "Баптаулар" }).first().click().catch(() => {});
  await page.locator('input[type="file"]').setInputFiles(file);
  await page.waitForTimeout(800);
  await page.getByRole("button", { name: "Оқушылар" }).first().click();
  await page.getByRole("button", { name: "Журнал D-01", exact: true }).click();
  await page.getByText("Саусағымен көрсетті.").first().waitFor({ timeout: 4000 }).catch(() => problems.push("note missing after restore"));
  await page.getByText("⚠️ қиын болды").first().waitFor({ timeout: 4000 }).catch(() => problems.push("home answer missing after restore"));
  log("restore checked");
  await page.screenshot({ path: out + "/r2-journal-restored.png", fullPage: true });
} catch (e) {
  problems.push("FAILED " + e.message.split("\n")[0]);
  await page.screenshot({ path: out + "/r2-failure.png", fullPage: true });
}
await browser.close();
console.log(problems.length ? "PROBLEMS:\n" + problems.join("\n") : "no problems");
