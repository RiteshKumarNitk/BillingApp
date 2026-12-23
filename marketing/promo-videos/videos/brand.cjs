// One place for every fact the videos state about CafeOS. Check this file before re-rendering:
// a claim here must still be true in the product and in the policy pages.
module.exports = {
  name: "CafeOS",
  // What the voice says for the name: Kokoro reads "CafeOS" as one odd word.
  spoken: "Café O S",
  website: "https://billing-app-jade-beta.vercel.app",
  websiteShort: "billing-app-jade-beta.vercel.app",
  registerUrl: "https://billing-app-jade-beta.vercel.app/auth/register",
  phone: "+91 96643 61738",
  email: "info@innovatex-technology.com",

  // The customer app is not on Google Play yet. When it is, set appStatus to "live", put the real
  // store link in appStoreUrl, and the customer videos will show a QR code to it instead.
  appStatus: "coming-soon",
  appBadge: "Coming soon to Android",
  appStoreUrl: null,

  // Sign-up offer for cafes. The website says "90-day free trial, no credit card required", but the
  // real length is the plan's trialDays (falling back to SIGNUP_TRIAL_DAYS, default 90), which could
  // not be checked against production. So the videos promise a free trial without a number.
  trial: "Free trial · No credit card needed",

  smallprint: "Screens show sample data from a demo cafe. Features shown are in the current release.",
};
