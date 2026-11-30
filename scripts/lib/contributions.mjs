// The ways to contribute (site.json → contributions), with their links worked out ONCE, for the
// /contribute/ page (src/_data/contributions.js) and the QR codes (scripts/build-brand.mjs), so the
// button and the QR code can never point to different places.
//
//   venmo   { username, handle, url }  handle is "@" + username, as Venmo shows it; url is the account's
//                                      public profile (opens the Venmo app on a phone, venmo.com elsewhere)
//   paypal  { email, link, url }       url is the account holder's own PayPal link when site.json has one
//                                      (a PayPal.Me link or a PayPal Donate button's link: it carries the
//                                      recipient, so it gets a QR code too), else PayPal's Send page, where the
//                                      contributor types the email address in (PayPal has no link that fills
//                                      in a recipient from an email address)
// A method with no username / email (and, for PayPal, no link) is null: the page leaves it out.
// Venmo: the /u/ profile link is what Venmo's own QR codes lead to, and on iOS it opens the app (venmo.com's
// apple-app-site-association lists /u/*; account.venmo.com's does not). No ?txn=pay links: Venmo no longer
// documents them, and on a phone without the app they lead to an error. PayPal: the Send page is the one
// PayPal's help center links personal accounts to ("Go to Send and Request").

const VENMO_PROFILE = "https://venmo.com/u/";
const PAYPAL_SEND = "https://www.paypal.com/myaccount/transfer/";

const clean = (v) => String(v ?? "").trim();

export function contributionMethods(site = {}) {
  const c = site.contributions || {};
  const venmoUser = clean(c.venmo && c.venmo.username).replace(/^@/, "");
  const paypalEmail = clean(c.paypal && c.paypal.email);
  const paypalLink = clean(c.paypal && c.paypal.link);
  return {
    venmo: venmoUser ? { username: venmoUser, handle: `@${venmoUser}`, url: VENMO_PROFILE + encodeURIComponent(venmoUser) } : null,
    paypal: paypalEmail || paypalLink ? { email: paypalEmail, link: paypalLink, url: paypalLink || PAYPAL_SEND } : null,
  };
}
