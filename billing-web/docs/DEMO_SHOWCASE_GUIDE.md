# Demo showcase guide

For the CafeOS team showing Website Studio to restaurant owners. Covers what to open, a demo
script, and why nothing in a demo can touch real business data.

## What to open

All of these are public pages; nobody needs to log in. Replace `<site>` with the CafeOS address
(for example `https://billing-app-jade-beta.vercel.app` once this feature is deployed).

| Page | Address | Use it to |
|---|---|---|
| Theme showcase | `<site>/website-themes` | show all six designs, filter by business type, compare them side by side |
| A demo restaurant | `<site>/website-themes/<theme>` | click through a complete website: menu, cart, checkout, About, Contact |
| Try the customizer | `<site>/website-themes/<theme>/customize` | change colours, fonts, sections and text live, on a demo restaurant |

Theme ids: `royal-dining`, `cozy-cafe`, `urban-fast-food`, `fresh-organic`, `indian-heritage`,
`modern-minimal`.

## The six demo restaurants

| Theme | Demo restaurant | City | Menu |
|---|---|---|---|
| Royal Dining | The Gilded Fork | Udaipur | 11 dishes: starters, mains, desserts, beverages |
| Cozy Cafe | Brew & Bloom Café | Mumbai | 12 items: coffee, cold brews, bakery, breakfast |
| Urban Fast Food | Urban Crust Cafe | Gurugram | 14 items: burgers, pizza, sandwiches, sides, coffee, cold beverages, desserts |
| Fresh Organic | Green Basket Kitchen | Bengaluru | 11 items: bowls, salads, cold-pressed juices, smoothies |
| Indian Heritage | Saffron Courtyard | Jaipur | 12 dishes: curries, tandoor, biryani & rice, breads, chaat, breakfast, desserts |
| Modern Minimal | Atelier Bakehouse | Pune | 9 items: bread, pastry, brunch, coffee |

Urban Crust Cafe includes the requested sample items: Classic Cheese Burger ₹199, Peri Peri
Chicken Burger ₹249, Farmhouse Pizza ₹349, Margherita Pizza ₹279, Grilled Sandwich ₹179,
Cappuccino ₹149, Cold Coffee ₹179, Chocolate Brownie ₹129.

All names, phone numbers (`+91 00000 …`) and emails (`@….example`) are made up.

## A 10-minute demo

1. **Showcase** (`/website-themes`): "Six designs, each built for a kind of restaurant." Use the
   filters (Cafe, Fast Food, Fine Dining…) and open **Preview** on one or two themes.
2. **Pick the theme closest to the owner's restaurant** and open its demo site. Show the
   homepage, then the menu: categories, search, adding to the cart, checkout. Point out the
   confirmation: "Demo order placed. This is a preview, so nothing was sent."
3. **Phone view:** open the same page on your phone or narrow the browser. Every theme works on
   phones.
4. **Try customizing:** on the demo site, choose **Try customizing**. Change the primary colour,
   pick a palette, switch the heading font, edit the banner headline, hide a section, reorder
   sections, switch to another theme. Every change shows instantly.
5. **Close:** "Your real menu, prices and photos come straight from CafeOS billing, so the
   website is always in step with your counter. You change the look yourself; publishing is one
   button." Then **Get this for your cafe** goes to registration.

## Why a demo can't touch real data

| Risk | How it is prevented |
|---|---|
| A real order | The demo and preview cart (`CartProvider demo`) never calls the order, sign-in or table APIs. Checkout clears the cart and shows a demo confirmation. Tested: the order count stays the same. |
| Payments | No payment code runs on a demo page; online orders in CafeOS aren't paid on the website anyway. |
| Stock changes | Stock changes only when a real order or sale is created, and a demo creates none. |
| Customer messages | The contact form is disabled in demo and preview ("Preview — messages are not sent from here"). |
| Saving changes | The demo customizer has no Save or Publish; it holds changes in the browser tab only. Image upload is off. |
| Real tenant data | Demo restaurants are built in code (`lib/website/studio/demo.ts`) with fake ids. They never read from or write to the database. |
| Search engines | Demo pages are marked `noindex`, so the made-up restaurants don't show up on Google. |

