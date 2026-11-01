// Regenera los HTML de esta app a partir del Diapasón del website (apps-src/diapason).
// El código fuente vive allá; los HTML de aquí son el resultado, sin archivos aparte,
// para que sigan funcionando igual en GitHub Pages y en Vercel.
//
//   node scripts/sincronizar-desde-website.mjs

import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const websiteRoot =
  process.env.STORM_WEBSITE_ROOT ??
  "C:\\Users\\Luis\\Documents\\Claude Cowork\\nuevo_website\\storm-studios\\StormStudios";

const source = path.join(websiteRoot, "apps-src", "diapason");
const here = path.resolve(import.meta.dirname, "..");
const targets = ["diapason-guitarra.html", "diapason-guitarra-pov.html"];

// Aviso propio de esta app: el visor de archivos del iPhone no ejecuta JavaScript.
const bootNote = `<div class="boot-note">
  <strong>Si ves guiones, no aparecen botones o el diapasón sale vacío:</strong>
  ese visor del iPhone no está ejecutando JavaScript del archivo local.
  Ábrelo en Safari/Chrome o súbelo a un hosting para usar la app completa.
</div>

`;

function replaceOnce(html, pattern, replacement) {
  if (!pattern.test(html)) throw new Error(`No se encontró ${pattern} en el build`);
  return html.replace(pattern, () => replacement);
}

const { build } = await import(
  pathToFileURL(path.join(source, "node_modules", "vite", "dist", "node", "index.js")).href
);

const outDir = await mkdtemp(path.join(os.tmpdir(), "diapason-"));
try {
  await build({
    root: source,
    configFile: false,
    base: "./",
    logLevel: "warn",
    build: { outDir, emptyOutDir: true, minify: false, cssMinify: false },
  });

  let html = await readFile(path.join(outDir, "index.html"), "utf8");
  const asset = (pattern) => {
    const match = html.match(pattern);
    if (!match) throw new Error(`No se encontró ${pattern} en el build`);
    return readFile(path.join(outDir, match[1]), "utf8");
  };

  const cssTag = /<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)"[^>]*>/;
  const jsTag = /<script type="module"[^>]*src="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>/;
  const css = await asset(cssTag);
  const js = await asset(jsTag);

  html = replaceOnce(html, cssTag, `<style>\n${css}</style>`);
  html = replaceOnce(html, jsTag, `<script type="module">\n${js}</script>`);
  html = replaceOnce(html, /<div class="fb-scroll" id="fretboard-scroll"/, `${bootNote}<div class="fb-scroll" id="fretboard-scroll"`);
  html = replaceOnce(
    html,
    /<!DOCTYPE html>/i,
    "<!DOCTYPE html>\n<!-- Generado desde apps-src/diapason del website con scripts/sincronizar-desde-website.mjs. No editar a mano. -->",
  );

  for (const target of targets) {
    await writeFile(path.join(here, target), html);
    console.log(`Escrito ${target} (${Buffer.byteLength(html)} bytes)`);
  }
} finally {
  await rm(outDir, { recursive: true, force: true });
}
