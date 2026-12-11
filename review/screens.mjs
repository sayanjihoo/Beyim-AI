// node review/screens.mjs [outDir] — fresh screenshots of every screen of dist/index.html, offline.
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import { audit, focusWalk } from "./a11y-audit.mjs";

const out = process.argv[2] ?? "review/evidence/screens";
mkdirSync(out, { recursive: true });
const url = pathToFileURL(resolve("dist/index.html")).href;
const browser = await chromium.launch({ executablePath: process.env.QADAM_CHROMIUM || undefined });
const report = [];
const shot = async (page, name) => {
  await page.mouse.move(0, 0);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  const a = await audit(page, name);
  const f = await focusWalk(page, name);
  report.push({ ...a, focus: f });
  console.log(name);
};
try {
  const ctx = await browser.newContext({ offline: true, viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(url);
  // The child screen ignores a second tap within 450 ms (double-tap guard): pause like a person.
  const press = async (name) => {
    if (/^(Келесі|Аяқтау|Дальше|Завершить)$/.test(name)) await page.waitForTimeout(460);
    return page.getByRole("button", { name, exact: true }).first().click();
  };
  const lesson = async (topic) => {
    await page.getByLabel("Тақырып және мақсат").fill(topic);
    await press("Бейімдеу");
    await page.getByRole("button", { name: "Оқушы режимін ашу" }).waitFor();
  };
  await page.getByLabel("Оқушы").waitFor();
  await shot(page, "01-teacher-create");
  await page.getByLabel("Тақырып және мақсат").fill("Архитектурный ансамбль");
  await press("Бейімдеу");
  await page.getByRole("alert").waitFor();
  await shot(page, "02-unknown-topic");
  await lesson("Шарларды 7-ге дейін санау");
  await shot(page, "03-prepare-count");
  await page.getByRole("button", { name: "Өңдеу" }).first().click();
  await shot(page, "04-edit-task");
  await press("Болдырмау");
  await press("Оқушы режимін ашу");
  for (let i = 0; i < 3; i++) await press("Келесі");
  await shot(page, "05-child-count-frame");
  await press("Сабаққа");
  await press("Жаңа сабақ");
  await press("Топтау");
  await lesson("Жабайы және үй жануарлары");
  await press("Оқушы режимін ашу");
  await shot(page, "06-child-classify");
  await press("Сабаққа");
  await press("Жаңа сабақ");
  await page.getByLabel("Оқушы").selectOption("B-12");
  await press("Оқу");
  await lesson("Апам мен атам ауылда тұрады");
  await shot(page, "07-prepare-read-note");
  await press("Оқушы режимін ашу");
  const opt = page.locator(".answers button").first();
  await opt.click();
  await shot(page, "08-child-read-feedback");
  for (let i = 0; i < 3; i++) await press(i === 2 ? "Аяқтау" : "Келесі");
  await shot(page, "09-rate");
  for (const field of await page.getByRole("group").all())
    await field.getByRole("button", { name: "Көмекпен", exact: true }).click();
  await press("Нәтижені сақтау");
  await page.getByRole("img", { name: "Карточканың QR-коды" }).waitFor();
  await shot(page, "10-result-next-lesson");
  const link = await page.getByRole("link", { name: "Карточканы ашу" }).getAttribute("href");
  await press("Келесі сабақты дайындау");
  await page.getByRole("button", { name: "Оқушы режимін ашу" }).waitFor();
  await press("Жаңа сабақ");
  await page.getByLabel("Оқушы").selectOption("A-07");
  await press("Санау");
  await lesson("Алмаларды санау");
  await press("Оқушы режимін ашу");
  for (let i = 0; i < 4; i++) await press(i === 3 ? "Аяқтау" : "Келесі");
  for (const field of await page.getByRole("group").all())
    await field.getByRole("button", { name: "Өздігінен", exact: true }).click();
  await press("Нәтижені сақтау");
  await page.getByRole("img", { name: "Карточканың QR-коды" }).waitFor();
  await shot(page, "12-result-chart-two-lessons");
  // 2.1 life skills: daily routine and emotions on the child screen.
  for (const [name, skill, topic, pickAnswer] of [
    ["18-child-routine", "Күн тәртібі", "Қол жуу", "🧼 Қолды сабында"],
    ["19-child-emotion", "Сезімдер", "Сезімдерді тану", "😊 Қуанады"],
  ]) {
    const life = await (await browser.newContext({ offline: true, viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2 })).newPage();
    await life.goto(url);
    await life.getByLabel("Оқушы").selectOption("B-12");
    await life.getByRole("button", { name: skill, exact: true }).click();
    if (name === "18-child-routine") await shot(life, "17b-teacher-six-skills");
    await life.getByLabel("Тақырып және мақсат").fill(topic);
    await life.getByRole("button", { name: "Бейімдеу", exact: true }).click();
    await life.getByRole("button", { name: "Оқушы режимін ашу" }).click();
    await life.getByRole("button", { name: pickAnswer, exact: true }).click();
    await life.locator(".feedback").waitFor();
    await shot(life, name);
  }
  // 2.3: decline a change, the parent's answer pasted by the teacher, the student's journal.
  {
    const j = await (await browser.newContext({ offline: true, viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2 })).newPage();
    await j.goto(url);
    await j.getByLabel("Оқушы").selectOption("A-07");
    await j.getByLabel("Тақырып және мақсат").fill("Алмаларды санау");
    await j.getByRole("button", { name: "Бейімдеу", exact: true }).click();
    await j.getByRole("button", { name: "Оқушы режимін ашу" }).click();
    for (let i = 0; i < 4; i++) { await j.waitForTimeout(460); await j.getByRole("button", { name: i === 3 ? "Аяқтау" : "Келесі", exact: true }).click(); }
    for (const g of await j.getByRole("group").all()) await g.getByRole("button", { name: "Өздігінен" }).click();
    await j.getByRole("button", { name: "Нәтижені сақтау" }).click();
    await j.getByRole("button", { name: "Өзгертпеу" }).first().click();
    await j.getByText("Сіз бұл өзгерісті қабылдамадыңыз").first().waitFor();
    await shot(j, "20-result-teacher-declined");
    const card = await j.getByRole("link", { name: "Карточканы ашу" }).getAttribute("href");
    const token = /h-([0-9A-F]{6})$/.exec(card)[1];
    await j.getByRole("button", { name: "Оқушылар" }).first().click();
    await j.getByLabel(/WhatsApp-та жіберген хабарламаны/).fill("Бейім · үй жаттығуы: шықты ✅ · H-" + token);
    await j.getByRole("button", { name: "Журналға жазу" }).click();
    await j.getByText(/Журналға жазылды/).waitFor();
    await shot(j, "21-students-home-answer");
    await j.getByRole("button", { name: "Журнал A-07", exact: true }).click();
    await j.getByRole("heading", { name: /Журнал · Оқушы A-07/ }).waitFor();
    await shot(j, "22-journal");
    const phone = await (await browser.newContext({ offline: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
    await phone.goto(url + "#home/COUNT/apple/kk/h-" + token);
    await phone.getByRole("link", { name: "✅ Шықты" }).waitFor();
    await shot(phone, "23-parent-card-answer");
  }
  const parent = await (await browser.newContext({ offline: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
  await parent.goto(link);
  await parent.getByRole("heading", { level: 1 }).waitFor();
  await shot(parent, "11-parent-card-phone");
  // Lock screen after five wrong PINs, with the "forgot PIN" way out open.
  const lockCtx = await browser.newContext({ offline: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const lock = await lockCtx.newPage();
  await lock.goto(url);
  await lock.getByRole("button", { name: "Баптаулар" }).first().click();
  await lock.getByLabel("Жаңа PIN (4–6 сан)").fill("2580");
  await lock.getByLabel("PIN-ді қайталаңыз").fill("2580");
  await lock.getByRole("button", { name: "PIN орнату" }).click();
  await lock.getByText("PIN орнатылды.").waitFor();
  const locked = await lockCtx.newPage();
  await locked.goto(url);
  for (let i = 0; i < 5; i++) {
    await locked.getByLabel("PIN").fill("1111");
    await locked.getByRole("button", { name: "Кіру" }).click();
    await locked.getByRole("alert").waitFor();
  }
  await locked.getByRole("button", { name: "PIN-ді ұмыттыңыз ба?" }).click();
  await shot(locked, "24-lock-forgot-pin");
  // 2.5: registration and «Менің сыныбым» on a phone.
  const regCtx = await browser.newContext({ offline: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const reg = await regCtx.newPage();
  await reg.goto(url);
  await reg.getByRole("button", { name: "Тіркелу және өз оқушымды қосу" }).click();
  await reg.getByRole("button", { name: "Дефектолог" }).click();
  await reg.getByLabel("Атыңыз (міндетті емес)").fill("Айгүл Серікқызы");
  await reg.getByLabel("Сынып немесе топ (міндетті емес)").fill("2 «Б» инклюзив");
  await shot(reg, "25-register");
  await reg.getByRole("button", { name: "Әрі қарай" }).click();
  await reg.getByRole("button", { name: "Кейінірек" }).click();
  await reg.getByRole("button", { name: "Бірінші оқушыны қосу" }).click();
  await reg.getByLabel("Оқушы коды").fill("D-01");
  await reg.getByRole("button", { name: "Сақтау", exact: true }).click();
  await reg.getByRole("heading", { name: "Менің сыныбым" }).waitFor();
  await shot(reg, "26-my-class");
  // Keyboard only: Tab to controls, Space on an answer, Enter on "next", Enter on a group card.
  const kb = await (await browser.newContext({ offline: true, viewport: { width: 1100, height: 900 } })).newPage();
  await kb.goto(url);
  const tabTo = async (pred, max = 60) => {
    for (let i = 0; i < max; i++) {
      await kb.keyboard.press("Tab");
      if (await kb.evaluate(pred)) return true;
    }
    return false;
  };
  const keyboard = [];
  const step = (what, ok) => { keyboard.push({ what, ok: Boolean(ok) }); };
  step("Tab → тема", await tabTo(() => document.activeElement?.id === "topic" || document.activeElement?.tagName === "TEXTAREA"));
  await kb.keyboard.type("Шарларды 7-ге дейін санау");
  step("Tab → «Бейімдеу», Enter", await tabTo(() => document.activeElement?.textContent?.trim() === "Бейімдеу"));
  await kb.keyboard.press("Enter");
  await kb.getByRole("button", { name: "Оқушы режимін ашу" }).waitFor();
  step("Tab → «Оқушы режимін ашу», Space", await tabTo(() => document.activeElement?.textContent?.includes("Оқушы режимін ашу")));
  await kb.keyboard.press("Space");
  await kb.getByText("1 / 4").waitFor();
  step("Tab → вариант ответа, Space", await tabTo(() => document.activeElement?.closest(".answers") !== null));
  await kb.keyboard.press("Space");
  step("обратная связь появилась", await kb.locator(".feedback").count());
  step("Tab → «Келесі», Enter", await tabTo(() => document.activeElement?.textContent?.trim() === "Келесі"));
  await kb.keyboard.press("Enter");
  step("перешли к 2 / 4", await kb.getByText("2 / 4").count());
  report.push({ screen: "keyboard", keyboard });
  writeFileSync(process.env.QADAM_A11Y_JSON || "review/evidence/a11y.json", JSON.stringify(report, null, 2) + "\n");
  const screens = report.filter((r) => r.screen !== "keyboard");
  const mark = (ok) => (ok ? "[x]" : "[ ]");
  const sum = (f) => screens.reduce((n, r) => n + f(r), 0);
  const contrastBad = screens.flatMap((r) => r.contrast.map((c) => `${r.screen}: ${c}`));
  const smallBad = screens.flatMap((r) => r.small.map((c) => `${r.screen}: ${c}`));
  const focusBad = screens.flatMap((r) => r.focus.missing.map((c) => `${r.screen}: ${c}`));
  const reach = screens.filter((r) => r.focus.focused !== r.controls - r.disabled).map((r) => `${r.screen}: ${r.focus.focused} из ${r.controls - r.disabled}`);
  const native = screens.flatMap((r) => [...r.nonNative, ...r.clickDivs].map((c) => `${r.screen}: ${c}`));
  const lines = [
    "Бейім AI 2.4 — доступность (dist/index.html, Chromium без сети, автоматическая проверка review/screens.mjs)",
    `Экранов: ${screens.length}; скриншоты: review/evidence/screens/*.png; сырые данные: review/evidence/a11y.json`,
    "",
    `${mark(!contrastBad.length)} Контраст текста WCAG AA (4.5:1, крупный 3:1): проверено ${sum((r) => r.textChecked)} текстовых элементов, нарушений ${contrastBad.length}`,
    ...contrastBad.map((x) => "    " + x),
    `${mark(!smallBad.length)} Кнопки, ссылки и поля не меньше 48×48 px: проверено ${sum((r) => r.controls)} элементов, меньше нормы ${smallBad.length}`,
    ...smallBad.map((x) => "    " + x),
    `${mark(!focusBad.length)} Видимый фокус (:focus-visible, обводка ≥2px) у каждого элемента при Tab: ${sum((r) => r.focus.focused)} переходов, без обводки ${focusBad.length}`,
    ...focusBad.map((x) => "    " + x),
    `${mark(!reach.length)} Все активные элементы достижимы с клавиатуры (Tab), неактивные (disabled) пропускаются`,
    ...reach.map((x) => "    " + x),
    `${mark(!native.length)} Только родные button/a/input/select/textarea/summary — Enter и пробел работают без своих обработчиков`,
    ...native.map((x) => "    " + x),
    "    Сценарий только с клавиатуры:",
    ...report.find((r) => r.screen === "keyboard").keyboard.map((k) => `    ${mark(k.ok)} ${k.what}`),
    "",
    "Вручную (не автоматизировано): озвучка экранным диктором не проверялась; [ЗАПОЛНИТЬ КОМАНДЕ: проверка с NVDA/TalkBack, если будет время].",
  ];
  writeFileSync("review/evidence/a11y.txt", lines.join("\n") + "\n");
  if ([contrastBad, smallBad, focusBad, reach, native].some((x) => x.length) || report.at(-1).keyboard.some((k) => !k.ok)) process.exitCode = 1;
} finally {
  await browser.close();
}
