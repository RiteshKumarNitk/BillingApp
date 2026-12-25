// Video C, horizontal: the full introduction to CafeOS, for meetings with cafe owners, partners and
// investors. Explains what CafeOS is, why it exists, how both sides benefit, how an order flows, and
// how a cafe gets started. Same claims as the other videos (see PLAN.md, "Feature inventory").
module.exports = ({ brand, shot, qrSvg }) => {
  const url = (p) => `${brand.websiteShort}${p}`;
  const o = (name, p, extra = {}) => shot(name, { url: url(p), ...extra });
  const S = brand.spoken;
  return {
    id: "cafeos-platform-16x9",
    title: "CafeOS: the connected platform for cafes and their customers",
    width: 1920, height: 1080, fps: 30, theme: "warm",
    voice: "af_heart", speed: 1.0,
    music: { mood: "calm", bpm: 92, key: 60, seed: 31 },
    captionChars: 60,
    scenes: [
      {
        type: "title", pre: 0.7, post: 1.0,
        params: { title: "The connected platform for cafes", sub: "For cafe owners, their teams, and their customers" },
        lines: [{ text: "This is CafeOS: one platform that connects cafes, their teams, and their customers.", say: `This is ${S}. One platform that connects cafes, their teams, and their customers.` }],
      },
      {
        type: "statement", pre: 0.5,
        params: {
          kicker: "Why we built CafeOS",
          statements: [
            "Most cafes still run on paper, guesswork and separate tools.",
            "Customers want to find a cafe and order from their phone.",
            "CafeOS brings both sides together.",
          ],
        },
        lines: [
          { text: "We built CafeOS because most cafes still run on paper, guesswork, and a handful of tools that don't talk to each other.", say: `We built ${S} because most cafes still run on paper, guesswork, and a handful of tools that don't talk to each other.`, statement: 0 },
          { text: "At the same time, customers want to find a cafe, see its menu, and order from their phone.", statement: 1 },
          { text: "CafeOS brings both sides together, in one connected platform.", say: `${S} brings both sides together, in one connected platform.`, statement: 2 },
        ],
      },
      {
        type: "pains", pre: 0.5,
        params: {
          title: "The everyday problems",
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
          { text: "Every day, cafe owners deal with the same problems." },
          { text: "Handwritten bills. Stock that runs out without warning. Customer details that get lost." },
          { text: "A noisy kitchen. No clear view of sales. And no easy way to control what staff can see and do." },
        ],
      },
      {
        type: "hub", pre: 0.5, post: 1.0,
        params: {
          kicker: "How it fits together", title: "One platform, every side of the cafe",
          nodes: [
            { icon: "LayoutDashboard", label: "Owners" },
            { icon: "UserCog", label: "Staff" },
            { icon: "ChefHat", label: "Kitchen" },
            { icon: "Smartphone", label: "Customers" },
            { icon: "ShoppingBag", label: "Orders" },
            { icon: "QrCode", label: "Website & QR" },
          ],
        },
        lines: [
          { text: "At the centre is CafeOS.", say: `At the centre is ${S}.` },
          { text: "Owners run the business from a web dashboard. Staff bill and serve. The kitchen works from a live queue." },
          { text: "And customers find cafes and order through the CafeOS app, or by scanning a QR code at their table.", say: `And customers find cafes and order through the ${S} app, or by scanning a Q R code at their table.` },
        ],
      },
      {
        type: "grid", post: 0.9,
        params: {
          kicker: "For customers", title: "One app for the cafes around them",
          items: [
            { icon: "MapPin", title: "Find cafes", text: "Nearby, popular, or by name" },
            { icon: "Clapperboard", title: "Cafe reels", text: "Photos, videos and reviews" },
            { icon: "BookOpen", title: "Digital menus", text: "Photos, prices, sizes, offers" },
            { icon: "ShoppingBag", title: "Easy ordering", text: "Takeaway or at the table" },
            { icon: "Clock", title: "Order tracking", text: "From placed to ready" },
            { icon: "Award", title: "Rewards", text: "Favourites and loyalty points" },
          ],
        },
        lines: [
          { text: "For customers, CafeOS is one app for the cafes around them.", say: `For customers, ${S} is one app for the cafes around them.` },
          { text: "They find cafes, watch the cafes' own reels, browse real menus, order in a few taps, follow the order until it's ready, and earn loyalty points." },
        ],
      },
      {
        type: "device",
        params: {
          device: "phone", side: "left", kicker: "The customer app", title: "From craving to cup",
          bullets: ["Find a cafe, or spot one in Discover", "Choose from the menu", "Order, and pay at the cafe", "Follow it until it's ready"],
          shots: [shot("a-home"), shot("a-discover"), shot("a-menu-coffee"), shot("a-item"), shot("a-order")],
        },
        lines: [
          { text: "A customer opens the app and finds a cafe nearby,", shot: 0, bullet: 0 },
          { text: "or spots something good in the cafes' reels.", shot: 1 },
          { text: "They browse the menu,", shot: 2, bullet: 1 },
          { text: "choose a size and add-ons, and place the order. Payment happens at the cafe.", shot: 3, bullet: 2, tap: [0.5, 0.955], tapDelay: 2.4 },
          { text: "Then they follow it, step by step, until it's ready.", shot: 4, bullet: 3 },
        ],
      },
      {
        type: "grid", post: 0.9,
        params: {
          kicker: "For cafe owners", title: "Everything to run the cafe",
          items: [
            { icon: "Receipt", title: "Billing & GST", text: "Discounts, held bills, invoices" },
            { icon: "Package", title: "Menu & stock", text: "Bulk updates, low-stock alerts" },
            { icon: "ChefHat", title: "Orders & kitchen", text: "Accept, prepare, ready" },
            { icon: "Users", title: "Customers", text: "History and loyalty points" },
            { icon: "UserCog", title: "Team & roles", text: "Exactly the right access" },
            { icon: "ChartColumn", title: "Reports & expenses", text: "Profit, GST, CSV exports" },
          ],
        },
        lines: [
          { text: "For cafe owners, CafeOS is everything needed to run the cafe.", say: `For cafe owners, ${S} is everything needed to run the cafe.` },
          { text: "Billing with GST, menu and stock, orders and the kitchen, customers and loyalty, the team and their roles, and reports.", say: "Billing with G S T, menu and stock, orders and the kitchen, customers and loyalty, the team and their roles, and reports." },
        ],
      },
      {
        type: "device",
        params: {
          device: "browser", side: "right", kicker: "Billing", title: "A counter that keeps up",
          bullets: ["Sizes and add-ons in a tap", "GST and discounts worked out", "Hold and resume bills", "A GST invoice for every sale"],
          shots: [
            o("o-pos-cart", "/billing", { zoom: [0.76, 0.14, 0.24, 0.36] }),
            o("o-pos-discount", "/billing", { zoom: [0.76, 0.6, 0.24, 0.3] }),
            o("o-pos-held", "/billing", { zoom: [0.32, 0.4, 0.36, 0.22] }),
            o("o-invoice", "/transactions"),
          ],
        },
        lines: [
          { text: "At the counter, staff add items with their sizes and add-ons in a tap.", shot: 0, bullet: 0 },
          { text: "Discounts and GST are worked out automatically, and payment can be cash, card or UPI.", say: "Discounts and G S T are worked out automatically, and payment can be cash, card, or U P I.", shot: 1, bullet: 1 },
          { text: "A busy table's bill can be held and resumed later,", shot: 2, bullet: 2 },
          { text: "and every sale gets an invoice, ready to print.", shot: 3, bullet: 3 },
        ],
      },
      {
        type: "device",
        params: {
          device: "browser", side: "left", kicker: "Orders & kitchen", title: "Online orders, without the chaos",
          bullets: ["App and QR orders in one list", "Accept, hold or reject", "A live kitchen queue", "Customers see every step"],
          shots: [
            o("o-orders", "/orders", { zoom: [0.21, 0.22, 0.75, 0.31] }),
            o("o-kitchen", "/kitchen"),
            o("o-kitchen-2", "/kitchen"),
          ],
          phoneShots: [shot("a-order"), shot("a-notifications")],
        },
        lines: [
          { text: "Orders from the app and from table QR codes arrive in one list, where the cafe accepts, holds or rejects them.", say: "Orders from the app and from table Q R codes arrive in one list, where the cafe accepts, holds, or rejects them.", shot: 0, bullet: 0 },
          { text: "", hold: 0.4, shot: 0, bullet: 1, tap: [0.325, 0.462], tapDelay: 0.1 },
          { text: "Accepted orders go to the kitchen queue, and move from new, to preparing, to ready.", shot: 1, bullet: 2 },
          { text: "", hold: 0.5, shot: 2 },
          { text: "The customer sees each step in the app, with an update in their notifications.", shot: 2, bullet: 3, phone: 0 },
          { text: "", hold: 0.8, phone: 1 },
        ],
      },
      {
        type: "device",
        params: {
          device: "browser", side: "right", kicker: "Insights", title: "Numbers owners can trust",
          bullets: ["Real profit, after costs and expenses", "GST, peak hours, payment methods", "Top items and customers", "Exports for the accountant"],
          shots: [
            o("o-reports", "/reports", { zoom: [0.17, 0.16, 0.82, 0.64] }),
            o("o-reports-2", "/reports"),
            o("o-reports-3", "/reports"),
          ],
        },
        lines: [
          { text: "Owners see their real profit, after the cost of goods and their expenses. Only the people they choose can see it.", shot: 0, bullet: 0 },
          { text: "Reports show GST collected, the busiest hours, and how customers pay,", say: "Reports show G S T collected, the busiest hours, and how customers pay,", shot: 1, bullet: 1 },
          { text: "along with the best-selling categories and top customers.", shot: 2, bullet: 2 },
          { text: "And sales, GST and expenses export as CSV files for the accountant.", say: "And sales, G S T, and expenses export as C S V files for the accountant.", shot: 2, bullet: 3 },
        ],
      },
      {
        type: "device",
        params: {
          device: "browser", side: "left", kicker: "The digital cafe", title: "Every cafe gets a website",
          bullets: ["Six themes, with a live preview", "A menu customers can order from", "A QR code for every table"],
          shots: [
            o("o-studio-themes", "/website-studio"),
            o("o-studio-brand", "/website-studio"),
            o("o-tables", "/tables"),
          ],
          phoneShots: [shot("m-site"), shot("m-shop-2")],
        },
        lines: [
          { text: "Each cafe also gets its own website, built in Website Studio from six restaurant themes.", shot: 0, bullet: 0 },
          { text: "Owners change colours, fonts and photos with a live preview, and publish when they're ready.", shot: 1, phone: 0 },
          { text: "Customers can browse the menu and order from their phone.", shot: 1, bullet: 1, phone: 1 },
          { text: "And every table gets its own QR code, so orders arrive with the table number.", say: "And every table gets its own Q R code, so orders arrive with the table number.", shot: 2, bullet: 2 },
        ],
      },
      {
        type: "device",
        params: {
          device: "phone", side: "right", kicker: "Discover", title: "Where cafes meet new customers",
          bullets: ["Cafes post photos and videos", "With music and a dish from the menu", "Customers like, save and review", "And order straight from a post"],
          shots: [shot("a-owner-editor"), shot("a-discover"), shot("a-discover-profile"), shot("a-discover-order")],
        },
        lines: [
          { text: "Discover connects the two sides. Cafes post photos and short videos from the app,", shot: 0, bullet: 0 },
          { text: "with music, and a dish from their menu.", shot: 0, bullet: 1 },
          { text: "Customers scroll the reels, like and save them,", shot: 1, bullet: 2 },
          { text: "and read the cafe's ratings and reviews.", shot: 2 },
          { text: "When something looks good, they order it straight from the post.", shot: 3, bullet: 3 },
        ],
      },
      {
        type: "steps", post: 0.9,
        params: {
          kicker: "How an order flows", title: "From order to counter",
          items: ["The customer orders in the app or by QR", "The cafe accepts it", "The kitchen prepares it", "The customer sees it's ready", "They pay at the counter"],
        },
        lines: [
          { text: "Here's how it all connects. A customer orders, in the app or by scanning a table's QR code.", say: "Here's how it all connects. A customer orders, in the app, or by scanning a table's Q R code.", step: 0 },
          { text: "The cafe accepts it.", step: 1 },
          { text: "The kitchen prepares it.", step: 2 },
          { text: "The customer sees that it's ready,", step: 3 },
          { text: "and pays at the counter, where the sale, the stock and the customer's loyalty points are all recorded.", step: 4 },
        ],
      },
      {
        type: "grid", post: 0.9,
        params: {
          kicker: "Built for real cafes", title: "Made to be relied on",
          items: [
            { icon: "Monitor", title: "Works in the browser", text: "On a computer or a tablet" },
            { icon: "Receipt", title: "GST-ready", text: "Tax on every bill and invoice" },
            { icon: "ShieldCheck", title: "Private to each cafe", text: "Every cafe's data kept apart" },
            { icon: "UserCog", title: "Roles & permissions", text: "Staff see only what they need" },
            { icon: "Globe", title: "Online presence", text: "Website, menu and QR codes" },
            { icon: "Smartphone", title: "Customer app", text: "Coming soon to Android" },
          ],
        },
        lines: [
          { text: "CafeOS works in the browser, on a computer or a tablet. Bills are GST-ready.", say: `${S} works in the browser, on a computer or a tablet. Bills are G S T ready.` },
          { text: "Each cafe's data is private to that cafe, staff see only what their role allows, and the customer app is coming soon to Android." },
        ],
      },
      {
        type: "steps", post: 0.9,
        params: {
          kicker: "Getting started", title: "How a cafe joins",
          items: ["Register your cafe", "We review and activate it", "Add your menu, team and tables", "Start billing and taking orders"],
        },
        lines: [
          { text: "Joining takes four steps. A cafe registers on the website,", step: 0 },
          { text: "our team reviews and activates the account,", step: 1 },
          { text: "the owner adds the menu, the team and the tables,", step: 2 },
          { text: "and the cafe starts billing and taking orders.", step: 3 },
        ],
      },
      {
        type: "cta", pre: 0.5, post: 3.2,
        params: {
          headline: "Join the CafeOS ecosystem.", sub: `Cafes: register today · ${brand.trial}`,
          badge: brand.appBadge,
          qrSvg: qrSvg(brand.registerUrl), qrLabel: "Scan to register your cafe",
          contact: [["Phone", brand.phone], ["Mail", brand.email], ["Globe", brand.websiteShort]],
          smallprint: brand.smallprint,
        },
        lines: [
          { text: "CafeOS. One platform for cafes, their teams, and their customers.", say: `${S}. One platform for cafes, their teams, and their customers.` },
          { text: "Cafes can register today and start with a free trial. Customers: the app is coming soon to Android. To talk to us, call or email, and we'll help you get started." },
        ],
      },
    ],
  };
};
