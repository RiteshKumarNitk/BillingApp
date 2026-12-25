// Video B, vertical reel (Instagram Reels, YouTube Shorts, Facebook Reels): for cafe owners.
// A shorter cut of owner-16x9 with the same claims, voice and music. Screens are zoomed in so the
// web app stays readable on a phone.
module.exports = ({ brand, shot, qrSvg }) => {
  const o = (name, zoom) => shot(name, { url: brand.websiteShort, ...(zoom ? { zoom } : {}) });
  return {
    id: "cafeos-owner-9x16",
    title: "CafeOS for cafe owners (reel)",
    width: 1080, height: 1920, fps: 30, theme: "dark",
    voice: "af_heart", speed: 1.0,
    music: { mood: "steady", bpm: 100, key: 57, seed: 23 },
    captionChars: 30,
    scenes: [
      {
        type: "pains", pre: 0.6,
        params: {
          title: "Running a cafe should be easier.",
          items: [
            { icon: "NotebookPen", text: "Bills by hand" },
            { icon: "PackageX", text: "Stock runs out" },
            { icon: "ChefHat", text: "Kitchen chaos" },
            { icon: "TrendingDown", text: "No view of sales" },
          ],
        },
        lines: [{ text: "Bills by hand. Stock that runs out. Kitchen chaos. And no clear view of your sales." }],
      },
      {
        type: "logo", pre: 0.4, post: 0.8,
        params: { tagline: "Everything your cafe needs, in one platform" },
        lines: [{ text: "Meet CafeOS. Everything your cafe needs, in one platform.", say: `Meet ${brand.spoken}. Everything your cafe needs, in one platform.` }],
      },
      {
        type: "device",
        params: {
          device: "browser", kicker: "Billing", title: "Bill in seconds",
          shots: [o("o-pos-modal", [0.35, 0.2, 0.3, 0.6]), o("o-pos-discount", [0.76, 0.6, 0.24, 0.3]), o("o-pos-held", [0.32, 0.4, 0.36, 0.22])],
        },
        lines: [
          { text: "Tap an item, pick a size,", shot: 0 },
          { text: "and GST and discounts are worked out for you.", say: "and G S T and discounts are worked out for you.", shot: 1 },
          { text: "Hold a bill, and resume it later.", shot: 2 },
        ],
      },
      {
        type: "device",
        params: {
          device: "browser", kicker: "Orders & kitchen", title: "Every order, in order",
          shots: [o("o-orders", [0.21, 0.22, 0.4, 0.31]), o("o-kitchen", [0.18, 0.17, 0.54, 0.55])],
        },
        lines: [
          { text: "App and QR orders arrive in one list.", say: "App and Q R orders arrive in one list.", shot: 0, tap: [0.325, 0.462], tapDelay: 1.6 },
          { text: "Your kitchen sees each one, from new to ready.", shot: 1 },
        ],
      },
      {
        type: "device",
        params: {
          device: "browser", kicker: "Insights", title: "Know your numbers",
          shots: [o("o-dashboard", [0.17, 0.08, 0.53, 0.62]), o("o-reports", [0.18, 0.16, 0.42, 0.64])],
        },
        lines: [
          { text: "See today's sales at a glance,", shot: 0 },
          { text: "and your real profit, after expenses.", shot: 1 },
        ],
      },
      {
        type: "device",
        params: { device: "phone", kicker: "Your digital cafe", title: "Your own website and QR menu", shots: [shot("m-site"), shot("m-shop-2")] },
        lines: [
          { text: "Pick a theme for your own cafe website,", shot: 0 },
          { text: "with a QR menu on every table.", say: "with a Q R menu on every table.", shot: 1 },
        ],
      },
      {
        type: "device",
        params: { device: "phone", kicker: "Discover", title: "Post reels of your cafe", shots: [shot("a-owner-editor"), shot("a-discover-order")] },
        lines: [
          { text: "Post photos and videos to Discover,", shot: 0 },
          { text: "and customers order straight from your post.", shot: 1 },
        ],
      },
      {
        type: "grid", post: 0.8,
        params: {
          kicker: "All in one place", title: "Run your whole cafe",
          items: [
            { icon: "Receipt", title: "Billing & GST", text: "Fast, accurate bills" },
            { icon: "Package", title: "Menu & stock", text: "Low-stock alerts" },
            { icon: "ChefHat", title: "Orders & kitchen", text: "New to ready" },
            { icon: "Users", title: "Customers", text: "Loyalty points" },
            { icon: "UserCog", title: "Team & roles", text: "The right access" },
            { icon: "ChartColumn", title: "Reports", text: "Profit, GST, CSV" },
          ],
        },
        lines: [{ text: "Customers, loyalty, your team, and reports. All in one place." }],
      },
      {
        type: "cta", pre: 0.4, post: 3.0,
        params: {
          headline: "Take your cafe to the next level.", sub: `Join CafeOS · ${brand.trial}`,
          qrSvg: qrSvg(brand.registerUrl), qrLabel: "Scan to register your cafe",
          contact: [["Phone", brand.phone], ["Mail", brand.email]],
          smallprint: brand.smallprint,
        },
        lines: [{ text: "Join CafeOS. Start with a free trial, no credit card needed. Scan the code to register your cafe.", say: `Join ${brand.spoken}. Start with a free trial, no credit card needed. Scan the code to register your cafe.` }],
      },
    ],
  };
};
