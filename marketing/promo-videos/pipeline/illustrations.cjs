// Flat illustrations for the demo menu, the demo cafes' cover images, and the video scenes.
// Everything is drawn here as SVG (no stock photos, so there is nothing to license) and written as
// PNG with sharp. Run from the repo root:  node marketing/promo-videos/pipeline/illustrations.cjs
// Output: marketing/promo-videos/assets/illustrations/{products,covers,logos}/*.png
const fs = require("fs");
const path = require("path");
const sharp = require(path.join(__dirname, "../../../billing-web/node_modules/sharp"));

const OUT = path.join(__dirname, "../assets/illustrations");

// ---------- shared pieces ----------
const defs = (id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops
    .map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`)
    .join("")}</linearGradient>`;
const radial = (id, stops, cx = 0.5, cy = 0.45, r = 0.7) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops
    .map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`)
    .join("")}</radialGradient>`;

function background(bgA, bgB) {
  return `<defs>${radial("bg", [[0, bgA], [1, bgB]])}${radial("shadow", [[0, "#000", 0.28], [1, "#000", 0]], 0.5, 0.5, 0.5)}</defs>
  <rect width="800" height="800" fill="url(#bg)"/>
  <circle cx="660" cy="140" r="90" fill="#fff" opacity="0.08"/><circle cx="120" cy="690" r="130" fill="#fff" opacity="0.06"/>`;
}
const groundShadow = (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#shadow)"/>`;
const plate = (cx = 400, cy = 560, rx = 300, ry = 92) =>
  `${groundShadow(cx, cy + 22, rx + 30, ry + 26)}
  <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#F4F1EC"/>
  <ellipse cx="${cx}" cy="${cy - 6}" rx="${rx - 40}" ry="${ry - 24}" fill="#FFFFFF"/>
  <ellipse cx="${cx}" cy="${cy - 6}" rx="${rx - 40}" ry="${ry - 24}" fill="none" stroke="#E7E1D8" stroke-width="3"/>`;
const steam = (x, y, s = 1) =>
  [0, 1, 2]
    .map(
      (i) =>
        `<path d="M${x + (i - 1) * 46 * s} ${y} c ${-22 * s} ${-34 * s}, ${22 * s} ${-58 * s}, 0 ${-96 * s} c ${-20 * s} ${-34 * s}, ${18 * s} ${-56 * s}, 0 ${-88 * s}" fill="none" stroke="#FFFFFF" stroke-opacity="${0.55 - i * 0.08}" stroke-width="${14 * s}" stroke-linecap="round"/>`
    )
    .join("");

// ---------- drinks ----------
function hotCup({ liquid, liquidEdge, art = "heart", cup = "#FFFFFF", cupShade = "#E9E4DD", small = false }) {
  const s = small ? 0.78 : 1;
  const cx = 400, top = 360 + (1 - s) * 120;
  const w = 300 * s, h = 200 * s;
  const artSvg =
    art === "heart"
      ? `<path d="M${cx} ${top + 42 * s} c ${-46 * s} ${-40 * s}, ${-96 * s} ${-6 * s}, ${-64 * s} ${30 * s} c ${18 * s} ${20 * s}, ${46 * s} ${22 * s}, ${64 * s} ${44 * s} c ${18 * s} ${-22 * s}, ${46 * s} ${-24 * s}, ${64 * s} ${-44 * s} c ${32 * s} ${-36 * s}, ${-18 * s} ${-70 * s}, ${-64 * s} ${-30 * s}z" fill="#F7E7D6"/>`
      : art === "rosetta"
      ? [0, 1, 2, 3, 4].map((i) => `<ellipse cx="${cx}" cy="${top + (10 + i * 15) * s}" rx="${(72 - i * 12) * s}" ry="${9 * s}" fill="#F7E7D6" opacity="${0.95 - i * 0.08}"/>`).join("") + `<rect x="${cx - 3}" y="${top - 6 * s}" width="6" height="${92 * s}" fill="#F7E7D6" rx="3"/>`
      : art === "crema"
      ? `<ellipse cx="${cx - 30 * s}" cy="${top + 22 * s}" rx="${40 * s}" ry="${10 * s}" fill="#B8814E" opacity="0.6"/>`
      : "";
  return `${groundShadow(cx, top + h + 70 * s, 260 * s, 46 * s)}
  <ellipse cx="${cx}" cy="${top + h + 40 * s}" rx="${230 * s}" ry="${44 * s}" fill="#EFEAE3"/>
  <ellipse cx="${cx}" cy="${top + h + 34 * s}" rx="${150 * s}" ry="${24 * s}" fill="#E2DBD1"/>
  <path d="M${cx + w / 2 - 10 * s} ${top + 40 * s} c ${90 * s} ${-6 * s}, ${100 * s} ${110 * s}, ${8 * s} ${128 * s}" fill="none" stroke="${cupShade}" stroke-width="${30 * s}" stroke-linecap="round"/>
  <path d="M${cx - w / 2} ${top + 14 * s} L${cx + w / 2} ${top + 14 * s} C ${cx + w / 2 - 10 * s} ${top + h}, ${cx + 70 * s} ${top + h + 30 * s}, ${cx} ${top + h + 30 * s} C ${cx - 70 * s} ${top + h + 30 * s}, ${cx - w / 2 + 10 * s} ${top + h}, ${cx - w / 2} ${top + 14 * s}z" fill="${cup}"/>
  <path d="M${cx + 60 * s} ${top + 20 * s} C ${cx + w / 2 - 14 * s} ${top + h - 10 * s}, ${cx + 60 * s} ${top + h + 26 * s}, ${cx} ${top + h + 30 * s} C ${cx + 70 * s} ${top + h + 30 * s}, ${cx + w / 2 - 10 * s} ${top + h}, ${cx + w / 2} ${top + 14 * s}z" fill="${cupShade}" opacity="0.8"/>
  <ellipse cx="${cx}" cy="${top + 14 * s}" rx="${w / 2}" ry="${34 * s}" fill="${cupShade}"/>
  <ellipse cx="${cx}" cy="${top + 18 * s}" rx="${w / 2 - 16 * s}" ry="${26 * s}" fill="${liquidEdge}"/>
  <ellipse cx="${cx}" cy="${top + 20 * s}" rx="${w / 2 - 26 * s}" ry="${21 * s}" fill="${liquid}"/>
  ${artSvg}
  ${steam(cx, top - 30 * s, s)}`;
}

function kulhad() {
  const cx = 400;
  return `${groundShadow(cx, 640, 230, 44)}
  <ellipse cx="${cx}" cy="612" rx="200" ry="40" fill="#EFEAE3"/>
  <path d="M250 330 L550 330 L515 600 Q400 630 285 600 Z" fill="#B65A32"/>
  <path d="M420 330 L550 330 L515 600 Q470 614 430 618 Z" fill="#9C4826"/>
  <path d="M262 400 L538 400" stroke="#D27A4E" stroke-width="10" opacity="0.6"/>
  <path d="M270 450 L530 450" stroke="#8E3F1F" stroke-width="6" opacity="0.4"/>
  <ellipse cx="${cx}" cy="330" rx="150" ry="30" fill="#C76B40"/>
  <ellipse cx="${cx}" cy="334" rx="132" ry="22" fill="#C98B4E"/>
  <ellipse cx="${cx - 30}" cy="330" rx="50" ry="7" fill="#E0B07A" opacity="0.7"/>
  ${steam(cx, 300)}`;
}

function tallGlass({ liquidTop, liquidBottom, topping = "cream", garnish = null, ice = true }) {
  const cx = 400;
  const g = `${defs("liq", [[0, liquidTop], [1, liquidBottom]])}${defs("glass", [[0, "#FFFFFF", 0.55], [0.5, "#FFFFFF", 0.12], [1, "#FFFFFF", 0.4]], 0, 0, 1, 0)}`;
  const cubes = ice
    ? `<rect x="330" y="330" width="70" height="64" rx="12" fill="#FFFFFF" opacity="0.35" transform="rotate(-12 365 362)"/><rect x="408" y="380" width="66" height="60" rx="12" fill="#FFFFFF" opacity="0.3" transform="rotate(14 441 410)"/>`
    : "";
  const top =
    topping === "cream"
      ? `<path d="M282 300 C 282 236, 330 214, 360 230 C 372 196, 430 190, 446 226 C 486 206, 522 246, 518 300 Z" fill="#FFF8EE"/><path d="M300 300 C 310 262, 350 256, 372 270" stroke="#EADBC8" stroke-width="8" fill="none"/>`
      : topping === "cookie"
      ? `<path d="M282 300 C 282 236, 330 214, 360 230 C 372 196, 430 190, 446 226 C 486 206, 522 246, 518 300 Z" fill="#FFF8EE"/><circle cx="410" cy="216" r="48" fill="#2E2421"/><circle cx="410" cy="216" r="34" fill="#F5EFE6" opacity="0.9"/><circle cx="350" cy="262" r="9" fill="#2E2421"/><circle cx="470" cy="270" r="8" fill="#2E2421"/><circle cx="430" cy="282" r="6" fill="#2E2421"/>`
      : "";
  const gar =
    garnish === "lemon"
      ? `<circle cx="520" cy="292" r="58" fill="#F7D84A"/><circle cx="520" cy="292" r="46" fill="#FBE98A"/>${[0, 1, 2, 3, 4, 5].map((i) => `<line x1="520" y1="292" x2="${520 + 44 * Math.cos((i * Math.PI) / 3)}" y2="${292 + 44 * Math.sin((i * Math.PI) / 3)}" stroke="#F7D84A" stroke-width="5"/>`).join("")}`
      : garnish === "mint"
      ? `<path d="M380 286 C 350 250, 360 220, 396 214 C 404 248, 398 270, 380 286Z" fill="#3FA34D"/><path d="M404 290 C 430 256, 462 254, 478 270 C 456 296, 430 300, 404 290Z" fill="#57C064"/>`
      : "";
  return `<defs>${g}</defs>${groundShadow(cx, 690, 170, 34)}
  <path d="M470 120 L430 330" stroke="#FF6B4A" stroke-width="22" stroke-linecap="round"/>
  <path d="M470 120 L430 330" stroke="#FFFFFF" stroke-width="22" stroke-dasharray="18 26" stroke-linecap="round" opacity="0.6"/>
  <path d="M290 296 L510 296 L486 668 Q400 690 314 668 Z" fill="url(#liq)"/>
  ${cubes}
  ${top}
  <path d="M276 280 L524 280 L494 676 Q400 700 306 676 Z" fill="url(#glass)" stroke="#FFFFFF" stroke-opacity="0.7" stroke-width="5"/>
  <path d="M300 320 L318 640" stroke="#FFFFFF" stroke-width="12" stroke-linecap="round" opacity="0.5"/>
  ${gar}`;
}

// ---------- food ----------
function sandwich() {
  const half = (dx, flip) => {
    const sx = flip ? -1 : 1;
    return `<g transform="translate(${400 + dx} 470) scale(${sx} 1)">
      <path d="M-170 70 L60 -150 L80 70 Z" fill="#C98B4E"/>
      <path d="M-150 60 L56 -128 L70 60 Z" fill="#F4D7A1"/>
      <path d="M-160 40 L60 -120 L76 40 Z" fill="#6DBE45" opacity="0.95"/>
      <path d="M-150 20 L58 -100 L74 20 Z" fill="#E74C3C"/>
      <path d="M-140 4 L56 -86 L72 4 Z" fill="#F7C948"/>
      <path d="M-130 -10 L54 -150 L68 -10 Z" fill="#F4D7A1"/>
      <path d="M-130 -10 L54 -150 L60 -150 L74 -10 Z" fill="#C98B4E"/>
    </g>`;
  };
  return `${plate()}${half(-40, false)}${half(60, true)}`;
}

function croissant(chocolate = false) {
  const segs = [
    [400, 470, 70, 96, 0],
    [300, 492, 56, 78, -28],
    [500, 492, 56, 78, 28],
    [222, 528, 42, 58, -50],
    [578, 528, 42, 58, 50],
  ];
  const body = segs
    .map(
      ([x, y, rx, ry, r]) =>
        `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${r} ${x} ${y})" fill="url(#crs)"/><path d="M${x - rx * 0.5} ${y - ry * 0.6} Q ${x} ${y - ry * 0.95} ${x + rx * 0.5} ${y - ry * 0.6}" transform="rotate(${r} ${x} ${y})" stroke="#FCE2B0" stroke-width="7" fill="none" opacity="0.7"/>`
    )
    .join("");
  const choc = chocolate
    ? `<path d="M230 470 C 300 420, 360 520, 420 440 S 540 500, 590 450" stroke="#4A2C1A" stroke-width="14" fill="none" stroke-linecap="round"/><path d="M260 520 C 330 470, 400 560, 470 480 S 560 540, 600 500" stroke="#5B3720" stroke-width="10" fill="none" stroke-linecap="round"/>`
    : `<circle cx="360" cy="430" r="5" fill="#FFF3D6"/><circle cx="440" cy="420" r="4" fill="#FFF3D6"/><circle cx="520" cy="470" r="4" fill="#FFF3D6"/>`;
  return `<defs>${defs("crs", [[0, "#F2B562"], [1, "#B8692B"]])}</defs>${plate()}${body}${choc}`;
}

function brownie() {
  const block = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-110 -40 L40 -70 L120 -20 L-30 14 Z" fill="#5A3523"/>
    <path d="M-110 -40 L-30 14 L-30 74 L-110 20 Z" fill="#3B2116"/>
    <path d="M-30 14 L120 -20 L120 40 L-30 74 Z" fill="#4A2A1C"/>
    <path d="M-84 -38 L30 -60 L94 -22" stroke="#7A4B33" stroke-width="7" fill="none" opacity="0.8"/>
    <circle cx="-20" cy="-30" r="9" fill="#C89B6D"/><circle cx="40" cy="-40" r="7" fill="#C89B6D"/><circle cx="10" cy="-14" r="6" fill="#C89B6D"/>
  </g>`;
  return `${plate()}${block(330, 520, 1.2)}${block(470, 470, 1.05)}
  ${[...Array(18)].map((_, i) => `<circle cx="${300 + ((i * 53) % 260)}" cy="${430 + ((i * 37) % 70)}" r="3" fill="#FFFFFF" opacity="0.8"/>`).join("")}`;
}

function cheesecake() {
  return `${plate()}
  <path d="M220 520 L560 430 L580 520 L240 600 Z" fill="#FFF3DC"/>
  <path d="M240 600 L580 520 L580 556 L244 640 Z" fill="#C98B4E"/>
  <path d="M220 520 L240 600 L244 640 L222 560 Z" fill="#E9D4B0"/>
  <path d="M220 520 L560 430 L580 470 L234 556 Z" fill="#FFF8EC"/>
  <path d="M220 520 C 300 470, 420 450, 560 430 L566 452 C 430 474, 300 500, 226 540 Z" fill="#5B3FA0"/>
  ${[[300, 486], [360, 470], [420, 456], [480, 446], [530, 438], [390, 488], [460, 470]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="20" fill="#4B3192"/><circle cx="${x - 6}" cy="${y - 6}" r="6" fill="#8E77D6"/>`).join("")}
  <path d="M520 420 C 540 380, 580 380, 590 400 C 570 420, 550 426, 520 420Z" fill="#57C064"/>`;
}

function fries() {
  const sticks = [...Array(11)]
    .map((_, i) => {
      const x = 286 + i * 22;
      const h = 170 + ((i * 47) % 70);
      const r = (i - 5) * 3;
      return `<rect x="${x}" y="${430 - h}" width="26" height="${h + 40}" rx="6" fill="${i % 2 ? "#F7C948" : "#F2B630"}" transform="rotate(${r} ${x + 13} 470)"/>`;
    })
    .join("");
  return `${groundShadow(400, 680, 200, 36)}${sticks}
  <path d="M260 410 L540 410 L500 680 L300 680 Z" fill="#E8553A"/>
  <path d="M260 410 L540 410 L532 466 L268 466 Z" fill="#FF6B4A"/>
  <path d="M282 540 L518 540 L512 586 L288 586 Z" fill="#FFFFFF" opacity="0.9"/>
  <path d="M290 600 L510 600" stroke="#FFFFFF" stroke-width="6" opacity="0.5"/>
  ${[[330, 300], [470, 280], [400, 260]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#C0392B"/>`).join("")}`;
}

function wrap() {
  const roll = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})">
    <rect x="-150" y="-70" width="250" height="140" rx="70" fill="#E9C48E"/>
    <path d="M-120 -60 L80 -60" stroke="#C99A5E" stroke-width="6" opacity="0.6"/>
    <ellipse cx="100" cy="0" rx="40" ry="70" fill="#F4DDB5"/>
    <ellipse cx="100" cy="0" rx="30" ry="56" fill="#F7C948"/>
    <circle cx="96" cy="-24" r="14" fill="#E74C3C"/><circle cx="108" cy="14" r="12" fill="#6DBE45"/><rect x="86" y="-4" width="22" height="16" rx="4" fill="#FFF3DC"/>
    <circle cx="94" cy="34" r="9" fill="#E8553A"/>
  </g>`;
  return `${plate()}${roll(340, 500, -8)}${roll(470, 470, 18)}`;
}

function pizza() {
  const cx = 400, cy = 500;
  return `${groundShadow(cx, 610, 280, 70)}
  <ellipse cx="${cx}" cy="${cy}" rx="270" ry="150" fill="#C98B4E"/>
  <ellipse cx="${cx}" cy="${cy - 6}" rx="240" ry="128" fill="#E74C3C"/>
  <ellipse cx="${cx}" cy="${cy - 8}" rx="220" ry="112" fill="#F7E1A0"/>
  ${[[330, 460], [460, 450], [400, 530], [300, 520], [510, 520], [400, 430]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="34" ry="20" fill="#FFF8E6"/><ellipse cx="${x + 8}" cy="${y - 4}" rx="12" ry="7" fill="#E74C3C"/>`).join("")}
  ${[[360, 495], [450, 488], [340, 440], [480, 545]].map(([x, y], i) => `<path d="M${x} ${y} c 10 -22, 30 -22, 36 -4 c -12 12, -26 14, -36 4z" fill="#3FA34D" transform="rotate(${i * 40} ${x} ${y})"/>`).join("")}
  ${[0, 1, 2].map((i) => `<line x1="${cx}" y1="${cy - 8}" x2="${cx + 230 * Math.cos(i * 2.1 + 0.3)}" y2="${cy - 8 + 120 * Math.sin(i * 2.1 + 0.3)}" stroke="#D9B45A" stroke-width="3" opacity="0.6"/>`).join("")}`;
}

function muffin() {
  return `${plate()}
  <path d="M300 440 L500 440 L476 600 L324 600 Z" fill="#FF8A5C"/>
  ${[0, 1, 2, 3, 4, 5].map((i) => `<line x1="${316 + i * 34}" y1="444" x2="${330 + i * 28}" y2="598" stroke="#E8553A" stroke-width="5"/>`).join("")}
  <path d="M270 450 C 250 360, 330 300, 400 304 C 470 300, 552 360, 530 450 Z" fill="#8B5A2B"/>
  <path d="M300 420 C 300 370, 350 336, 400 336" stroke="#A97142" stroke-width="12" fill="none" opacity="0.7"/>
  ${[[350, 380], [420, 360], [470, 410], [380, 420], [320, 430], [450, 440]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10" fill="#3B2116"/>`).join("")}`;
}

// ---------- catalogue ----------
const BG = {
  coffee: ["#FFE7D6", "#F7B999"],
  tea: ["#FFF0D9", "#F3C27E"],
  cold: ["#E3F1FF", "#9CC7F2"],
  food: ["#FFF6DB", "#F6CF73"],
  dessert: ["#F6E8FF", "#C9A6EE"],
};
const PRODUCTS = [
  ["cappuccino", "coffee", () => hotCup({ liquid: "#B9783F", liquidEdge: "#8E562A", art: "heart" })],
  ["cafe-latte", "coffee", () => hotCup({ liquid: "#D19A63", liquidEdge: "#A8703F", art: "rosetta", cup: "#2F3446", cupShade: "#252937" })],
  ["espresso", "coffee", () => hotCup({ liquid: "#4A2C1A", liquidEdge: "#2E1A0E", art: "crema", small: true })],
  ["masala-chai", "tea", kulhad],
  ["cold-coffee", "cold", () => tallGlass({ liquidTop: "#C08453", liquidBottom: "#7A4A27", topping: "cream" })],
  ["oreo-shake", "cold", () => tallGlass({ liquidTop: "#8A7B73", liquidBottom: "#4E423C", topping: "cookie", ice: false })],
  ["mango-smoothie", "cold", () => tallGlass({ liquidTop: "#FFC857", liquidBottom: "#FF9A2E", topping: "none", garnish: "mint", ice: false })],
  ["lemon-iced-tea", "cold", () => tallGlass({ liquidTop: "#F2B544", liquidBottom: "#C9771B", topping: "none", garnish: "lemon" })],
  ["veg-club-sandwich", "food", sandwich],
  ["paneer-tikka-wrap", "food", wrap],
  ["peri-peri-fries", "food", fries],
  ["margherita-pizza", "food", pizza],
  ["butter-croissant", "food", () => croissant(false)],
  ["chocolate-croissant", "dessert", () => croissant(true)],
  ["walnut-brownie", "dessert", brownie],
  ["blueberry-cheesecake", "dessert", cheesecake],
  ["choco-chip-muffin", "dessert", muffin],
];

function productSvg(name) {
  const p = PRODUCTS.find(([n]) => n === name);
  const [, cat, draw] = p;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">${background(...BG[cat])}${draw()}</svg>`;
}
// The same art on a transparent background, for the video scenes.
function productSvgTransparent(name) {
  const p = PRODUCTS.find(([n]) => n === name);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800"><defs>${radial("shadow", [[0, "#000", 0.28], [1, "#000", 0]], 0.5, 0.5, 0.5)}</defs>${p[2]()}</svg>`;
}

// Cover: a table-top flat lay of a few items, in the cafe's colour.
function coverSvg(items, tint) {
  const tiles = items
    .map((n, i) => {
      const x = -60 + i * 290;
      const y = i % 2 ? 150 : 80;
      return `<g transform="translate(${x} ${y}) scale(0.5)">${PRODUCTS.find(([p]) => p === n)[2]()}</g>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600" viewBox="0 0 1200 600">
  <defs>${defs("wood", [[0, tint[0]], [1, tint[1]]], 0, 0, 1, 1)}${radial("shadow", [[0, "#000", 0.28], [1, "#000", 0]], 0.5, 0.5, 0.5)}</defs>
  <rect width="1200" height="600" fill="url(#wood)"/>
  ${[...Array(9)].map((_, i) => `<path d="M0 ${40 + i * 70} C 300 ${20 + i * 70}, 900 ${70 + i * 70}, 1200 ${40 + i * 70}" stroke="#000" stroke-opacity="0.05" stroke-width="3" fill="none"/>`).join("")}
  ${tiles}</svg>`;
}

function logoSvg(letter, color) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="128" fill="${color}"/>
  <circle cx="256" cy="256" r="176" fill="#FFFFFF" opacity="0.14"/>
  <text x="256" y="318" text-anchor="middle" font-family="Georgia, serif" font-size="200" font-weight="700" fill="#FFFFFF">${letter}</text></svg>`;
}

// Demo cafes shown in the customer app. Fictional names; the colours tint their cover and logo.
const CAFES = [
  { slug: "saffron-sips", letter: "S", color: "#E8553A", tint: ["#F7C9A6", "#E79A6B"], items: ["cappuccino", "butter-croissant", "cold-coffee", "walnut-brownie"] },
  { slug: "brewtown", letter: "B", color: "#3E2C23", tint: ["#D9B99B", "#A98260"], items: ["espresso", "chocolate-croissant", "cafe-latte", "choco-chip-muffin"] },
  { slug: "chai-junction", letter: "C", color: "#B65A32", tint: ["#F6D7A7", "#E8B26A"], items: ["masala-chai", "veg-club-sandwich", "masala-chai", "peri-peri-fries"] },
  { slug: "crumb-and-co", letter: "C", color: "#7C4DCC", tint: ["#E9DAFB", "#C3A6EE"], items: ["blueberry-cheesecake", "butter-croissant", "cafe-latte", "choco-chip-muffin"] },
  { slug: "green-bowl", letter: "G", color: "#2F9E44", tint: ["#D5F0C9", "#9ED58A"], items: ["mango-smoothie", "paneer-tikka-wrap", "lemon-iced-tea", "margherita-pizza"] },
];

async function main() {
  for (const d of ["products", "products-clear", "covers", "logos"]) fs.mkdirSync(path.join(OUT, d), { recursive: true });
  for (const [name] of PRODUCTS) {
    await sharp(Buffer.from(productSvg(name))).png().toFile(path.join(OUT, "products", `${name}.png`));
    await sharp(Buffer.from(productSvgTransparent(name))).png().toFile(path.join(OUT, "products-clear", `${name}.png`));
  }
  for (const c of CAFES) {
    await sharp(Buffer.from(coverSvg(c.items, c.tint))).jpeg({ quality: 88 }).toFile(path.join(OUT, "covers", `${c.slug}.jpg`));
    await sharp(Buffer.from(logoSvg(c.letter, c.color))).png().toFile(path.join(OUT, "logos", `${c.slug}.png`));
  }
  console.log(`wrote ${PRODUCTS.length} products, ${CAFES.length} covers and logos to ${OUT}`);
}

module.exports = { PRODUCTS, CAFES, productSvg, productSvgTransparent };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
