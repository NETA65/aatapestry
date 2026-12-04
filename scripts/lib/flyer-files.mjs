// The flyer's files: one list for scripts/pdf.mjs (which makes them), src/_data/flyer.js (which hands their
// addresses to the templates) and eleventy.config.js (which publishes them).
// All of them are made from the flyer on /flyer/ and /es/flyer/, so they always follow site.json.
export const FLYER_DIR = "brand/flyer";
// The small images' widths in px (Letter shape, whole pixels: 612 × 792 and 1020 × 1320).
export const FLYER_WIDTHS = [612, 1020];

export const flyerBase = (lang) => `aatapestry-flyer${lang === "es" ? "-es" : ""}`;

export function flyerNames(lang) {
  const base = flyerBase(lang);
  return {
    letter: `${base}-letter.pdf`,
    a4: `${base}-a4.pdf`,
    png: `${base}.png`, // 2550 × 3300, 300 dpi
    webp: FLYER_WIDTHS.map((w) => ({ w, name: `${base}-${w}.webp` })),
    jpg: `${base}-${FLYER_WIDTHS[FLYER_WIDTHS.length - 1]}.jpg`,
  };
}

// Addresses that were handed out before this flyer had its own names: each one now serves the flyer, so an
// old link never opens an outdated sheet. [file in brand/flyer/, old address under the site's root]
export const FLYER_ALIASES = [
  [flyerNames("en").letter, "brand/flyer/incredible-tapestry-flyer.pdf"],
  [flyerNames("en").jpg, "brand/flyer/incredible-tapestry-flyer.jpg"],
  [flyerNames("en").jpg, "brand/flyer/incredible-tapestry-flyer-1600.jpg"],
  ...["en", "es"].flatMap((lang) => {
    const old = `brand/poster/aatapestry-poster${lang === "es" ? "-es" : ""}`;
    const n = flyerNames(lang);
    return [[n.letter, `${old}-letter.pdf`], [n.a4, `${old}-a4.pdf`], [n.png, `${old}.png`]];
  }),
];
