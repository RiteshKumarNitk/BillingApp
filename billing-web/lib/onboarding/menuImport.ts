// Menu import for new cafes (/products/import): CSV parsing, column matching, row checks, the
// downloadable template and the starter cafe menu. Pure, shared by the page and the server action
// (lib/actions/menuImport.ts), and unit tested (tests/unit/menuImport.test.ts). docs/ONBOARDING.md.

export const MENU_IMPORT_MAX_ROWS = 500;
export const GST_RATES = [0, 5, 12, 18, 28] as const;
export const FOOD_TYPES = ['VEG', 'NON_VEG', 'VEGAN', 'JAIN'] as const;
export type FoodType = (typeof FOOD_TYPES)[number];

export type MenuRow = {
  name: string;
  category: string;
  price: string;
  gst: string;
  type: string;
  description: string;
  inclusive: string;
};

export type CleanMenuItem = {
  name: string;
  category: string | null;
  salePrice: number;
  gstRate: number | null;
  foodType: FoodType | null;
  description: string | null;
  gstInclusive: boolean;
};

export const MENU_COLUMNS: { key: keyof MenuRow; label: string; aliases: string[] }[] = [
  { key: 'name', label: 'Name', aliases: ['name', 'item', 'item name', 'product', 'product name', 'dish', 'menu item'] },
  { key: 'category', label: 'Category', aliases: ['category', 'section', 'group', 'menu section'] },
  { key: 'price', label: 'Price', aliases: ['price', 'sale price', 'selling price', 'rate', 'mrp', 'amount', 'price (rs)', 'price (inr)', 'price (₹)'] },
  { key: 'gst', label: 'GST %', aliases: ['gst %', 'gst', 'gst rate', 'gst%', 'tax', 'tax %', 'tax rate'] },
  { key: 'type', label: 'Veg / Non-veg', aliases: ['veg / non-veg', 'veg/non-veg', 'veg', 'type', 'food type', 'veg or non-veg'] },
  { key: 'description', label: 'Description', aliases: ['description', 'details', 'desc', 'about'] },
  { key: 'inclusive', label: 'Price includes GST', aliases: ['price includes gst', 'gst included', 'inclusive', 'incl gst', 'includes gst'] },
];

/** RFC 4180 CSV (quotes, doubled quotes, newlines in quotes); comma, semicolon or tab separated. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
  const delim = [',', ';', '\t'].map((d) => ({ d, n: firstLine.split(d).length })).sort((a, b) => b.n - a.n)[0].d;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim() !== ''));
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').replace(/[*:]/g, '').trim();

/** Which sheet column feeds which field; null when there is no Name or Price column. */
export function matchColumns(header: string[]): Partial<Record<keyof MenuRow, number>> | null {
  const map: Partial<Record<keyof MenuRow, number>> = {};
  header.forEach((h, i) => {
    const n = norm(h);
    const col = MENU_COLUMNS.find((c) => c.aliases.includes(n));
    if (col && map[col.key] === undefined) map[col.key] = i;
  });
  return map.name !== undefined && map.price !== undefined ? map : null;
}

export function tableToRows(table: string[][]): { rows: MenuRow[]; error: string | null } {
  if (table.length < 2) return { rows: [], error: 'The file has no menu rows under the header.' };
  const map = matchColumns(table[0]);
  if (!map) return { rows: [], error: 'Could not find the "Name" and "Price" columns. Use the template, or name your columns Name and Price.' };
  const get = (r: string[], k: keyof MenuRow) => (map[k] === undefined ? '' : String(r[map[k]!] ?? '').trim());
  const rows = table.slice(1).map((r) => ({ name: get(r, 'name'), category: get(r, 'category'), price: get(r, 'price'), gst: get(r, 'gst'), type: get(r, 'type'), description: get(r, 'description'), inclusive: get(r, 'inclusive') }));
  if (rows.length > MENU_IMPORT_MAX_ROWS) return { rows: rows.slice(0, MENU_IMPORT_MAX_ROWS), error: `Only the first ${MENU_IMPORT_MAX_ROWS} rows are imported at a time.` };
  return { rows, error: null };
}

function parseFoodType(raw: string): FoodType | null | 'bad' {
  const t = raw.toLowerCase().replace(/[\s_-]+/g, '');
  if (!t) return null;
  if (['veg', 'v', 'vegetarian', 'green'].includes(t)) return 'VEG';
  if (['nonveg', 'nv', 'nonvegetarian', 'red', 'egg'].includes(t)) return 'NON_VEG';
  if (t === 'vegan') return 'VEGAN';
  if (t === 'jain') return 'JAIN';
  return 'bad';
}

