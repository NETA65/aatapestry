// The flyer's files as site addresses, per language (flyer[lang].letter, .a4, .png, .jpg, .srcset …).
// The names come from scripts/lib/flyer-files.mjs; the files are made by scripts/pdf.mjs (npm run pdf).
// Default export only: Eleventy would otherwise hand templates the module ({ default, … }).
import { FLYER_DIR, FLYER_WIDTHS, flyerNames } from "../../scripts/lib/flyer-files.mjs";

const urls = (lang) => {
  const n = flyerNames(lang);
  const at = (name) => `/${FLYER_DIR}/${name}`;
  const width = FLYER_WIDTHS[FLYER_WIDTHS.length - 1];
  return {
    letter: at(n.letter),
    a4: at(n.a4),
    png: at(n.png),
    jpg: at(n.jpg),
    srcset: n.webp.map(({ w, name }) => `${at(name)} ${w}w`).join(", "),
    width, // of the .jpg
    height: Math.round((width * 11) / 8.5),
  };
};

export default { en: urls("en"), es: urls("es") };
