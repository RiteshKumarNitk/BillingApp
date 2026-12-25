// Video A, vertical reel (Instagram Reels, YouTube Shorts, Facebook Reels): for people who go to
// cafes. A shorter cut of customer-16x9 with the same claims, voice and music.
module.exports = ({ brand, shot }) => ({
  id: "cafeos-customer-9x16",
  title: "CafeOS: your favourite cafes, one tap away (reel)",
  width: 1080, height: 1920, fps: 30, theme: "warm",
  voice: "af_heart", speed: 1.0,
  music: { mood: "bright", bpm: 108, key: 62, seed: 11 },
  captionChars: 30,
  scenes: [
    {
      type: "ambiance", pre: 0.7, post: 0.7,
      params: { headline: "Your favourite cafes.", headline2: "One tap away.", items: ["cappuccino", "butter-croissant", "cold-coffee", "blueberry-cheesecake"] },
      lines: [{ text: "Good coffee. Good food. Good friends. Now your favourite cafes are one tap away." }],
    },
    {
      type: "logo", pre: 0.4, post: 0.8,
      params: { tagline: "One app for the cafes around you" },
      lines: [{ text: "Meet CafeOS.", say: `Meet ${brand.spoken}.` }],
    },
    {
      type: "device",
      params: { device: "phone", kicker: "Discover", title: "Find cafes near you", shots: [shot("a-home"), shot("a-cafes")] },
      lines: [
        { text: "Find cafes near you,", shot: 0 },
        { text: "and see how far away each one is.", shot: 1 },
      ],
    },
    {
      type: "device",
      params: { device: "phone", kicker: "Cafe reels", title: "See it before you go", shots: [shot("a-discover"), shot("a-discover-profile"), shot("a-discover-order")] },
      lines: [
        { text: "Watch reels from the cafes,", shot: 0 },
        { text: "read their reviews,", shot: 1 },
        { text: "and order what you see.", shot: 2 },
      ],
    },
    {
      type: "device",
      params: { device: "phone", kicker: "Explore", title: "Real menus. Real prices.", shots: [shot("a-cafe"), shot("a-menu-coffee")] },
      lines: [
        { text: "Check the hours and today's offers,", shot: 0 },
        { text: "and browse the full menu.", shot: 1 },
      ],
    },
    {
      type: "device",
      params: { device: "phone", kicker: "Order", title: "Order in a few taps", shots: [shot("a-item"), shot("a-cart"), shot("a-success")] },
      lines: [
        { text: "Pick your size and add-ons,", shot: 0, tap: [0.5, 0.955], tapDelay: 1.3 },
        { text: "place your order,", shot: 1 },
        { text: "and pay at the cafe, as always.", shot: 2 },
      ],
    },
    {
      type: "device",
      params: { device: "phone", kicker: "Track", title: "Know when it's ready", shots: [shot("a-order"), shot("a-loyalty")] },
      lines: [
        { text: "Follow your order until it's ready,", shot: 0 },
        { text: "and earn loyalty points as you go.", shot: 1 },
      ],
    },
    {
      type: "cta", pre: 0.4, post: 2.6,
      params: {
        headline: "Discover cafes. Explore menus. Enjoy more.", sub: "The CafeOS app",
        badge: brand.appBadge,
        contact: [["Globe", brand.websiteShort]],
        smallprint: brand.smallprint,
      },
      lines: [{ text: "Discover cafes. Explore menus. Enjoy more. CafeOS, coming soon to Android.", say: `Discover cafes. Explore menus. Enjoy more. ${brand.spoken}. Coming soon to Android.` }],
    },
  ],
});
