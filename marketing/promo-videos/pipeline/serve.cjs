// Tiny static file server for local captures and rendering (no dependencies).
// Usage: node serve.cjs <directory> <port> [--spa]
//   --spa  serve index.html for unknown paths (the Flutter web build)
// Sends CORS headers so the Flutter web build (CanvasKit loads images with fetch) can use the
// demo images from another port.
const http = require("http");
const fs = require("fs");
const path = require("path");

const root = path.resolve(process.argv[2] || ".");
const port = Number(process.argv[3] || 4545);
const spa = process.argv.includes("--spa");
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json",
  ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml",
  ".wasm": "application/wasm", ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf", ".wav": "audio/wav",
  ".mp3": "audio/mpeg", ".mp4": "video/mp4", ".ico": "image/x-icon", ".bin": "application/octet-stream",
};

http
  .createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let file = path.join(root, urlPath);
    if (!file.startsWith(root)) return res.writeHead(403).end();
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    if (!fs.existsSync(file)) {
      if (!spa) return res.writeHead(404, { "Access-Control-Allow-Origin": "*" }).end("not found");
      file = path.join(root, "index.html");
    }
    res.writeHead(200, {
      "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
      "Access-Control-Allow-Origin": "*",
      // Pages are never cached; images may be, so a capture can warm the cache before its shots
      // (Flutter shows an empty box until a picture has downloaded and decoded).
      "Cache-Control": /\.(png|jpe?g|webp|svg|woff2?)$/i.test(file) ? "public, max-age=3600" : "no-store",
    });
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, "127.0.0.1", () => console.log(`serving ${root} on http://localhost:${port}`));
