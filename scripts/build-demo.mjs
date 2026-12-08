import { build } from "esbuild";
import fs from "node:fs/promises";
import postcss from "postcss";
import tailwind from "tailwindcss";
import autoprefixer from "autoprefixer";
const js = await build({
  entryPoints: ["scripts/offline.tsx"],
  bundle: true,
  write: false,
  minify: true,
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  target: "es2020",
});
const css = await postcss([tailwind, autoprefixer]).process(
  await fs.readFile("src/app/globals.css", "utf8"),
  { from: "src/app/globals.css" },
);
await fs.mkdir("dist", { recursive: true });
await fs.writeFile(
  "dist/index.html",
  '<!doctype html><html lang="kk"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><title>Қадам AI · Сабақ шеберханасы</title><style>' +
    css.css +
    '</style><div id="root"></div><script>' +
    js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script") +
    "</script></html>",
);
