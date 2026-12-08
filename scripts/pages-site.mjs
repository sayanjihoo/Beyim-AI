// Copies the standalone demo into site/ for static hosting (GitHub Pages, Vercel, any web server).
import fs from "node:fs/promises";
await fs.rm("site", { recursive: true, force: true });
await fs.mkdir("site", { recursive: true });
await fs.copyFile("dist/index.html", "site/index.html");
await fs.writeFile("site/.nojekyll", "");
await fs.writeFile("site/robots.txt", "User-agent: *\nDisallow: /\n");
console.log("site/ ready: index.html, .nojekyll, robots.txt");
