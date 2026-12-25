// Video B, horizontal: for cafe owners. Goal: register the cafe on CafeOS.
// Every claim matches the owner web app as captured (see PLAN.md, "Feature inventory"). Not said on
// purpose: automatic daily stock refill (its scheduled job is not set up in production yet) and a
// trial length (it could not be checked against production).
module.exports = ({ brand, shot, qrSvg }) => {
  const url = (p) => `${brand.websiteShort}${p}`;
  const o = (name, p, extra = {}) => shot(name, { url: url(p), ...extra });
  return {
    id: "cafeos-owner-16x9",
    title: "CafeOS for cafe owners: everything your cafe needs, in one platform",
    width: 1920, height: 1080, fps: 30, theme: "dark",
    voice: "af_heart", speed: 1.0,
    music: { mood: "steady", bpm: 100, key: 57, seed: 23 },
    captionChars: 60,
    scenes: [
      {
        type: "pains", pre: 0.7,
        params: {
          title: "Running a cafe should be easier.",
          items: [
            { icon: "NotebookPen", text: "Bills written by hand" },
            { icon: "PackageX", text: "Stock runs out without warning" },
            { icon: "BookUser", text: "Customer details lost" },
            { icon: "ChefHat", text: "Orders shouted to the kitchen" },
            { icon: "TrendingDown", text: "No clear view of sales" },
            { icon: "UserCog", text: "Staff access hard to control" },
          ],
        },
        lines: [
          { text: "Running a cafe is hard work." },
          { text: "Bills written by hand. Stock that runs out without warning. Customer details lost in a notebook." },
          { text: "Orders shouted across the kitchen. And at the end of the day, no clear picture of how you did." },
        ],
      },
      {
        type: "logo", pre: 0.5, post: 1.0,
        params: { tagline: "Everything your cafe needs, in one platform" },
        lines: [{ text: "Meet CafeOS. Everything your cafe needs, in one platform.", say: `Meet ${brand.spoken}. Everything your cafe needs, in one platform.` }],
      },
      {
        type: "device",
        params: {
          device: "browser", side: "left", kicker: "Billing", title: "Fast, smart billing",
          bullets: ["Your menu on one screen", "Sizes and add-ons in a tap", "GST and discounts worked out", "Cash, card or UPI", "Hold a bill, resume it later", "Every bill saved, with an invoice"],
          shots: [
            o("o-pos-menu", "/billing"),
            o("o-pos-modal", "/billing", { zoom: [0.35, 0.2, 0.3, 0.6] }),
            o("o-pos-cart", "/billing", { zoom: [0.76, 0.14, 0.24, 0.36] }),
            o("o-pos-discount", "/billing", { zoom: [0.76, 0.6, 0.24, 0.3] }),
            o("o-pos-held", "/billing", { zoom: [0.32, 0.4, 0.36, 0.22] }),
            o("o-transactions", "/transactions"),
            o("o-invoice", "/transactions"),
          ],
        },
        lines: [
          { text: "Start with billing. Your whole menu, with photos, on one screen.", shot: 0, bullet: 0 },
          { text: "Tap an item, and choose its size and add-ons.", shot: 1, bullet: 1, tap: [0.565, 0.37], tapDelay: 1.6 },
          { text: "It's on the bill in a second.", shot: 2 },
          { text: "Add a discount, and CafeOS works out the GST and the total.", say: `Add a discount, and ${brand.spoken} works out the G S T and the total.`, shot: 3, bullet: 2 },
          { text: "Take payment by cash, card or UPI.", say: "Take payment by cash, card, or U P I.", shot: 3, bullet: 3 },
          { text: "Busy table? Hold the bill, and pick it up later.", shot: 4, bullet: 4 },
          { text: "Every sale is saved in your transactions,", shot: 5, bullet: 5 },
          { text: "with an invoice ready to print.", shot: 6 },
        ],
      },
      {
        type: "device",
        params: {
          device: "browser", side: "right", kicker: "Menu & stock", title: "Know what's in stock",
          bullets: ["Prices, photos and stock in one place", "Track stock, or mark items always available", "Update many items at once", "Low-stock alerts"],
          shots: [
            o("o-products", "/products"),
            o("o-product-edit", "/products", { zoom: [0.3, 0.66, 0.58, 0.32] }),
            o("o-inventory", "/inventory"),
            o("o-lowstock", "/products?lowStock=true"),
          ],
        },
        lines: [
          { text: "Your menu lives in one place, with prices, photos and stock.", shot: 0, bullet: 0 },
          { text: "Track stock item by item, or mark made-to-order items as always available.", shot: 1, bullet: 1 },
          { text: "Update stock and prices for many items at once.", shot: 2, bullet: 2 },
          { text: "And CafeOS tells you when something is running low, before it runs out.", say: `And ${brand.spoken} tells you when something is running low, before it runs out.`, shot: 3, bullet: 3 },
        ],
      },
      {
        type: "device",
        params: {
          device: "browser", side: "left", kicker: "Orders & kitchen", title: "Every order, in order",
          bullets: ["App and QR orders in one list", "Accept, hold or reject", "A kitchen queue, new to ready", "Customers see each step"],
          shots: [
            o("o-orders", "/orders", { zoom: [0.21, 0.22, 0.75, 0.31] }),
            o("o-orders-accepted", "/orders"),
            o("o-kitchen", "/kitchen"),
            o("o-kitchen-2", "/kitchen"),
          ],
          phoneShots: [shot("a-success"), shot("a-order")],
        },
        lines: [
          { text: "Orders from the CafeOS app and your table QR codes arrive in one list.", say: `Orders from the ${brand.spoken} app and your table Q R codes arrive in one list.`, shot: 0, bullet: 0, phone: 0 },
          { text: "Accept, hold or reject each one with a tap.", shot: 0, bullet: 1, tap: [0.325, 0.462], tapDelay: 2.0 },
          { text: "", hold: 0.8, shot: 1 },
          { text: "Accepted orders go straight to the kitchen queue,", shot: 2, bullet: 2 },
          { text: "where your team moves each ticket from new, to preparing, to ready.", shot: 3 },
          { text: "And the customer sees every step in the app.", shot: 3, bullet: 3, phone: 1 },
        ],
      },
      {
        type: "device",
        params: {
          device: "browser", side: "right", kicker: "Customers", title: "Know your regulars",
          bullets: ["Saved from every bill and order", "Spend, visits and order history", "Loyalty points on every bill", "Export your list to CSV"],
          shots: [
            o("o-customers", "/customers"),
            o("o-customer", "/customers"),
            o("o-customers", "/customers"),
          ],
          phoneShots: [shot("a-loyalty")],
        },
        lines: [
          { text: "Every customer from your bills and orders is saved, with what they spend and when they last came in.", shot: 0, bullet: 0 },
          { text: "Open a profile to see their full order history.", shot: 1, bullet: 1 },
          { text: "Regulars earn loyalty points on every bill, and see them in the app.", shot: 1, bullet: 2, phone: 0 },
          { text: "And you can export the whole list as a spreadsheet.", shot: 2, bullet: 3, tap: [0.95, 0.136], tapDelay: 1.2 },
        ],
      },
      {
        type: "device",
        params: {
          device: "browser", side: "left", kicker: "Team", title: "The right access for everyone",
          bullets: ["Invite your team", "Owner, manager, cashier, kitchen", "Choose what each role can do"],
          shots: [
            o("o-users", "/users"),
            o("o-roles", "/roles"),
            o("o-role-new", "/roles", { zoom: [0.29, 0.2, 0.42, 0.6] }),
          ],
        },
        lines: [
          { text: "Invite your team, each with their own login.", shot: 0, bullet: 0 },
          { text: "Give each person a role, like manager, cashier or kitchen.", shot: 1, bullet: 1 },
          { text: "And choose exactly what each role can do, from creating bills to seeing profit.", shot: 2, bullet: 2 },
        ],
      },
      {
        type: "device",
        params: {
          device: "browser", side: "right", kicker: "Insights", title: "See how you're really doing",
          bullets: ["Today's sales at a glance", "Expenses and real profit", "GST, peak hours, payments", "Top items and customers", "CSV exports for your accountant"],
          shots: [
            o("o-dashboard", "/dashboard", { zoom: [0.17, 0.08, 0.82, 0.58] }),
            o("o-expenses", "/expenses"),
            o("o-reports", "/reports", { zoom: [0.17, 0.16, 0.82, 0.64] }),
            o("o-reports-2", "/reports"),
            o("o-reports-3", "/reports"),
            o("o-reports", "/reports", { zoom: [0.17, 0.16, 0.82, 0.64] }),
          ],
        },
        lines: [
          { text: "Your dashboard shows today's sales the moment you open it.", shot: 0, bullet: 0 },
          { text: "Record expenses like rent, salaries and supplies,", shot: 1, bullet: 1 },
          { text: "and see your real profit, after costs and expenses. Only the people you choose can see it.", shot: 2 },
          { text: "Track the GST you've collected, your busiest hours, and how customers pay.", say: "Track the G S T you've collected, your busiest hours, and how customers pay.", shot: 3, bullet: 2 },
          { text: "See your best-selling categories and your top customers.", shot: 4, bullet: 3 },
          { text: "And export sales, GST and expenses for your accountant.", say: "And export sales, G S T, and expenses for your accountant.", shot: 5, bullet: 4, tap: [0.625, 0.365], tapDelay: 1.6 },
        ],
      },
      {
        type: "device",
        params: {
          device: "browser", side: "left", kicker: "Your digital cafe", title: "Your cafe, online",
          bullets: ["Six restaurant themes", "Your colours, fonts and photos, live", "Your menu, open for orders", "A QR code for every table"],
          shots: [
            o("o-studio-themes", "/website-studio"),
            o("o-studio-brand", "/website-studio"),
            o("o-studio-publish", "/website-studio"),
            o("o-site", ""),
            o("o-tables", "/tables"),
          ],
          phoneShots: [shot("m-site"), shot("m-shop-2")],
        },
        lines: [
          { text: "Build your cafe's own website in Website Studio. Start from one of six restaurant themes,", shot: 0, bullet: 0 },
          { text: "then change the colours, fonts and photos, and watch every change appear as you make it.", shot: 1, bullet: 1 },
          { text: "When it looks right, publish it.", shot: 2 },
          { text: "Customers can browse your menu and order, right from their phone.", shot: 3, bullet: 2, phone: 0 },
          { text: "", hold: 0.6, phone: 1 },
          { text: "Print a QR code for each table. Guests scan it and order, and the order arrives with their table number.", say: "Print a Q R code for each table. Guests scan it and order, and the order arrives with their table number.", shot: 4, bullet: 3 },
        ],
      },
      {
        type: "device",
        params: {
          device: "phone", side: "right", kicker: "Discover", title: "Show customers what's fresh",
          bullets: ["Post photos and short videos", "Add music and a dish from your menu", "Customers order from your post", "Likes, ratings and reviews"],
          shots: [shot("a-owner-editor"), shot("a-discover"), shot("a-discover-order"), shot("a-owner-posts")],
        },
        lines: [
          { text: "Then show customers what's fresh. Post photos and short videos of your cafe to Discover, the reels in the CafeOS app.", say: `Then show customers what's fresh. Post photos and short videos of your cafe to Discover, the reels in the ${brand.spoken} app.`, shot: 0, bullet: 0 },
          { text: "Add music, and feature a dish from your menu.", shot: 0, bullet: 1 },
          { text: "Customers scroll past your post, and can order that dish straight from it.", shot: 1, bullet: 2 },
          { text: "", hold: 0.6, shot: 2 },
          { text: "And you see every like, your rating, and what customers write about you.", shot: 3, bullet: 3 },
        ],
      },
      {
        type: "hub", pre: 0.5, post: 1.0,
        params: {
          kicker: "One connected platform", title: "Everything works together",
          nodes: [
            { icon: "Receipt", label: "Billing" },
            { icon: "Package", label: "Menu & stock" },
            { icon: "ShoppingBag", label: "Orders" },
            { icon: "ChefHat", label: "Kitchen" },
            { icon: "Users", label: "Customers" },
            { icon: "UserCog", label: "Team" },
            { icon: "ChartColumn", label: "Reports" },
            { icon: "Globe", label: "Website & QR" },
            { icon: "Clapperboard", label: "Discover" },
          ],
        },
        lines: [
          { text: "Billing, stock, orders, kitchen, customers, your team, your website, and Discover. All connected, in one place." },
          { text: "When a customer orders, your team sees it, and your sales, stock and reports keep up on their own." },
        ],
      },
      {
        type: "steps", post: 0.9,
        params: {
          kicker: "Getting started", title: "Up and running, step by step",
          items: ["Register your cafe", "We review and activate it", "Add your menu, team and tables", "Start billing and taking orders"],
        },
        lines: [
          { text: "Getting started is simple. Register your cafe,", step: 0 },
          { text: "our team reviews and activates your account,", step: 1 },
          { text: "add your menu, your team and your tables,", step: 2 },
          { text: "and start billing and taking orders.", step: 3 },
        ],
      },
      {
        type: "cta", pre: 0.5, post: 3.0,
        params: {
          headline: "Take your cafe to the next level.", sub: `Join CafeOS · ${brand.trial}`,
          qrSvg: qrSvg(brand.registerUrl), qrLabel: "Scan to register your cafe",
          contact: [["Phone", brand.phone], ["Mail", brand.email], ["Globe", brand.websiteShort]],
          smallprint: brand.smallprint,
        },
        lines: [
          { text: "Take your cafe to the next level. Join CafeOS, and manage your cafe smarter.", say: `Take your cafe to the next level. Join ${brand.spoken}, and manage your cafe smarter.` },
          { text: "Start with a free trial. No credit card needed. Scan the code to register, or call us to get started." },
        ],
      },
    ],
  };
};
