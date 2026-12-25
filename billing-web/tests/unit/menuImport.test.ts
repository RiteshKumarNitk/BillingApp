import { test } from "node:test";
import assert from "node:assert/strict";
import {
  matchColumns, menuTemplateCsv, parseCsv, STARTER_CAFE_MENU, tableToRows, tidyMenuRow, validateMenuRow, type MenuRow,
} from "../../lib/onboarding/menuImport.ts";

const row = (o: Partial<MenuRow>): MenuRow => ({ name: "", category: "", price: "", gst: "", type: "", description: "", inclusive: "", ...o });

test("parseCsv: quotes, doubled quotes, newlines in cells, CRLF, BOM", () => {
  const csv = '\uFEFFName,Price,Description\r\n"Latte, large",180,"Says ""hi""\nto you"\r\nTea,60,\r\n\r\n';
  assert.deepEqual(parseCsv(csv), [["Name", "Price", "Description"], ["Latte, large", "180", 'Says "hi"\nto you'], ["Tea", "60", ""]]);
});

test("parseCsv: semicolon and tab separated files", () => {
  assert.deepEqual(parseCsv("Name;Price\nTea;60"), [["Name", "Price"], ["Tea", "60"]]);
  assert.deepEqual(parseCsv("Name\tPrice\nTea\t60"), [["Name", "Price"], ["Tea", "60"]]);
});

test("matchColumns finds columns by common names, in any order", () => {
  assert.deepEqual(matchColumns(["Item Name", "Section", "Rate", "GST%", "Veg/Non-Veg"]), { name: 0, category: 1, price: 2, gst: 3, type: 4 });
  assert.equal(matchColumns(["Item", "Category"]), null); // no price column
});

test("tableToRows explains a file without the needed columns", () => {
  assert.match(tableToRows([["Foo", "Bar"], ["a", "b"]]).error ?? "", /Name.*Price/);
  assert.match(tableToRows([["Name", "Price"]]).error ?? "", /no menu rows/);
});

test("validateMenuRow: cleans prices, GST and veg marks", () => {
  const ok = validateMenuRow(row({ name: "  Cold   Coffee ", category: "Cold", price: "₹1,180.50", gst: "5%", type: "non veg", inclusive: "Yes" }));
  assert.deepEqual(ok.errors, []);
  assert.deepEqual(ok.item, { name: "Cold Coffee", category: "Cold", salePrice: 1180.5, gstRate: 5, foodType: "NON_VEG", description: null, gstInclusive: true });
  assert.equal(validateMenuRow(row({ name: "Tea", price: "60" })).item?.gstRate, null);
});

test("validateMenuRow: says what is wrong", () => {
  const bad = validateMenuRow(row({ name: "", price: "abc", gst: "7", type: "maybe" }));
  assert.equal(bad.item, null);
  assert.deepEqual(bad.errors, ["Name is missing", "Price is not a number", "GST must be 0, 5, 12, 18 or 28", "Veg / Non-veg should be Veg, Non-veg, Vegan or Jain"]);
  assert.deepEqual(validateMenuRow(row({ name: "Tea", price: "-5" })).errors, ["Price is not a number"]);
  assert.deepEqual(validateMenuRow(row({ name: "Tea" })).errors, ["Price is missing"]);
});

test("the starter menu and the template are valid imports", () => {
  for (const r of STARTER_CAFE_MENU) assert.deepEqual(validateMenuRow(r).errors, [], r.name);
  const { rows, error } = tableToRows(parseCsv(menuTemplateCsv()));
  assert.equal(error, null);
  assert.equal(rows.length, 4);
  assert.ok(rows.every((r) => validateMenuRow(r).item));
  assert.equal(new Set(STARTER_CAFE_MENU.map((r) => r.name.toLowerCase())).size, STARTER_CAFE_MENU.length);
});

test("tidyMenuRow shows file values the way the preview lists them", () => {
  assert.deepEqual(tidyMenuRow(row({ type: "veg", gst: " 12 % " })), row({ type: "Veg", gst: "12" }));
  assert.deepEqual(tidyMenuRow(row({ type: "unknown", gst: "7" })), row({ type: "unknown", gst: "7" }));
});
