// Generates every app icon (Android, iOS, web, Play Store) from the vector design below.
//
// Run from billing-web, which has the `sharp` image library installed:
//   cd billing-web && node ../cafeos-app/branding/generate-icons.cjs
//
// Design: a white coffee cup with steam on the app's coral gradient (AppColors.primary #FF6B4A),
// the same mark as the splash and welcome screens (Icons.local_cafe_rounded on coral).
const fs = require("fs");
const path = require("path");
const sharp = require(require.resolve("sharp", { paths: [process.cwd(), __dirname] }));

const APP = path.resolve(__dirname, "..");
const GRADIENT = { start: "#FF8A5C", mid: "#FF6B4A", end: "#E8553A" };

// The cup, drawn on a 1024 grid. Its bounding box is x 236..748, y 207..818 (centre 492, 512).
const GLYPH = `
  <g fill="#FFFFFF">
    <path d="M328 440 H612 Q640 440 640 468 V600 C640 677 577 740 500 740 H440 C363 740 300 677 300 600 V468 Q300 440 328 440 Z"/>
    <rect x="236" y="772" width="468" height="46" rx="23"/>
  </g>
  <circle cx="652" cy="540" r="74" fill="none" stroke="#FFFFFF" stroke-width="44"/>
  <g fill="none" stroke="#FFFFFF" stroke-width="34" stroke-linecap="round" opacity="0.92">
    <path d="M390 396 c -30 -28 -30 -58 0 -86 c 30 -28 30 -58 0 -86"/>
    <path d="M470 396 c -30 -28 -30 -58 0 -86 c 30 -28 30 -58 0 -86"/>
    <path d="M550 396 c -30 -28 -30 -58 0 -86 c 30 -28 30 -58 0 -86"/>
  </g>`;

// Scale the cup about its own centre and put it at the canvas centre.
const placedGlyph = (scale) => `<g transform="translate(512 512) scale(${scale}) translate(-492 -512)">${GLYPH}</g>`;

const gradientDefs = `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${GRADIENT.start}"/>
      <stop offset="0.55" stop-color="${GRADIENT.mid}"/>
      <stop offset="1" stop-color="${GRADIENT.end}"/>
    </linearGradient>
  </defs>`;

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${gradientDefs}${body}</svg>`;

const DESIGNS = {
  // Full-bleed square: iOS (the system rounds the corners), Play Store, web.
  square: svg(`<rect width="1024" height="1024" fill="url(#bg)"/>${placedGlyph(0.9)}`),
  // Rounded square with a small margin: Android launchers before 8.0, browser tab icon.
  rounded: svg(`<rect x="40" y="40" width="944" height="944" rx="212" fill="url(#bg)"/>${placedGlyph(0.82)}`),
  // Adaptive-icon foreground (Android 8+): the cup alone, inside the 66/108 safe circle. The same
  // white-on-transparent image is the monochrome layer for Android 13 themed icons.
  foreground: svg(placedGlyph(0.66)),
  // PWA maskable icon: the cup within the central 80 % safe zone.
  maskable: svg(`<rect width="1024" height="1024" fill="url(#bg)"/>${placedGlyph(0.72)}`),
};

async function png(design, size, file, { opaque = false } = {}) {
  let img = sharp(Buffer.from(DESIGNS[design]), { density: 72 * (size / 1024) * 4 }).resize(size, size);
  if (opaque) img = img.flatten({ background: GRADIENT.mid }).removeAlpha();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await img.png({ compressionLevel: 9 }).toFile(file);
}

(async () => {
  const out = [];
  const add = async (design, size, rel, opts) => {
    await png(design, size, path.join(APP, rel), opts);
    out.push(`${rel} (${size}px)`);
  };

  // Source files kept with the app.
  fs.writeFileSync(path.join(__dirname, "icon.svg"), DESIGNS.square);
  await add("square", 1024, "branding/app-icon-1024.png", { opaque: true });
  await add("square", 512, "branding/play-store-icon-512.png", { opaque: true });

  // Android
  const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [name, f] of Object.entries(densities)) {
    await add("rounded", 48 * f, `android/app/src/main/res/mipmap-${name}/ic_launcher.png`);
    await add("foreground", 108 * f, `android/app/src/main/res/mipmap-${name}/ic_launcher_foreground.png`);
  }

  // iOS: every size listed in the asset catalogue, opaque as Apple requires.
  const iosDir = "ios/Runner/Assets.xcassets/AppIcon.appiconset";
  const contents = JSON.parse(fs.readFileSync(path.join(APP, iosDir, "Contents.json"), "utf8"));
  for (const image of contents.images) {
    if (!image.filename) continue;
    const pts = parseFloat(image.size.split("x")[0]);
    const scale = parseInt(image.scale, 10);
    await add("square", Math.round(pts * scale), `${iosDir}/${image.filename}`, { opaque: true });
  }

  // Web build
  await add("rounded", 16, "web/favicon.png");
  await add("square", 192, "web/icons/Icon-192.png");
  await add("square", 512, "web/icons/Icon-512.png");
  await add("maskable", 192, "web/icons/Icon-maskable-192.png");
  await add("maskable", 512, "web/icons/Icon-maskable-512.png");

  console.log(`wrote ${out.length} files:\n  ${out.join("\n  ")}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
