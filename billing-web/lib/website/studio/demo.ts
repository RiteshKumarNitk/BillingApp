import type { SiteConfig, SiteData, SiteProduct, StudioThemeId, DayHours, DayKey } from './types';
import { buildDefaultSiteConfig } from './defaults';

// Demo restaurants for the theme gallery, the public showcase (/website-themes) and the demo customizer.
// Pure static data: nothing here is read from or written to the database, product ids are
// prefixed "demo-", and every demo page runs the cart in demo mode (components/website/
// CartContext.tsx), which never calls the order, auth or visit APIs. Business names, addresses and
// phone numbers are fictional (phone numbers use the reserved 00000 pattern so they dial nowhere).
// Photos: Unsplash (Unsplash License), stored under public/themes/media — see docs/DEMO_SHOWCASE_GUIDE.md.

const m = (key: string) => `/themes/media/${key}.webp`;

let n = 0;
function p(name: string, category: string, price: number, image: string | null, description: string, extra: Partial<SiteProduct> = {}): SiteProduct {
  n += 1;
  return {
    id: `demo-${n}`,
    name,
    category,
    salePrice: price,
    mrp: extra.mrp ?? price,
    description,
    imageUrl: image ? m(image) : null,
    productType: 'SIMPLE',
    stock: 100,
    inventoryMode: 'ALWAYS_AVAILABLE',
    isFeatured: false,
    isAvailable: true,
    foodType: 'VEG',
    variants: [],
    comboComponents: [],
    ...extra,
  };
}

