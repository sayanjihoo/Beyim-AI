// Copies the standalone demo into site/ for static hosting (GitHub Pages, Vercel, any web server)
// and turns it into an installable app (PWA): manifest, icons and an offline service worker.
import fs from "node:fs/promises";
import crypto from "node:crypto";

await fs.rm("site", { recursive: true, force: true });
await fs.mkdir("site/icons", { recursive: true });

let html = await fs.readFile("dist/index.html", "utf8");
// Absolute address for link previews (messengers need a full URL for the picture).
const site = (process.env.QADAM_SITE_URL || "https://qoldau-hackathon.vercel.app").replace(/\/$/, "");
const head =
  '<link rel="manifest" href="manifest.webmanifest">' +
  '<meta name="theme-color" content="#2f5d4f">' +
  '<meta name="apple-mobile-web-app-capable" content="yes">' +
  '<meta name="mobile-web-app-capable" content="yes">' +
  '<meta name="apple-mobile-web-app-title" content="Қадам AI">' +
  '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">' +
  // Link previews (WhatsApp, Telegram) when the teacher sends the site or a parent card.
  '<meta name="description" content="Инклюзивті сынып педагогына: тапсырманы оқушы профиліне бейімдеу және үйге бір жаттығу. Адаптация заданий для инклюзивного класса и одно упражнение домой.">' +
  '<meta property="og:type" content="website">' +
  '<meta property="og:title" content="Қадам AI — сабақ пен үйге бір жаттығу">' +
  '<meta property="og:description" content="Инклюзивті сынып педагогына · Для педагога инклюзивного класса. Без имени ребёнка, работает без интернета.">' +
  `<meta property="og:image" content="${site}/icons/icon-512.png">` +
  '<meta property="og:image:width" content="512"><meta property="og:image:height" content="512">';
if (!html.includes("<title>")) throw Error("dist/index.html has no <title>");
html = html.replace("<title>", head + "<title>");
await fs.writeFile("site/index.html", html);

for (const f of await fs.readdir("public/icons")) await fs.copyFile(`public/icons/${f}`, `site/icons/${f}`);

await fs.writeFile(
  "site/manifest.webmanifest",
  JSON.stringify(
    {
      name: "Қадам AI · Сабақ шеберханасы",
      short_name: "Қадам AI",
      description:
        "Ерекше білім беру қажеттілігі бар балаларға арналған сабақтар: мұғалімнің белгілері келесі сабақты өзгертеді.",
      lang: "kk",
      start_url: "./",
      scope: "./",
      display: "standalone",
      orientation: "any",
      background_color: "#f6f8f5",
      theme_color: "#2f5d4f",
      icons: [
        { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
        { src: "icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    null,
    1,
  ),
);

// The cache name changes with every build, so an installed app picks up a new version.
const version = crypto.createHash("sha256").update(html).digest("hex").slice(0, 12);
const files = ["./", "index.html", "manifest.webmanifest", ...(await fs.readdir("site/icons")).map((f) => "icons/" + f)];
await fs.writeFile(
  "site/sw.js",
  `// Қадам AI offline cache, version ${version}. Everything the app needs is one HTML file and icons.
const CACHE = "qadam-${version}";
const FILES = ${JSON.stringify(files)};
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("qadam-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
// Network first for the page (fresh version when online), cache when offline; cache first for icons.
// Slow venue Wi-Fi: after 3 s without an answer the saved copy opens instead of a blank screen.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  const page = req.mode === "navigate" || req.url.endsWith("/index.html");
  if (page) {
    const network = fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put("index.html", copy));
      }
      return res;
    });
    const slow = new Promise((_, fail) => setTimeout(fail, 3000));
    e.respondWith(
      Promise.race([network, slow]).catch(() =>
        caches.match("index.html").then((hit) => hit || network),
      ),
    );
  } else {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
  }
});
`,
);
await fs.writeFile("site/.nojekyll", "");
await fs.writeFile("site/robots.txt", "User-agent: *\nDisallow: /\n");
console.log("site/ ready: index.html, manifest.webmanifest, sw.js, icons/, .nojekyll, robots.txt (cache " + version + ")");
