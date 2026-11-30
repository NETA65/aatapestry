// The ways to contribute, for templates: contributions.venmo / contributions.paypal (null when not set).
// The facts are in site.json → contributions; the links are worked out in scripts/lib/contributions.mjs,
// which scripts/build-brand.mjs also uses for the QR codes. Default export only (see calendar.js).
import site from "./site.json" with { type: "json" };
import { contributionMethods } from "../../scripts/lib/contributions.mjs";

export default contributionMethods(site);
