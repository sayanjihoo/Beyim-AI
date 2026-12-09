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
  '<!doctype html><html lang="kk"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 32 32%27%3E%3Crect width=%2732%27 height=%2732%27 rx=%278%27 fill=%27%232f5d4f%27/%3E%3Cpath d=%27M16 26V14m0 4c-4 0-7-3-7-7 4 0 7 3 7 7zm0-2c0-4 3-7 7-7 0 4-3 7-7 7z%27 stroke=%27white%27 stroke-width=%272%27 fill=%27none%27 stroke-linecap=%27round%27/%3E%3C/svg%3E"><title>Бейім AI · Сабақ шеберханасы</title><style>' +
    css.css +
    '</style><div id="root"></div><script>' +
    js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script") +
    "</script></html>",
);
