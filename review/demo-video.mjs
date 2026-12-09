// Backup demo video for the stage (plan B): the pitch route recorded from the offline build,
// with a caption bar so it works without a speaker. Output: review/evidence/demo.webm
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { mkdirSync, renameSync, readdirSync, rmSync } from "node:fs";

const url = pathToFileURL(resolve("dist/index.html")).href;
const dir = resolve("review/evidence/video-tmp");
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QADAM_CHROMIUM || undefined });
const ctx = await browser.newContext({
  offline: true,
  viewport: { width: 1280, height: 800 },
  recordVideo: { dir, size: { width: 1280, height: 800 } },
});
const page = await ctx.newPage();
const wait = (ms) => page.waitForTimeout(ms);
// Caption bar at the bottom of the screen, kk + ru.
async function say(kk, ru, ms = 3500) {
  await page.evaluate(
    ([kk, ru]) => {
      let bar = document.getElementById("demo-caption");
      if (!bar) {
        bar = document.createElement("div");
        bar.id = "demo-caption";
        bar.style.cssText =
          "position:fixed;left:0;right:0;bottom:0;z-index:99999;padding:14px 28px;background:rgba(20,48,40,.94);color:#fff;font:600 20px/1.35 system-ui,sans-serif;pointer-events:none";
        document.body.appendChild(bar);
      }
      bar.innerHTML = kk + '<br><span style="font-weight:400;opacity:.85;font-size:17px">' + ru + "</span>";
    },
    [kk, ru],
  );
  await wait(ms);
}
async function slowScroll(y) {
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "smooth" }), y);
  await wait(900);
}

await page.goto(url);
await page.getByLabel("Оқушы").waitFor();
await say("Қадам AI — инклюзивті сынып педагогына көмекші.", "Қадам AI — помощник педагога инклюзивного класса.", 3500);
await say(
  "Сауалнама: 6 педагогтың 5-і тапсырманы бейімдеуге көп уақыт кететінін айтты.",
  "Опрос: 5 из 6 педагогов называют адаптацию заданий самой долгой частью работы.",
  4500,
);
await page.getByLabel("Оқушы").selectOption("A-07");
await page.getByLabel("Тақырып және мақсат").fill("Алмаларды санау");
await say("Педагог оқушыны таңдап, тақырыпты қарапайым сөзбен жазады.", "Педагог выбирает ученика и пишет тему обычными словами.", 3500);
await page.getByRole("button", { name: "Бейімдеу", exact: true }).click();
await wait(800);
await say("Сабақ оқушының профиліне қарай жиналды: қадам, көмек, жауап тәсілі.", "Урок собран по профилю ученика: шаги, подсказка, способ ответа.", 4000);
await page.getByRole("button", { name: "Оқушы режимін ашу" }).click();
await wait(600);
await say("Бала экраны: бір нұсқау, үлкен батырмалар, таймер жоқ.", "Экран ребёнка: одна инструкция, большие кнопки, без таймера.", 3500);
const wrong = page.locator(".answers button").first();
if (await wrong.count()) {
  await wrong.click();
  await say("Қате болса — қызыл түс жоқ, тек «Тағы қарайық» және көмек.", "Ошибка — без красного, только «Давай посмотрим ещё» и подсказка.", 3500);
}
for (let i = 0; i < 4; i++) {
  await page.getByRole("button", { name: i === 3 ? "Аяқтау" : "Келесі", exact: true }).click();
  await wait(450);
}
await say("Сабақтан кейін педагог әр тапсырмаға белгі қояды.", "После занятия педагог отмечает каждое задание.", 2500);
const groups = await page.getByRole("group").all();
for (const [i, g] of groups.entries()) {
  await g.getByRole("button", { name: i === groups.length - 1 ? "Көмекпен" : "Өздігінен" }).click();
  await wait(350);
}
await page.getByRole("button", { name: "Нәтижені сақтау" }).click();
await wait(900);
await say(
  "«Келесі сабақ»: не өзгереді және неге — қазақша және орысша.",
  "«Следующий урок»: что изменится и почему — на казахском и русском.",
  5500,
);
await say(
  "Шешімді педагог қабылдайды: «Қабылдау» немесе «Өзгертпеу».",
  "Решение за педагогом: «Принять» или «Не менять».",
  4000,
);
await slowScroll(0);
await say(
  "Ата-анаға карточка: бір үй тапсырмасы, WhatsApp-қа бір батырмамен.",
  "Карточка родителю: одно задание на дом, в WhatsApp одной кнопкой.",
  4500,
);
await page.getByRole("button", { name: "Оқушылар" }).first().click();
await wait(700);
await page.getByRole("button", { name: "Журнал A-07" }).click();
await wait(800);
await say(
  "Журнал қағаз папканың орнына: сабақтар, белгілер, өзгерістер, үйден жауап.",
  "Журнал вместо бумажной папки: занятия, отметки, изменения, ответы из дома.",
  5000,
);
await say(
  "Интернетсіз жұмыс істейді. Баланың аты мен диагнозы сақталмайды.",
  "Работает без интернета. Имени и диагноза ребёнка нет.",
  4500,
);
await say("Қадам AI · DuoTech · qoldau-hackathon.vercel.app", "Qoldau Hackathon 2026", 3000);
const video = page.video();
await ctx.close();
await browser.close();
const out = resolve("review/evidence/demo.webm");
renameSync(await video.path(), out);
rmSync(dir, { recursive: true, force: true });
console.log("saved", out, readdirSync(resolve("review/evidence")).includes("demo.webm"));