const hours = (open: string, close: string, closedDay?: DayKey): Partial<Record<DayKey, DayHours>> => {
  const days: DayKey[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  return Object.fromEntries(days.map((d) => [d, { closed: d === closedDay, open, close }]));
};

interface DemoSite {
  themeId: StudioThemeId;
  data: SiteData;
  build: (base: SiteConfig) => SiteConfig;
}

function site(themeId: StudioThemeId, info: Omit<SiteData, 'tenantId' | 'slug' | 'currency' | 'latitude' | 'longitude' | 'coverImageUrl' | 'shopFrontImageUrl' | 'logoUrl'>, build: DemoSite['build']): DemoSite {
  return {
    themeId,
    data: { tenantId: `demo-${themeId}`, slug: themeId, currency: 'INR', latitude: null, longitude: null, coverImageUrl: null, shopFrontImageUrl: null, logoUrl: null, ...info },
    build,
  };
}

function setSection<T extends SiteConfig['sections'][number]['type']>(c: SiteConfig, type: T, patch: (s: Extract<SiteConfig['sections'][number], { type: T }>) => void) {
  const s = c.sections.find((x) => x.type === type) as Extract<SiteConfig['sections'][number], { type: T }> | undefined;
  if (s) patch(s);
}

const nonVeg = { foodType: 'NON_VEG' } as const;
const featured = { isFeatured: true } as const;

export const DEMO_SITES: DemoSite[] = [
  site('royal-dining', {
    name: 'The Gilded Fork',
    tagline: 'Modern Indian fine dining',
    aboutText: null,
    address: '12 Lake Palace Road',
    city: 'Udaipur',
    phone: '+91 00000 11001',
    email: 'reservations@gildedfork.example',
    products: [
      p('Lamb Seekh, Smoked Yoghurt', 'Starters', 695, 'lamb-kofta', 'Charcoal-grilled lamb, burnt garlic yoghurt, pickled shallots.', { ...nonVeg, ...featured }),
      p('Garden of Greens', 'Starters', 545, 'garden-salad', 'Heirloom leaves, roasted seeds, citrus and jaggery dressing.'),
      p('Tandoori Prawns', 'Starters', 895, 'prawn-curry', 'Tiger prawns, kasundi glaze, coconut and curry leaf.', nonVeg),
      p('Grilled Salmon, Quinoa', 'Mains', 1450, 'grilled-salmon', 'Norwegian salmon, lemon quinoa, charred greens.', { ...nonVeg, ...featured }),
      p('Truffle Tagliatelle', 'Mains', 1150, 'truffle-pasta', 'Hand-cut pasta, black truffle, aged parmesan.', featured),
      p('Smoked Pork Ribs', 'Mains', 1350, 'smoked-ribs', 'Twelve-hour ribs, tamarind barbecue glaze.', nonVeg),
      p('Chicken Milanese', 'Mains', 1050, 'chicken-schnitzel', 'Crumbed chicken, cream sauce, broccolini.', nonVeg),
      p('Vanilla Bean Gelato', 'Desserts', 495, 'gelato-sundae', 'Madagascar vanilla, salted caramel, praline crumb.', featured),
      p('Raspberry Mille-feuille', 'Desserts', 545, 'raspberry-cake', 'Crisp layers, raspberry, Chantilly cream.'),
      p('Saffron Rose Cooler', 'Beverages', 325, null, 'Kashmiri saffron, rose, chilled sparkling water.'),
      p('Single Estate Pour-over', 'Beverages', 295, 'pour-over', 'Chikmagalur beans, brewed to order.'),
    ],
  }, (c) => {
    c.brand.tagline = 'Modern Indian fine dining';
    setSection(c, 'hero', (s) => { s.data.heading = 'An evening worth remembering'; s.data.subheading = 'Seasonal tasting menus, rare ingredients and a dining room lit by candlelight, overlooking Lake Pichola.'; s.data.ctaText = 'Explore the menu'; s.data.secondaryText = 'Reservations'; s.data.secondaryTarget = 'contact'; });
    setSection(c, 'about', (s) => { s.data.body = 'The Gilded Fork opened in 2016 with a simple promise: Indian produce, cooked with patience and served with ceremony. Our chefs work with farmers across Rajasthan to build a menu that changes with the seasons.\n\nEvery evening is unhurried. Settle in, let us guide you through the menu, and stay for dessert.'; });
    setSection(c, 'gallery', (s) => { s.visible = true; s.data.images = [{ url: m('royal-interior'), caption: 'The main dining room' }, { url: m('royal-bar'), caption: 'The bar' }, { url: m('royal-platter'), caption: 'Sharing platters' }, { url: m('royal-terrace'), caption: 'Lake terrace' }]; });
    c.contact.hours = hours('18:30', '23:30', 'monday');
    c.contact.socialLinks.instagram = 'https://instagram.com/';
    return c;
  }),
  site('cozy-cafe', {
    name: 'Brew & Bloom Café',
    tagline: 'Coffee, bakes and slow mornings',
    aboutText: null,
    address: '7 Linking Road, Bandra West',
    city: 'Mumbai',
    phone: '+91 00000 22002',
    email: 'hello@brewandbloom.example',
    products: [
      p('Cappuccino', 'Coffee', 180, 'cappuccino', 'Double shot, silky microfoam.', featured),
      p('Espresso', 'Coffee', 140, 'espresso', 'A double shot, pulled short and sweet.'),
      p('Americano', 'Coffee', 160, 'americano', 'Espresso lengthened with hot water.'),
      p('Iced Latte', 'Cold Brews', 210, 'iced-latte', 'Espresso over ice and cold milk.', featured),
      p('Classic Cold Coffee', 'Cold Brews', 220, 'cold-coffee', 'Blended with ice cream, just like it should be.'),
      p('Butter Croissant', 'Bakery', 140, 'croissant', 'Laminated in-house for three days.', featured),
      p('Brioche Loaf', 'Bakery', 260, 'brioche', 'Soft, buttery, perfect for toast.'),
      p('Blueberry French Toast', 'Breakfast', 320, 'french-toast', 'Brioche, berries, maple syrup.', featured),
      p('Buttermilk Pancakes', 'Breakfast', 290, 'pancakes', 'Stacked high with honey butter.'),
      p('Avocado Toast', 'Breakfast', 340, 'avocado-toast', 'Sourdough, smashed avocado, soft egg.'),
      p('Fudge Brownie', 'Desserts', 150, 'brownie', 'Dark chocolate, crackly top.'),
      p('Berry Parfait', 'Desserts', 190, 'berry-parfait', 'Greek yoghurt, berries, granola.'),
    ],
  }, (c) => {
    c.brand.tagline = 'Coffee, bakes and slow mornings';
    setSection(c, 'hero', (s) => { s.data.heading = 'Your daily cup of happiness'; s.data.subheading = 'Specialty coffee, croissants out of the oven by 8 and a window seat with your name on it.'; });
    setSection(c, 'about', (s) => { s.data.body = 'Brew & Bloom started as a tiny coffee cart in 2019. Today it is a cosy corner on Linking Road where regulars know each other by name. We roast small batches every week and bake everything in-house.'; });
    setSection(c, 'offers', (s) => { s.data.items = [{ id: 'o1', title: 'Breakfast for two', description: 'Two coffees and two bakes, every morning until 11.', badge: '₹499', imageUrl: m('cozy-brunch') }, { id: 'o2', title: 'Coffee & cookie', description: 'Any hot coffee with a choc-chip cookie, all day.', badge: '₹249', imageUrl: m('cozy-cheers') }]; });
    setSection(c, 'gallery', (s) => { s.data.images = [{ url: m('cozy-interior'), caption: 'Our corner' }, { url: m('cozy-sign'), caption: '' }, { url: m('cozy-spread'), caption: 'Weekend brunch' }, { url: m('cozy-cheers'), caption: '' }]; });
    c.contact.hours = hours('08:00', '22:00');
    c.contact.socialLinks.instagram = 'https://instagram.com/';
    return c;
  }),
  site('urban-fast-food', {
    name: 'Urban Crust Cafe',
    tagline: 'Burgers. Pizza. No waiting.',
    aboutText: null,
    address: 'Shop 4, Sector 29 Market',
    city: 'Gurugram',
    phone: '+91 00000 33003',
    email: 'orders@urbancrust.example',
    products: [
      p('Classic Cheese Burger', 'Burgers', 199, 'burger-classic', 'Smashed veg patty, cheddar, house sauce.', featured),
      p('Peri Peri Chicken Burger', 'Burgers', 249, 'burger-peri', 'Crispy chicken, peri peri mayo, slaw.', { ...nonVeg, ...featured }),
      p('Double Smash Burger', 'Burgers', 299, 'burger-double', 'Two patties, double cheese, pickles.', nonVeg),
      p('Cheese Lava Burger', 'Burgers', 279, 'burger-melt', 'Molten cheese core, caramelised onions.'),
      p('Farmhouse Pizza', 'Pizza', 349, 'pizza-farmhouse', 'Onion, capsicum, tomato, mushroom, mozzarella.', featured),
      p('Margherita Pizza', 'Pizza', 279, 'pizza-margherita', 'San Marzano tomato, fresh mozzarella, basil.'),
      p('Pepperoni Pizza', 'Pizza', 399, 'pizza-pepperoni', 'Loaded with chicken pepperoni.', nonVeg),
      p('Grilled Sandwich', 'Sandwiches', 179, 'grilled-sandwich', 'Cheese, veggies and green chutney, pressed hot.', featured),
      p('Crispy Fried Chicken', 'Sandwiches', 259, 'fried-chicken', 'Two pieces, buttermilk-brined.', nonVeg),
      p('Loaded Fries', 'Sides', 149, 'fries', 'Cheese sauce, jalapeños, peri peri.'),
      p('Cappuccino', 'Coffee', 149, 'cappuccino', 'Fresh espresso, steamed milk.'),
      p('Cold Coffee', 'Cold Beverages', 179, 'cold-coffee', 'Thick, chilled and sweet.', featured),
      p('Chocolate Brownie', 'Desserts', 129, 'brownie', 'Warm, gooey, with chocolate sauce.'),
      p('Oreo Sundae', 'Desserts', 169, 'sundae', 'Soft serve, crushed Oreo, fudge.'),
    ],
  }, (c) => {
    c.brand.tagline = 'Burgers. Pizza. No waiting.';
    c.header.announcement = 'Hot combos every day · Order online, pick up fast';
    setSection(c, 'hero', (s) => { s.data.heading = 'Big flavour. Zero waiting.'; s.data.subheading = 'Smash burgers, wood-fired pizza and thick shakes. Order online and pick it up hot.'; s.data.ctaText = 'Order now'; s.data.secondaryText = 'See combos'; s.data.secondaryTarget = 'menu'; });
    setSection(c, 'offers', (s) => { s.data.items = [{ id: 'o1', title: 'Burger + fries + coke', description: 'Any classic burger with loaded fries and a drink.', badge: '₹299', imageUrl: m('burger-combo') }, { id: 'o2', title: 'Pizza party for 4', description: 'Two medium pizzas, garlic bread and 4 drinks.', badge: '₹899', imageUrl: m('urban-spread') }, { id: 'o3', title: 'Shake & brownie', description: 'Any thick shake with a warm chocolate brownie.', badge: '₹249', imageUrl: m('sundae') }]; });
    setSection(c, 'about', (s) => { s.data.body = 'Urban Crust started in a 10-seat shop in Sector 29. We smash every burger to order, stretch our dough daily and keep the menu short so everything comes out fast.'; });
    c.contact.hours = hours('11:00', '23:59');
    c.contact.socialLinks.instagram = 'https://instagram.com/';
    c.contact.socialLinks.youtube = 'https://youtube.com/';
    return c;
  }),
  site('fresh-organic', {
    name: 'Green Basket Kitchen',
    tagline: 'Honest food, made fresh',
    aboutText: null,
    address: '21, 100 Feet Road, Indiranagar',
    city: 'Bengaluru',
    phone: '+91 00000 44004',
    email: 'hello@greenbasket.example',
    products: [
      p('Buddha Bowl', 'Bowls', 349, 'buddha-bowl', 'Chickpeas, roasted veg, avocado, tahini.', featured),
      p('Salmon Poke Bowl', 'Bowls', 495, 'poke-bowl', 'Sushi rice, salmon, edamame, sesame.', { ...nonVeg, ...featured }),
      p('Grilled Chicken Plate', 'Bowls', 425, 'grilled-chicken', 'Herb chicken, sweet corn, greens.', nonVeg),
      p('Classic Caesar', 'Salads', 325, 'caesar', 'Romaine, parmesan, sourdough croutons.'),
      p('Greek Salad', 'Salads', 299, 'greek-salad', 'Feta, olives, cucumber, oregano.', featured),
      p('Mason Jar Salad', 'Salads', 279, 'jar-salad', 'Layered greens, quinoa, seeds.'),
      p('Green Detox', 'Cold-pressed Juices', 199, 'green-juice', 'Spinach, apple, cucumber, mint.', featured),
      p('Orange Sunrise', 'Cold-pressed Juices', 179, 'orange-juice', 'Fresh oranges, nothing else.'),
      p('Watermelon Cooler', 'Cold-pressed Juices', 169, 'watermelon-cooler', 'Watermelon, lime, basil seeds.'),
      p('Berry Smoothie', 'Smoothies', 229, 'smoothies', 'Mixed berries, banana, oat milk.'),
      p('Berry Parfait', 'Smoothies', 219, 'berry-parfait', 'Yoghurt, berries, house granola.'),
    ],
  }, (c) => {
    c.brand.tagline = 'Honest food, made fresh';
    setSection(c, 'hero', (s) => { s.data.heading = 'Eat fresh. Feel good.'; s.data.subheading = 'Bowls, salads and cold-pressed juices made from scratch with seasonal, local produce.'; });
    setSection(c, 'about', (s) => { s.data.body = 'We buy from farms within 200 km, press juice every morning and never use refined sugar. Green Basket is food you can feel good about, without giving up on flavour.'; });
    setSection(c, 'offers', (s) => { s.data.items = [{ id: 'o1', title: 'Bowl + juice', description: 'Any bowl with a cold-pressed juice.', badge: '₹449', imageUrl: m('fresh-bowls') }, { id: 'o2', title: 'Detox trio', description: 'Three cold-pressed juices of your choice.', badge: '₹499', imageUrl: m('green-juice') }]; });
    setSection(c, 'gallery', (s) => { s.data.images = [{ url: m('fresh-salad-bar'), caption: '' }, { url: m('fresh-interior'), caption: '' }, { url: m('fresh-bowls'), caption: '' }]; });
    c.contact.hours = hours('07:30', '21:30');
    c.contact.socialLinks.instagram = 'https://instagram.com/';
    return c;
  }),
  site('indian-heritage', {
    name: 'Saffron Courtyard',
    tagline: 'Recipes from the royal kitchens',
    aboutText: null,
    address: 'Haveli No. 9, MI Road',
    city: 'Jaipur',
    phone: '+91 00000 55005',
    email: 'namaste@saffroncourtyard.example',
    products: [
      p('Punjabi Samosa', 'Chaat & Starters', 120, 'samosa', 'Spiced potato, flaky crust, mint chutney.'),
      p('Papdi Chaat', 'Chaat & Starters', 160, 'papdi-chaat', 'Crisp papdi, yoghurt, tamarind, sev.', featured),
      p('Paneer Tikka', 'Tandoor', 320, 'paneer-tikka', 'Cottage cheese, smoky tandoor marinade.', featured),
      p('Murgh Makhani', 'Curries', 420, 'butter-chicken', 'Our famous butter chicken, slow-simmered.', { ...nonVeg, ...featured }),
      p('Paneer Makhani', 'Curries', 360, 'paneer-makhani', 'Paneer in a rich tomato and butter gravy.'),
      p('Laal Maas', 'Curries', 495, 'rogan-josh', 'Rajasthani mutton curry with mathania chillies.', nonVeg),
      p('Kadai Paneer', 'Curries', 340, 'kadai-paneer', 'Paneer, peppers, freshly ground kadai masala.'),
      p('Hyderabadi Dum Biryani', 'Biryani & Rice', 450, 'biryani', 'Basmati and chicken, sealed and slow-cooked.', { ...nonVeg, ...featured }),
      p('Subz Pulao', 'Biryani & Rice', 280, 'veg-pulao', 'Fragrant basmati with garden vegetables.'),
      p('Idli Sambar', 'Breakfast', 140, 'idli-sambar', 'Steamed idli, sambar and two chutneys.'),
      p('Butter Naan', 'Breads', 70, null, 'Soft, tandoor-baked, brushed with butter.'),
      p('Gulab Jamun', 'Desserts', 120, null, 'Warm, syrup-soaked, with a hint of cardamom.'),
    ],
  }, (c) => {
    c.brand.tagline = 'Recipes from the royal kitchens';
    setSection(c, 'hero', (s) => { s.data.heading = 'Flavours of the royal kitchens'; s.data.subheading = 'Slow-cooked curries, tandoor specialities and biryani sealed in clay, served in a 200-year-old haveli.'; s.data.secondaryText = 'Our story'; s.data.secondaryTarget = 'about'; });
    setSection(c, 'about', (s) => { s.data.body = 'Our recipes come from three generations of khansamas who cooked for the courts of Rajputana. We still grind our masalas by hand every morning and cook our dals overnight over a slow flame.'; });
    setSection(c, 'offers', (s) => { s.data.items = [{ id: 'o1', title: 'Maharaja Thali', description: 'Three curries, dal, rice, breads and dessert.', badge: '₹699', imageUrl: m('heritage-spread') }, { id: 'o2', title: 'Family feast', description: 'Biryani, two curries and naan for four.', badge: '₹1,499', imageUrl: m('biryani') }]; });
    setSection(c, 'gallery', (s) => { s.data.images = [{ url: m('heritage-dining'), caption: '' }, { url: m('heritage-spread'), caption: '' }, { url: m('biryani'), caption: '' }, { url: m('paneer-tikka'), caption: '' }]; });
    c.contact.hours = hours('12:00', '23:00');
    c.contact.socialLinks.instagram = 'https://instagram.com/';
    c.contact.socialLinks.facebook = 'https://facebook.com/';
    return c;
  }),
  site('modern-minimal', {
    name: 'Atelier Bakehouse',
    tagline: 'Bread, pastry, coffee',
    aboutText: null,
    address: '3 Koregaon Park Lane 6',
    city: 'Pune',
    phone: '+91 00000 66006',
    email: 'studio@atelierbakehouse.example',
    products: [
      p('Country Sourdough', 'Bread', 320, 'sourdough', '48-hour ferment, stone-baked.', featured),
      p('Milk Brioche', 'Bread', 280, 'brioche', 'Butter-rich, feather-light.'),
      p('Butter Croissant', 'Pastry', 160, 'croissant', '81 layers of French butter.', featured),
      p('Raspberry Slice', 'Pastry', 240, 'raspberry-cake', 'Sponge, cream, fresh raspberries.', featured),
      p('Avocado Tartine', 'Brunch', 360, 'avocado-toast', 'Sourdough, avocado, soft egg.'),
      p('French Toast', 'Brunch', 340, 'french-toast', 'Brioche, berries, maple.'),
      p('Espresso', 'Coffee', 140, 'espresso', 'Single origin, pulled short.', featured),
      p('Pour-over', 'Coffee', 220, 'pour-over', 'Rotating single estate.'),
      p('Cappuccino', 'Coffee', 190, 'cappuccino', 'Double ristretto.'),
    ],
  }, (c) => {
    c.brand.tagline = 'Bread, pastry, coffee';
    setSection(c, 'hero', (s) => { s.data.heading = 'Bread, baked slowly.'; s.data.subheading = 'Naturally leavened loaves, laminated pastry and single-origin coffee. Every morning from 7.'; s.data.ctaText = 'View the menu'; });
    setSection(c, 'about', (s) => { s.data.body = 'Atelier is a small bakery with a short list and long ferments. We mill some of our own flour, bake in a stone deck oven and sell out most days by two.'; });
    setSection(c, 'gallery', (s) => { s.data.images = [{ url: m('minimal-beans'), caption: 'Single origin' }, { url: m('minimal-pourover'), caption: 'Brew bar' }, { url: m('sourdough'), caption: 'Sourdough' }, { url: m('croissant'), caption: 'Viennoiserie' }]; });
    c.contact.hours = hours('07:00', '19:00', 'tuesday');
    c.contact.socialLinks.instagram = 'https://instagram.com/';
    return c;
  }),
];

export function getDemoSite(themeId: StudioThemeId): { data: SiteData; config: SiteConfig } {
  const demo = DEMO_SITES.find((d) => d.themeId === themeId) ?? DEMO_SITES[0];
  const config = demo.build(buildDefaultSiteConfig(demo.themeId, demo.data));
  config.brand.siteName = demo.data.name;
  config.contact.address = `${demo.data.address}, ${demo.data.city}`;
  config.contact.phone = demo.data.phone || '';
  config.contact.email = demo.data.email || '';
  return { data: demo.data, config };
}
