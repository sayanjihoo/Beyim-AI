// Exploratory run of a real teacher's week on a phone, in Russian: own student, every skill,
// decline, correction, journal, note, answer from home, print, PIN, backup. Logs every page
// error and saves screenshots to review/evidence/explore/.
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
async function run(name, viewport, fn) {
  const ctx = await browser.newContext({ offline: true, viewport, deviceScaleFactor: 1, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => problems.push(`${name}: pageerror ${e.message}`));
  page.on("console", (m) => m.type() === "error" && problems.push(`${name}: console ${m.text()}`));
  let n = 0;
  const shot = async (label) => page.screenshot({ path: `${out}/${name}-${String(++n).padStart(2, "0")}-${label}.png`, fullPage: true });
  try {
    await page.goto(url);
    await fn(page, shot);
  } catch (e) {
    problems.push(`${name}: FAILED ${e.message.split("\n")[0]}`);
    await shot("failure");
  }
  // Horizontal overflow on narrow screens is a real bug on phones.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) problems.push(`${name}: page wider than the screen by ${overflow}px`);
  await ctx.close();
}

async function lesson(page, skill, topic, marks) {
  await page.getByRole("button", { name: skill, exact: true }).click();
  await page.getByLabel("Тема и цель").fill(topic);
  await page.getByRole("button", { name: "Адаптировать", exact: true }).click();
  await page.getByRole("button", { name: "Открыть режим ребёнка" }).click();
  const total = Number((await page.locator(".topline span").last().textContent()).split("/")[1]);
  for (let i = 0; i < total; i++) {
    await page.waitForTimeout(460);
    await page.getByRole("button", { name: i === total - 1 ? "Завершить" : "Дальше", exact: true }).click();
  }
  const groups = await page.getByRole("group").all();
  for (const [i, g] of groups.entries()) await g.getByRole("button", { name: marks[i % marks.length], exact: true }).click();
  await page.getByRole("button", { name: "Сохранить результат" }).click();
  await page.getByRole("heading", { name: "Следующее занятие" }).waitFor();
}

await run("phone-ru", { width: 390, height: 844 }, async (page, shot) => {
  await page.getByRole("button", { name: "Русский" }).first().click();
  await shot("start");
  await page.getByRole("button", { name: "Ученики" }).first().click();
  await page.getByRole("button", { name: "Добавить ученика" }).click();
  await shot("form");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await page.getByText(/D-01/).first().waitFor();
  log("student D-01 added");
  await page.getByRole("button", { name: "Готовить занятие" }).first().click();
  for (const [skill, topic] of [
    ["Счёт", "Считаем мячи"],
    ["Сложение", "2 + 3"],
    ["Чтение", "Семья"],
    ["Группировка", "Фрукты и овощи"],
    ["Эмоции", "Радость и грусть"],
    ["Распорядок", "Мыть руки"],
  ]) {
    await lesson(page, skill, topic, ["Самостоятельно"]);
    await shot("result-" + skill);
    const decline = page.getByRole("button", { name: "Не менять" });
    if (await decline.count()) {
      await decline.first().click();
      await page.getByText("Вы не приняли это изменение").first().waitFor();
      log(skill + ": declined a change");
    } else log(skill + ": no change proposed (first lesson)");
    await page.getByRole("button", { name: "Подготовить следующее занятие" }).click();
    await page.getByRole("button", { name: "Открыть режим ребёнка" }).waitFor();
    await page.getByRole("button", { name: "Новое занятие" }).first().click();
    await page.getByRole("button", { name: "Занятие" }).first().click();
  }
  // Correct marks of the last lesson.
  await page.getByRole("button", { name: "Распорядок", exact: true }).click();
  await page.getByLabel("Тема и цель").fill("Чистить зубы");
  await page.getByRole("button", { name: "Адаптировать", exact: true }).click();
  await page.getByRole("button", { name: "Открыть режим ребёнка" }).click();
  await shot("routine-child");
  await page.getByRole("button", { name: "Одна кнопка", exact: true }).click();
  await shot("one-button-on");
  await page.getByRole("button", { name: "Одна кнопка", exact: true }).click();
  const total = Number((await page.locator(".topline span").last().textContent()).split("/")[1]);
  for (let i = 0; i < total; i++) {
    await page.waitForTimeout(460);
    await page.getByRole("button", { name: i === total - 1 ? "Завершить" : "Дальше", exact: true }).click();
  }
  for (const g of await page.getByRole("group").all()) await g.getByRole("button", { name: "Пока трудно", exact: true }).click();
  await page.getByRole("button", { name: "Сохранить результат" }).click();
  await page.getByRole("heading", { name: "Следующее занятие" }).waitFor();
  await shot("hard-result");
  await page.getByRole("button", { name: "Исправить отметки" }).click();
  for (const g of await page.getByRole("group").all()) await g.getByRole("button", { name: "С подсказкой", exact: true }).click();
  await page.getByRole("button", { name: "Сохранить исправление" }).click();
  await page.getByRole("heading", { name: "Следующее занятие" }).waitFor();
  log("marks corrected");
  const card = await page.getByRole("link", { name: "Открыть карточку" }).getAttribute("href").catch(() => null);
  log("parent link: " + card);
  // Journal, note, answer from home.
  await page.getByRole("button", { name: "Ученики" }).first().click();
  await page.getByRole("button", { name: "Журнал D-01", exact: true }).click();
  await shot("journal");
  const note = page.getByLabel("Заметка педагога").first();
  await note.fill("Позвонить маме 87771234567");
  await page.getByRole("button", { name: "Сохранить заметку" }).first().click();
  await page.getByRole("alert").first().waitFor();
  log("unsafe note refused");
  await note.fill("Считал, показывая пальцем.");
  await page.getByRole("button", { name: "Сохранить заметку" }).first().click();
  await page.getByText("Сохранено").first().waitFor();
  const pdf = await page.pdf({ path: `${out}/journal-print.pdf` }).catch((e) => problems.push("print: " + e.message));
  void pdf;
  await page.getByRole("button", { name: "К ученикам" }).click();
  await page.getByLabel(/Вставьте сюда сообщение родителя/).fill("Қадам · упражнение дома: было трудно ⚠️ · H-000000");
  await page.getByRole("button", { name: "Записать в журнал" }).click();
  await page.getByRole("alert").first().waitFor();
  log("unknown code refused");
  await shot("students");
  // Settings: PIN and backup.
  await page.getByRole("button", { name: "Настройки" }).first().click();
  await shot("settings");
});

await run("laptop-kk", { width: 1280, height: 800 }, async (page, shot) => {
  // C-03 learns in Russian: picking the student switches the language. Switch back to Kazakh.
  await page.getByLabel("Оқушы").selectOption("C-03");
  await page.getByRole("button", { name: "Қазақша", exact: true }).click();
  for (const [skill, topic] of [
    ["Сезімдер", "Сезімдерді тану"],
    ["Күн тәртібі", "Киіну"],
    ["Оқу", "Ойыншықтар"],
  ]) {
    await page.getByRole("button", { name: skill, exact: true }).click();
    await page.getByLabel("Тақырып және мақсат").fill(topic);
    await page.getByRole("button", { name: "Бейімдеу", exact: true }).click();
    await page.getByRole("button", { name: "Оқушы режимін ашу" }).click();
    await shot("child-" + skill);
    await page.getByRole("button", { name: "Сабаққа" }).click();
    await page.getByRole("button", { name: "Жаңа сабақ" }).click();
  }
  // Unknown topic in every skill.
  for (const skill of ["Санау", "Оқу", "Топтау", "Сезімдер", "Күн тәртібі"]) {
    await page.getByRole("button", { name: skill, exact: true }).click();
    await page.getByLabel("Тақырып және мақсат").fill("Кванттық физика");
    await page.getByRole("button", { name: "Бейімдеу", exact: true }).click();
    await page.waitForTimeout(150);
    const open = await page.getByRole("button", { name: "Оқушы режимін ашу" }).count();
    if (open) problems.push(`laptop-kk: unknown topic produced a lesson in ${skill}`);
  }
  await shot("unknown-topic");
});

await run("parent-phone", { width: 360, height: 740 }, async (page, shot) => {
  await page.goto(url + "#home/ROUTINE/routine-hands/ru/h-ABC123");
  await page.getByRole("link", { name: "✅ Получилось" }).waitFor();
  await shot("parent-ru");
  await page.goto(url + "#home/EMOTION/emotion-joy-sad/kk");
  await page.getByText("Бүгін не қуантты?").waitFor();
  await shot("parent-kk-no-token");
});

await browser.close();
console.log(problems.length ? "\nPROBLEMS:\n" + problems.join("\n") : "\nno problems");
