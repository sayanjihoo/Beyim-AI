// From the project root: node review/verify-dist.mjs [public URL]
// Without a URL it opens dist/index.html with the network switched off.
// Chromium: QADAM_CHROMIUM=/path/to/chrome, otherwise Playwright's default browser.
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const url = process.argv[2] ?? pathToFileURL(resolve("dist/index.html")).href;
const offline = url.startsWith("file:");
const browser = await chromium.launch({
  executablePath: process.env.QADAM_CHROMIUM || undefined,
});
const log = (...a) => console.log(...a);
const newPage = async () => {
  const ctx = await browser.newContext({
    offline,
    viewport: { width: 820, height: 1180 },
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.errors = errors;
  return page;
};
try {
  const page = await newPage();
  const response = await page.goto(url, { timeout: 60000 });
  if (!offline) {
    const headers = response.request().headers();
    assert.equal(response.status(), 200);
    assert.ok(!("cookie" in headers) && !("authorization" in headers));
    log("HTTP", response.status(), "anonymous request");
  }
  // The child screen ignores a second tap within 450 ms (double-tap guard): pause like a person.
  const press = async (name) => {
    if (/^(Келесі|Аяқтау|Дальше|Завершить)$/.test(name)) await page.waitForTimeout(460);
    return page.getByRole("button", { name, exact: true }).first().click();
  };
  const lesson = async (topic) => {
    await page.getByLabel("Тақырып және мақсат").fill(topic);
    await press("Бейімдеу");
  };
  // Pictures are images with the emoji as alt text: read them back as characters.
  const visuals = () =>
    page.locator(".taskvis").evaluateAll((els) =>
      els.map((el) => {
        const c = el.cloneNode(true);
        c.querySelectorAll("img.emo").forEach((i) => i.replaceWith(i.alt));
        return c.textContent.trim();
      }),
    );

  await lesson("Ана тілі: Менің отбасым. Әке, шеше, бала.");
  assert.deepEqual((await visuals()).slice(0, 3), ["әке", "шеше", "бала"]);
  log("READ kk: әке, шеше, бала");
  await press("Жаңа сабақ");

  await lesson("Апам мен атам ауылда тұрады");
  assert.deepEqual((await visuals()).slice(0, 2), ["апа", "ата"]);
  assert.ok(!(await visuals()).includes("әпке"));
  await page.getByRole("note").getByText("Тақырыптан танылды: апа, ата").waitFor();
  log("READ kk: апа, ата (not әпке); teacher note shows what was recognised");
  await page.getByRole("button", { name: "Өңдеу" }).first().click();
  const form = page.getByRole("form", { name: "Тапсырманы өңдеу 1" });
  const step = form.getByRole("group", { name: "Қадам 1" }).getByLabel("Қаз");
  await step.fill("бір екі үш төрт бес алты жеті сегіз");
  await form.getByRole("button", { name: "Тексеріп сақтау" }).click();
  await form.getByRole("alert").getByText("сөйлемде 8 сөз").waitFor();
  await step.fill("Сөзді дауыстап оқы.");
  await form.getByRole("button", { name: "Тексеріп сақтау" }).click();
  await page.getByText("педагог өзгертті").waitFor();
  await press("Оқушы режимін ашу");
  assert.equal(await page.getByRole("heading", { level: 1 }).innerText(), "Сөзді дауыстап оқы.");
  await press("Сабаққа");
  log("Teacher edit: rejected 8-word sentence, saved valid text, child sees it");
  await press("Жаңа сабақ");

  await lesson("Қосу: 2 + 3");
  assert.equal((await visuals())[0], "🍎🍎 + 🍎🍎🍎");
  await press("Оқушы режимін ашу");
  for (let i = 0; i < 4; i++) await press(i === 3 ? "Аяқтау" : "Келесі");
  for (const field of await page.getByRole("group").all())
    await field.getByRole("button", { name: "Өздігінен", exact: true }).click();
  await press("Нәтижені сақтау");
  const link = await page
    .getByRole("link", { name: "Карточканы ашу" })
    .getAttribute("href");
  await page.getByRole("img", { name: "Карточканың QR-коды" }).waitFor();
  const parent = await newPage();
  await parent.goto(link, { timeout: 60000 });
  await parent.getByText("Қос: 2+3.", { exact: true }).waitFor();
  assert.ok(!(await parent.locator("body").innerText()).includes("A-07"));
  log("ADD: 2+3; four tasks, marks saved, parent link opened in a clean context");
  // The planned next lesson opens ready; for the next check start a new one.
  await press("Келесі сабақты дайындау");
  await page.getByRole("button", { name: "Оқушы режимін ашу" }).waitFor();
  await press("Жаңа сабақ");

  await lesson("Есептер: 3 алма қосу 4 алма");
  assert.equal((await visuals())[0], "🍎🍎🍎 + 🍎🍎🍎🍎");
  log("ADD from words: 3 алма қосу 4 алма → 3+4");
  await press("Жаңа сабақ");

  await press("Топтау");
  await lesson("Жемістер мен көкөністер");
  assert.ok((await visuals())[1].includes("сәбіз"));
  await press("Жаңа сабақ");
  await lesson("Жабайы және үй жануарлары");
  const groups = await page.locator(".task p").allInnerTexts();
  assert.ok(groups.every((g) => !/мектеп|кітап/.test(g)));
  log("CLASSIFY: fruit/vegetable; wild/domestic without unrelated groups");
  await press("Жаңа сабақ");

  await press("Санау");
  await lesson("Алмаларды 10-ға дейін санау");
  assert.equal((await visuals()).at(-1), "🍎".repeat(10));
  await press("Жаңа сабақ");
  await lesson("Шарларды 7-ге дейін санау");
  assert.equal((await visuals()).at(-1), "🎈".repeat(7));
  await press("Оқушы режимін ашу");
  for (let i = 0; i < 3; i++) await press("Келесі");
  const rows = await page.locator(".counter-row").count();
  assert.equal(rows, 2, "seven balloons are laid out in rows of five");
  await press("Сабаққа");
  log("COUNT: ten apples; seven balloons in a 5+2 frame");
  await press("Жаңа сабақ");

  await lesson("Архитектурный ансамбль");
  const notice = page.getByRole("alert");
  assert.equal(await notice.getByRole("button").count(), 4);
  await notice.getByRole("button").first().click();
  await press("Бейімдеу");
  await page.getByRole("button", { name: "Оқушы режимін ашу" }).waitFor();
  log("Unknown topic: four suggestions and a successful retry");
  assert.deepEqual(page.errors, []);
  assert.deepEqual(parent.errors, []);
  log("No page errors.");
  log("Mode:", offline ? "standalone HTML, network disabled" : "anonymous public URL");
} finally {
  await browser.close();
}