/** Checks one row. Same rules on the page (to show problems) and on the server (to enforce). */
export function validateMenuRow(r: MenuRow): { item: CleanMenuItem | null; errors: string[] } {
  const errors: string[] = [];
  const name = r.name.replace(/\s+/g, ' ').trim();
  if (!name) errors.push('Name is missing');
  else if (name.length > 120) errors.push('Name is longer than 120 characters');

  const priceText = r.price.replace(/[₹,\s]|rs\.?|inr/gi, '');
  const price = Number(priceText);
  if (!priceText) errors.push('Price is missing');
  else if (!Number.isFinite(price) || price < 0) errors.push('Price is not a number');
  else if (price > 1_000_000) errors.push('Price looks too high');

  const gstText = r.gst.replace(/%|\s/g, '');
  let gstRate: number | null = null;
  if (gstText) {
    const g = Number(gstText);
    if (!(GST_RATES as readonly number[]).includes(g)) errors.push('GST must be 0, 5, 12, 18 or 28');
    else gstRate = g;
  }

  const food = parseFoodType(r.type);
  if (food === 'bad') errors.push('Veg / Non-veg should be Veg, Non-veg, Vegan or Jain');

  const category = r.category.replace(/\s+/g, ' ').trim().slice(0, 60) || null;
  const description = r.description.trim().slice(0, 500) || null;
  const inc = r.inclusive.trim().toLowerCase();
  const gstInclusive = ['yes', 'y', 'true', '1', 'included', 'inclusive'].includes(inc);

  if (errors.length) return { item: null, errors };
  return { item: { name, category, salePrice: Math.round(price * 100) / 100, gstRate, foodType: food as FoodType | null, description, gstInclusive }, errors };
}

const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function menuTemplateCsv(): string {
  const head = MENU_COLUMNS.map((c) => c.label);
  const sample = STARTER_CAFE_MENU.slice(0, 4).map((r) => [r.name, r.category, r.price, r.gst, r.type, r.description, r.inclusive]);
  return [head, ...sample].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

const item = (name: string, category: string, price: number, type: 'Veg' | 'Non-veg', description: string): MenuRow =>
  ({ name, category, price: String(price), gst: '5', type, description, inclusive: 'No' });

/** A typical Indian cafe menu to start from; owners edit names and prices before importing. */
export const STARTER_CAFE_MENU: MenuRow[] = [
  item('Espresso', 'Hot Coffee', 120, 'Veg', 'A short, strong shot of coffee'),
  item('Cappuccino', 'Hot Coffee', 160, 'Veg', 'Espresso with steamed milk and foam'),
  item('Cafe Latte', 'Hot Coffee', 170, 'Veg', 'Espresso with plenty of steamed milk'),
  item('Americano', 'Hot Coffee', 140, 'Veg', 'Espresso topped up with hot water'),
  item('Hot Chocolate', 'Hot Coffee', 180, 'Veg', 'Rich cocoa with steamed milk'),
  item('Classic Cold Coffee', 'Cold Coffee', 180, 'Veg', 'Blended coffee, milk and ice'),
  item('Iced Americano', 'Cold Coffee', 150, 'Veg', 'Espresso over ice and water'),
  item('Hazelnut Frappe', 'Cold Coffee', 220, 'Veg', 'Blended iced coffee with hazelnut'),
  item('Masala Chai', 'Tea', 60, 'Veg', 'Tea brewed with milk and spices'),
  item('Lemon Iced Tea', 'Tea', 120, 'Veg', 'Chilled tea with lemon'),
  item('Green Tea', 'Tea', 90, 'Veg', 'Light and refreshing'),
  item('French Fries', 'Snacks', 130, 'Veg', 'Crisp salted fries'),
  item('Peri Peri Fries', 'Snacks', 150, 'Veg', 'Fries tossed in peri peri spice'),
  item('Garlic Bread', 'Snacks', 140, 'Veg', 'Toasted bread with garlic butter'),
  item('Veg Grilled Sandwich', 'Sandwiches', 160, 'Veg', 'Grilled vegetables and cheese'),
  item('Paneer Tikka Sandwich', 'Sandwiches', 190, 'Veg', 'Spiced paneer, onion and mint mayo'),
  item('Chicken Club Sandwich', 'Sandwiches', 230, 'Non-veg', 'Chicken, egg, lettuce and tomato'),
  item('Chocolate Brownie', 'Desserts', 130, 'Veg', 'Warm fudgy brownie'),
  item('Blueberry Cheesecake', 'Desserts', 220, 'Veg', 'Baked cheesecake with blueberry'),
  item('Choco Chip Cookie', 'Desserts', 70, 'Veg', 'Freshly baked'),
];

const TYPE_LABEL: Record<FoodType, string> = { VEG: 'Veg', NON_VEG: 'Non-veg', VEGAN: 'Vegan', JAIN: 'Jain' };

/** Tidies a row from a file for the editable preview ("veg" → "Veg", "5%" → "5"); unknown values stay as typed. */
export function tidyMenuRow(r: MenuRow): MenuRow {
  const food = parseFoodType(r.type);
  const gst = r.gst.replace(/%|\s/g, '');
  return { ...r, type: food && food !== 'bad' ? TYPE_LABEL[food] : r.type, gst: gst && (GST_RATES as readonly number[]).includes(Number(gst)) ? String(Number(gst)) : r.gst };
}
