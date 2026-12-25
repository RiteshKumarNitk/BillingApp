// Video A, horizontal: for people who go to cafes. Goal: want the CafeOS app.
// Every claim matches the customer app as captured (see PLAN.md, "Feature inventory").
module.exports = ({ brand, shot }) => ({
  id: "cafeos-customer-16x9",
  title: "CafeOS: your favourite cafes, one tap away",
  width: 1920, height: 1080, fps: 30, theme: "warm",
  voice: "af_heart", speed: 1.0,
  music: { mood: "bright", bpm: 108, key: 62, seed: 11 },
  captionChars: 60,
  scenes: [
    {
      type: "ambiance", pre: 0.9, post: 0.9,
      params: { headline: "Your favourite cafes.", headline2: "Your new favourite experience.", items: ["cappuccino", "butter-croissant", "cold-coffee", "blueberry-cheesecake"] },
      lines: [
        { text: "That first sip of coffee. Your favourite corner table. Good food with good friends." },
        { text: "Now the cafes you love are just a tap away." },
      ],
    },
    {
      type: "logo", pre: 0.6, post: 1.0,
      params: { tagline: "One app for the cafes around you" },
      lines: [{ text: "Meet CafeOS: one app for the cafes around you.", say: `Meet ${brand.spoken}. One app for the cafes around you.` }],
    },
    {
      type: "device",
      params: {
        device: "phone", side: "left", kicker: "Discover", title: "Find cafes near you",
        bullets: ["Popular picks and your favourites", "Nearby cafes, with distance", "Search by name or area"],
        shots: [shot("a-home"), shot("a-cafes"), shot("a-search")],
      },
      lines: [
        { text: "Open the app to see popular cafes and the ones you love.", shot: 0, bullet: 0 },
        { text: "Browse every cafe nearby, with how far away each one is.", shot: 1, bullet: 1 },
        { text: "Or search by name or area.", shot: 2, bullet: 2 },
      ],
    },
    {
      type: "device",
      params: {
        device: "phone", side: "right", kicker: "Cafe reels", title: "See it before you go",
        bullets: ["Photos and videos from the cafes", "Like, save and share", "Ratings and reviews", "Order what you see"],
        shots: [shot("a-discover"), shot("a-discover-like"), shot("a-discover-photos"), shot("a-discover-profile"), shot("a-discover-order")],
      },
      lines: [
        { text: "In Discover, scroll through photos and videos posted by the cafes themselves.", shot: 0, bullet: 0 },
        { text: "Double-tap to like a post, save it for later, or share it with friends.", shot: 1, bullet: 1 },
        { text: "", hold: 0.8, shot: 2 },
        { text: "Check the cafe's rating, and read reviews from people who've been there.", shot: 3, bullet: 2 },
        { text: "Like what you see? Tap Order now, and it's one step from your cart.", shot: 4, bullet: 3 },
      ],
    },
    {
      type: "device",
      params: {
        device: "phone", side: "left", kicker: "Explore", title: "Real menus. Real prices.",
        bullets: ["Hours, address and offers", "Photos, prices and sizes", "Veg markers and discounts"],
        shots: [shot("a-cafe"), shot("a-cafe-2"), shot("a-menu"), shot("a-menu-coffee")],
      },
      lines: [
        { text: "Tap a cafe to see its hours, its address, and today's offers.", shot: 0, bullet: 0 },
        { text: "", hold: 0.9, shot: 1 },
        { text: "Then browse the full menu, with photos, prices and sizes.", shot: 2, bullet: 1 },
        { text: "Veg items and discounts are marked right on the menu.", shot: 3, bullet: 2 },
      ],
    },
    {
      type: "device",
      params: {
        device: "phone", side: "right", kicker: "Order", title: "Order in a few taps",
        bullets: ["Choose a size and add-ons", "Review your cart", "Pay at the cafe, as always"],
        shots: [shot("a-item"), shot("a-menu-cart"), shot("a-cart"), shot("a-checkout"), shot("a-success")],
      },
      lines: [
        { text: "Pick your size and add-ons, and add it to your cart.", shot: 0, bullet: 0, tap: [0.5, 0.955], tapDelay: 2.2 },
        { text: "Check your order,", shot: 2, bullet: 1 },
        { text: "and place it. You pay at the cafe, just like always.", shot: 3, bullet: 2, tap: [0.5, 0.955], tapDelay: 0.9 },
        { text: "", hold: 1.2, shot: 4 },
      ],
    },
    {
      type: "device",
      params: {
        device: "phone", side: "left", kicker: "At the table", title: "Scan. Order. Relax.",
        bullets: ["Scan the table's QR code", "Your order goes to that table"],
        shots: [shot("a-onboarding-2")],
      },
      lines: [
        { text: "Sitting at the table? Scan its QR code, and your order goes straight to that table.", say: "Sitting at the table? Scan its Q R code, and your order goes straight to that table.", shot: 0, bullet: 0 },
      ],
    },
    {
      type: "device",
      params: {
        device: "phone", side: "right", kicker: "Track", title: "Know when it's ready",
        bullets: ["Placed, accepted, preparing, ready", "Updates in your notifications", "Every order saved, ready to reorder"],
        shots: [shot("a-order"), shot("a-notifications"), shot("a-orders")],
      },
      lines: [
        { text: "Follow your order as the cafe accepts it, prepares it, and gets it ready.", shot: 0, bullet: 0 },
        { text: "Updates arrive in your notifications,", shot: 1, bullet: 1 },
        { text: "and every order is saved, so you can order it again in one tap.", shot: 2, bullet: 2 },
      ],
    },
    {
      type: "device",
      params: {
        device: "phone", side: "left", kicker: "For regulars", title: "Your cafes, your rewards",
        bullets: ["Save your favourite cafes", "Earn loyalty points as you spend", "One simple profile"],
        shots: [shot("a-favorites"), shot("a-loyalty"), shot("a-profile")],
      },
      lines: [
        { text: "Save your favourite cafes,", shot: 0, bullet: 0 },
        { text: "earn loyalty points at every cafe you visit,", shot: 1, bullet: 1 },
        { text: "and keep it all in one simple profile.", shot: 2, bullet: 2 },
      ],
    },
    {
      type: "grid", post: 1.0,
      params: {
        kicker: "All in one app", title: "Everything you need, at every cafe",
        items: [
          { icon: "MapPin", title: "Find cafes", text: "Nearby, popular, or by name" },
          { icon: "Clapperboard", title: "Cafe reels", text: "Photos, videos and reviews" },
          { icon: "BookOpen", title: "Digital menus", text: "Photos, prices, sizes" },
          { icon: "ShoppingBag", title: "Easy ordering", text: "Takeaway or at your table" },
          { icon: "Clock", title: "Order tracking", text: "From placed to ready" },
          { icon: "Award", title: "Rewards", text: "Favourites and loyalty points" },
        ],
      },
      lines: [{ text: "Find cafes, watch their reels, order and track. All in one app, at every cafe on CafeOS.", say: `Find cafes, watch their reels, order and track. All in one app, at every cafe on ${brand.spoken}.` }],
    },
    {
      type: "cta", pre: 0.5, post: 2.6,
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