## Photos

Demo and theme photos are in `public/themes/media/` (WebP, 80 files) and come from
[Unsplash](https://unsplash.com), under the [Unsplash License](https://unsplash.com/license)
(free for commercial use, no attribution required). We credit them here anyway.

<details>
<summary>Photo sources (80)</summary>

| File | Unsplash photo |
|---|---|
| americano | [photo-1514432324607-a09d9b4aefdd](https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd) |
| avocado-toast | [photo-1482049016688-2d3e1b311543](https://images.unsplash.com/photo-1482049016688-2d3e1b311543) |
| berry-parfait | [photo-1488477181946-6428a0291777](https://images.unsplash.com/photo-1488477181946-6428a0291777) |
| biryani | [photo-1589302168068-964664d93dc0](https://images.unsplash.com/photo-1589302168068-964664d93dc0) |
| brioche | [photo-1620921568790-c1cf8984624c](https://images.unsplash.com/photo-1620921568790-c1cf8984624c) |
| brownie | [photo-1606313564200-e75d5e30476c](https://images.unsplash.com/photo-1606313564200-e75d5e30476c) |
| buddha-bowl | [photo-1512621776951-a57141f2eefd](https://images.unsplash.com/photo-1512621776951-a57141f2eefd) |
| burger-classic | [photo-1568901346375-23c9450c58cd](https://images.unsplash.com/photo-1568901346375-23c9450c58cd) |
| burger-combo | [photo-1594212699903-ec8a3eca50f5](https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5) |
| burger-double | [photo-1572802419224-296b0aeee0d9](https://images.unsplash.com/photo-1572802419224-296b0aeee0d9) |
| burger-melt | [photo-1565299507177-b0ac66763828](https://images.unsplash.com/photo-1565299507177-b0ac66763828) |
| burger-peri | [photo-1606755962773-d324e0a13086](https://images.unsplash.com/photo-1606755962773-d324e0a13086) |
| butter-chicken | [photo-1603894584373-5ac82b2ae398](https://images.unsplash.com/photo-1603894584373-5ac82b2ae398) |
| caesar | [photo-1546793665-c74683f339c1](https://images.unsplash.com/photo-1546793665-c74683f339c1) |
| cappuccino | [photo-1534778101976-62847782c213](https://images.unsplash.com/photo-1534778101976-62847782c213) |
| chicken-schnitzel | [photo-1632778149955-e80f8ceca2e8](https://images.unsplash.com/photo-1632778149955-e80f8ceca2e8) |
| cold-coffee | [photo-1461023058943-07fcbe16d735](https://images.unsplash.com/photo-1461023058943-07fcbe16d735) |
| cozy-brunch | [photo-1424847651672-bf20a4b0982b](https://images.unsplash.com/photo-1424847651672-bf20a4b0982b) |
| cozy-cheers | [photo-1495474472287-4d71bcdd2085](https://images.unsplash.com/photo-1495474472287-4d71bcdd2085) |
| cozy-interior | [photo-1554118811-1e0d58224f24](https://images.unsplash.com/photo-1554118811-1e0d58224f24) |
| cozy-latte | [photo-1541167760496-1628856ab772](https://images.unsplash.com/photo-1541167760496-1628856ab772) |
| cozy-sign | [photo-1501339847302-ac426a4a7cbb](https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb) |
| cozy-spread | [photo-1504754524776-8f4f37790ca0](https://images.unsplash.com/photo-1504754524776-8f4f37790ca0) |
| croissant | [photo-1555507036-ab1f4038808a](https://images.unsplash.com/photo-1555507036-ab1f4038808a) |
| espresso | [photo-1511920170033-f8396924c348](https://images.unsplash.com/photo-1511920170033-f8396924c348) |
| french-toast | [photo-1484723091739-30a097e8f929](https://images.unsplash.com/photo-1484723091739-30a097e8f929) |
| fresh-bowls | [photo-1493770348161-369560ae357d](https://images.unsplash.com/photo-1493770348161-369560ae357d) |
| fresh-hero | [photo-1490645935967-10de6ba17061](https://images.unsplash.com/photo-1490645935967-10de6ba17061) |
| fresh-interior | [photo-1600093463592-8e36ae95ef56](https://images.unsplash.com/photo-1600093463592-8e36ae95ef56) |
| fresh-salad-bar | [photo-1498837167922-ddd27525d352](https://images.unsplash.com/photo-1498837167922-ddd27525d352) |
| fried-chicken | [photo-1626082927389-6cd097cdc6ec](https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec) |
| fries | [photo-1561758033-d89a9ad46330](https://images.unsplash.com/photo-1561758033-d89a9ad46330) |
| garden-salad | [photo-1540189549336-e6e99c3679fe](https://images.unsplash.com/photo-1540189549336-e6e99c3679fe) |
| gelato-sundae | [photo-1551024506-0bccd828d307](https://images.unsplash.com/photo-1551024506-0bccd828d307) |
| greek-salad | [photo-1625944230945-1b7dd3b949ab](https://images.unsplash.com/photo-1625944230945-1b7dd3b949ab) |
| green-juice | [photo-1610970881699-44a5587cabec](https://images.unsplash.com/photo-1610970881699-44a5587cabec) |
| grilled-chicken | [photo-1598515214211-89d3c73ae83b](https://images.unsplash.com/photo-1598515214211-89d3c73ae83b) |
| grilled-salmon | [photo-1547592180-85f173990554](https://images.unsplash.com/photo-1547592180-85f173990554) |
| grilled-sandwich | [photo-1528735602780-2552fd46c7af](https://images.unsplash.com/photo-1528735602780-2552fd46c7af) |
| heritage-dining | [photo-1592861956120-e524fc739696](https://images.unsplash.com/photo-1592861956120-e524fc739696) |
| heritage-hero | [photo-1585937421612-70a008356fbe](https://images.unsplash.com/photo-1585937421612-70a008356fbe) |
| heritage-spread | [photo-1504674900247-0877df9cc836](https://images.unsplash.com/photo-1504674900247-0877df9cc836) |
| iced-latte | [photo-1517701604599-bb29b565090c](https://images.unsplash.com/photo-1517701604599-bb29b565090c) |
| idli-sambar | [photo-1630383249896-424e482df921](https://images.unsplash.com/photo-1630383249896-424e482df921) |
| jar-salad | [photo-1505576399279-565b52d4ac71](https://images.unsplash.com/photo-1505576399279-565b52d4ac71) |
| kadai-paneer | [photo-1631452180519-c014fe946bc7](https://images.unsplash.com/photo-1631452180519-c014fe946bc7) |
| lamb-kofta | [photo-1529042410759-befb1204b468](https://images.unsplash.com/photo-1529042410759-befb1204b468) |
| minimal-beans | [photo-1497935586351-b67a49e012bf](https://images.unsplash.com/photo-1497935586351-b67a49e012bf) |
| minimal-cafe | [photo-1555396273-367ea4eb4db5](https://images.unsplash.com/photo-1555396273-367ea4eb4db5) |
| minimal-hero | [photo-1517433670267-08bbd4be890f](https://images.unsplash.com/photo-1517433670267-08bbd4be890f) |
| minimal-pourover | [photo-1442512595331-e89e73853f31](https://images.unsplash.com/photo-1442512595331-e89e73853f31) |
| orange-juice | [photo-1613478223719-2ab802602423](https://images.unsplash.com/photo-1613478223719-2ab802602423) |
| pancakes | [photo-1567620905732-2d1ec7ab7445](https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445) |
| paneer-makhani | [photo-1588166524941-3bf61a9c41db](https://images.unsplash.com/photo-1588166524941-3bf61a9c41db) |
| paneer-tikka | [photo-1567188040759-fb8a883dc6d8](https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8) |
| papdi-chaat | [photo-1610192244261-3f33de3f55e4](https://images.unsplash.com/photo-1610192244261-3f33de3f55e4) |
| pizza-farmhouse | [photo-1513104890138-7c749659a591](https://images.unsplash.com/photo-1513104890138-7c749659a591) |
| pizza-margherita | [photo-1574071318508-1cdbab80d002](https://images.unsplash.com/photo-1574071318508-1cdbab80d002) |
| pizza-pepperoni | [photo-1628840042765-356cda07504e](https://images.unsplash.com/photo-1628840042765-356cda07504e) |
| poke-bowl | [photo-1546069901-ba9599a7e63c](https://images.unsplash.com/photo-1546069901-ba9599a7e63c) |
| pour-over | [photo-1442512595331-e89e73853f31](https://images.unsplash.com/photo-1442512595331-e89e73853f31) |
| prawn-curry | [photo-1559847844-5315695dadae](https://images.unsplash.com/photo-1559847844-5315695dadae) |
| raspberry-cake | [photo-1565958011703-44f9829ba187](https://images.unsplash.com/photo-1565958011703-44f9829ba187) |
| rogan-josh | [photo-1596797038530-2c107229654b](https://images.unsplash.com/photo-1596797038530-2c107229654b) |
| royal-bar | [photo-1514933651103-005eec06c04b](https://images.unsplash.com/photo-1514933651103-005eec06c04b) |
| royal-hero | [photo-1414235077428-338989a2e8c0](https://images.unsplash.com/photo-1414235077428-338989a2e8c0) |
| royal-interior | [photo-1517248135467-4c7edcad34c4](https://images.unsplash.com/photo-1517248135467-4c7edcad34c4) |
| royal-platter | [photo-1476224203421-9ac39bcb3327](https://images.unsplash.com/photo-1476224203421-9ac39bcb3327) |
| royal-terrace | [photo-1559339352-11d035aa65de](https://images.unsplash.com/photo-1559339352-11d035aa65de) |
| samosa | [photo-1601050690597-df0568f70950](https://images.unsplash.com/photo-1601050690597-df0568f70950) |
| smoked-ribs | [photo-1544025162-d76694265947](https://images.unsplash.com/photo-1544025162-d76694265947) |
| smoothies | [photo-1622597467836-f3285f2131b8](https://images.unsplash.com/photo-1622597467836-f3285f2131b8) |
| sourdough | [photo-1509440159596-0249088772ff](https://images.unsplash.com/photo-1509440159596-0249088772ff) |
| sundae | [photo-1563805042-7684c019e1cb](https://images.unsplash.com/photo-1563805042-7684c019e1cb) |
| truffle-pasta | [photo-1645112411341-6c4fd023714a](https://images.unsplash.com/photo-1645112411341-6c4fd023714a) |
| urban-hero | [photo-1551782450-a2132b4ba21d](https://images.unsplash.com/photo-1551782450-a2132b4ba21d) |
| urban-spread | [photo-1600891964599-f61ba0e24092](https://images.unsplash.com/photo-1600891964599-f61ba0e24092) |
| urban-street | [photo-1559925393-8be0ec4767c8](https://images.unsplash.com/photo-1559925393-8be0ec4767c8) |
| veg-pulao | [photo-1603133872878-684f208fb84b](https://images.unsplash.com/photo-1603133872878-684f208fb84b) |
| watermelon-cooler | [photo-1497534446932-c925b458314e](https://images.unsplash.com/photo-1497534446932-c925b458314e) |

</details>

Theme screenshots in `public/themes/shots/` were captured from the demo sites, at 1440x900
(desktop) and 390x844 (phone).
