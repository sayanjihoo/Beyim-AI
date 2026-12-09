// node review/card-pdf.mjs — renders docs/project-card.md to docs/Beyim-project-card.pdf (A4, Chromium).
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inline = (s) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(https?:\/\/[^\s·]+)/g, '<a href="$1">$1</a>');
const html = [];
let list = false;
for (const line of readFileSync("docs/project-card.md", "utf8").split("\n")) {
  if (!line.startsWith("- ") && list) { html.push("</ul>"); list = false; }
  if (line.startsWith("### ")) html.push(`<p class="sub">${inline(line.slice(4))}</p>`);
  else if (line.startsWith("# ")) html.push(`<h1>${inline(line.slice(2))}</h1>`);
  else if (line.startsWith("- ")) { if (!list) { html.push("<ul>"); list = true; } html.push(`<li>${inline(line.slice(2))}</li>`); }
  else if (line.trim()) html.push(`<p>${inline(line)}</p>`);
}
if (list) html.push("</ul>");
const page = `<!doctype html><html lang="ru"><meta charset="utf-8"><style>
@page{size:A4;margin:14mm 16mm}
body{font-family:"Inter","Segoe UI",Roboto,"Noto Sans",Arial,sans-serif;color:#1d2b25;font-size:10.2pt;line-height:1.42}
h1{font-size:22pt;margin:0;color:#2f5d4f}
.sub{margin:.1rem 0 .7rem;color:#4b5f56;font-weight:600;border-bottom:2px solid #2f5d4f;padding-bottom:.4rem}
p{margin:.32rem 0} ul{margin:.2rem 0 .3rem 1.1rem;padding:0} li{margin:.1rem 0}
strong{color:#2f5d4f} a{color:#1d4f86;word-break:break-all}
</style><body>${html.join("\n")}</body></html>`;
const browser = await chromium.launch({ executablePath: process.env.QADAM_CHROMIUM || undefined });
try {
  const p = await browser.newPage();
  await p.setContent(page);
  await p.pdf({ path: "docs/Beyim-project-card.pdf", format: "A4", printBackground: true });
  console.log("docs/Beyim-project-card.pdf");
} finally {
  await browser.close();
}
