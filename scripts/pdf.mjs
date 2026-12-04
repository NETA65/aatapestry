#!/usr/bin/env node
// Render the flyer of the BUILT site with headless Chrome (Puppeteer), into brand/flyer/: print-ready PDF
// (Letter + A4, with working links), a 300-dpi PNG and the small images for the web pages. The flyer is
// #flyer-sheet on _site/flyer/ and _site/es/flyer/ (src/pages/flyer.njk), which print as the flyer alone.
// File names: scripts/lib/flyer-files.mjs. Run after `npm run build`; CI runs it on every deploy. If Chrome
// cannot start (rare), the site still deploys with the previously committed files.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { FLYER_ALIASES, FLYER_DIR, flyerNames } from "./lib/flyer-files.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const siteDir = path.join(root, "_site");
const outDir = path.join(root, FLYER_DIR);
fs.mkdirSync(outDir, { recursive: true });
for (const rel of [["flyer", "index.html"], ["es", "flyer", "index.html"]]) {
  if (!fs.existsSync(path.join(siteDir, ...rel))) {
    console.error(`_site/${rel.join("/")} not found — run \`npm run build\` first.`);
    process.exit(1);
  }
}

// A tiny static server for _site (absolute /assets/… URLs need an origin, not file://).
const TYPES = { html: "text/html; charset=utf-8", css: "text/css", js: "text/javascript", mjs: "text/javascript", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", avif: "image/avif", gif: "image/gif", ico: "image/x-icon", woff2: "font/woff2", woff: "font/woff", json: "application/json", webmanifest: "application/manifest+json", xml: "application/xml", ics: "text/calendar", txt: "text/plain", pdf: "application/pdf", md: "text/markdown" };
const server = http.createServer((req, res) => {
  try {
    const p = decodeURIComponent(new URL(req.url, "http://localhost").pathname).replace(/\\/g, "/");
    let file = path.resolve(siteDir, "." + p);
    if (file !== siteDir && !file.startsWith(siteDir + path.sep)) { res.writeHead(403); res.end("forbidden"); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    if (!fs.existsSync(file)) { res.writeHead(404); res.end("not found"); return; }
    res.writeHead(200, { "content-type": TYPES[path.extname(file).slice(1)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  } catch (e) { res.writeHead(500); res.end(String(e)); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

const browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox", "--disable-setuid-sandbox", "--font-render-hinting=none", "--disable-gpu"] });
const files = [];
try {
  for (const lang of ["en", "es"]) {
    const names = flyerNames(lang);
    const url = `http://127.0.0.1:${port}${lang === "es" ? "/es" : ""}/flyer/`;
    const page = await browser.newPage();
    await page.emulateMediaType("print");
    await page.setViewport({ width: 900, height: 1300, deviceScaleFactor: 1 });
    const res = await page.goto(url, { waitUntil: "networkidle0" });
    if (!res || !res.ok()) throw new Error(`${url} answered ${res ? res.status() : "nothing"} — is _site built?`);
    // This element is the contract with src/pages/flyer.njk; stop before writing anything without it.
    if (!(await page.$("#flyer-sheet"))) throw new Error(`#flyer-sheet not found on ${url} — keep id="flyer-sheet" in src/pages/flyer.njk.`);
    await page.evaluate(() => document.fonts.ready);

    // The PDFs' links: each [data-href] (Zoom, the website, the email address) gets a link laid over its box,
    // so the flyer's own layout and colours do not change.
    // main.css prints every outside link's address after it on paper: not for these boxes, which lie over the QR
    // codes (an address printed there would make them unreadable).
    await page.addStyleTag({ content: ".pdf-link::before, .pdf-link::after { content: none !important; }" });
    const links = await page.evaluate(() => {
      for (const el of document.querySelectorAll("#flyer-sheet [data-href]")) {
        const a = document.createElement("a");
        a.href = el.dataset.href;
        a.className = "pdf-link";
        a.style.cssText = "position:absolute;inset:0;z-index:2";
        a.setAttribute("aria-label", a.href);
        if (getComputedStyle(el).position === "static") el.style.position = "relative";
        el.appendChild(a);
      }
      const all = Array.from(document.querySelectorAll(".pdf-link"));
      return { count: all.length, printed: all.filter((a) => a.textContent || !["none", "normal"].includes(getComputedStyle(a, "::after").content)).length };
    });
    if (!links.count) throw new Error(`no [data-href] links on ${url} — see src/pages/flyer.njk.`);
    if (links.printed) throw new Error(`${links.printed} link boxes on ${url} would print text over the flyer.`);

    const letter = path.join(outDir, names.letter);
    await page.pdf({ path: letter, format: "Letter", printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    files.push(letter);

    // A4: the layout's @page says "letter", and with preferCSSPageSize:false Chrome lays the page out at
    // letter size and shrinks it onto A4, so the 297 mm sheet spilled onto a second page. Declare an A4
    // @page for this render instead (a later @page rule wins), and let Chrome use it.
    await page.evaluate(() => {
      document.documentElement.dataset.size = "a4";
      const s = document.createElement("style");
      s.id = "pdf-a4-page"; s.media = "print"; s.textContent = "@page { size: A4; margin: 0; }";
      document.head.appendChild(s);
    });
    const a4 = path.join(outDir, names.a4);
    await page.pdf({ path: a4, format: "A4", printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    files.push(a4);

    // 300-dpi PNG of the Letter flyer (8.5 in × 300 = 2550 px wide), then the small images, at their own sizes.
    await page.evaluate(() => { document.querySelectorAll(".pdf-link").forEach((a) => a.remove()); delete document.documentElement.dataset.size; document.getElementById("pdf-a4-page")?.remove(); });
    await page.emulateMediaType("screen");
    await page.setViewport({ width: 900, height: 1300, deviceScaleFactor: 2550 / 816 });
    // On the page the sheet can sit at a fractional y; at this scale the element clip then cuts the sheet's top
    // rows and picks up the stage's background and the sheet's shadow below it. Lay the page out as on paper
    // (the sheet alone at y = 0, as the print rules in flyer.css do) for the capture, without its shadow and on its
    // own paper colour, so an image edge between two device pixels never shows a dark line.
    await page.addStyleTag({ content: "body > :not(main), main > :not(.flyer-stage), .flyer-panel, .flyer-preview-label { display: none !important; } main, .flyer-stage, .flyer-layout, .flyer-preview { display: block !important; margin: 0 !important; padding: 0 !important; } html, body, .flyer-stage { background: #fffdf8 !important; } .flyer-sheet { box-shadow: none !important; }" });
    await page.evaluate(() => document.fonts.ready);
    const shoot = async (name, width, options) => {
      await page.setViewport({ width: 900, height: 1300, deviceScaleFactor: width / 816 });
      await page.evaluate(() => document.fonts.ready);
      const el = await page.$("#flyer-sheet");
      const box = el && (await el.boundingBox());
      if (!box || box.y !== 0 || box.width !== 816 || box.height !== 1056) throw new Error(`#flyer-sheet on ${url} is at y=${box && box.y}, ${box && box.width} × ${box && box.height} px; the images need it at y=0, 816 × 1056 px (does the content still fit on one Letter page?).`);
      const file = path.join(outDir, name);
      await el.screenshot({ path: file, omitBackground: false, ...options });
      files.push(file);
    };
    await shoot(names.png, 2550, { type: "png" });
    for (const { w, name } of names.webp) await shoot(name, w, { type: "webp", quality: 84 });
    await shoot(names.jpg, names.webp[names.webp.length - 1].w, { type: "jpeg", quality: 88 });
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
// The built site should carry the fresh files too (the build copied the old ones earlier).
const publish = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); };
for (const f of files) publish(f, path.join(siteDir, FLYER_DIR, path.basename(f)));
// … at the earlier addresses too (eleventy.config.js publishes the same list).
for (const [name, old] of FLYER_ALIASES) publish(path.join(outDir, name), path.join(siteDir, old));
console.log(`✔ flyer: ${files.map((f) => path.relative(root, f).replace(/\\/g, "/")).join(", ")}`);
