// Local stand-in for Cloudinary, for testing Discover uploads without touching the real account.
// Used by scripts/qa/discover.cjs and by the promo-video demo posts
// (marketing/promo-videos/pipeline/discover-demo.cjs).
//
// It implements just what Discover uses:
//   POST   /v1_1/<cloud>/<image|video>/upload                    signed upload (checks key, signature, age, formats)
//   GET    /v1_1/<cloud>/resources/<type>/upload/<public_id>    Admin API lookup (basic auth)
//   DELETE /v1_1/<cloud>/resources/<type>/upload                 Admin API delete (basic auth)
//   GET    /<cloud>/<image|video>/upload/.../<id>[.ext]          delivery of a stored upload (transforms are
//                                                                ignored; a .jpg of a video is its first frame)
//   GET    /__log                                                what it was asked to do (uploads, lookups, deletes),
//                                                                so a test can check that files really get deleted
//
// Point the server at it with fake credentials, for example
//   CLOUDINARY_URL=cloudinary://testkey:testsecret@localcloud?upload_prefix=http://127.0.0.1:55440
// Delivery URLs still say https://res.cloudinary.com/localcloud/...: a browser test rewrites them to
// this server (DevTools Fetch interception), so nothing is ever sent to the real Cloudinary.
//
// Uploads are kept in STANDIN_STORE (default: a folder in the system temp directory) and the index of
// uploads lives in memory, so restart it together with the data you seed. Needs ffprobe (and ffmpeg
// for video posters) on PATH, or set FFPROBE / FFMPEG.
//
// Usage: node scripts/qa/cloudinary-standin.cjs
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const PORT = Number(process.env.STANDIN_PORT || 55440);
const CLOUD = process.env.STANDIN_CLOUD || 'localcloud';
const KEY = process.env.STANDIN_KEY || 'testkey';
const SECRET = process.env.STANDIN_SECRET || 'testsecret';
const STORE = process.env.STANDIN_STORE || path.join(os.tmpdir(), 'cafeos-cloudinary-standin');
const FFPROBE = process.env.FFPROBE || 'ffprobe';
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
fs.mkdirSync(STORE, { recursive: true });

const resources = new Map(); // `${type}:${publicId}` -> metadata, as Cloudinary returns it
const log = [];
const TYPES = { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic' };

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', ...headers });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

// Cloudinary's signature: the sorted parameters (minus file, api_key, resource_type, cloud_name,
// signature and empty values) as k=v joined by "&", then the secret, SHA-1.
function signature(params) {
  const s = Object.keys(params)
    .filter((k) => !['file', 'api_key', 'resource_type', 'cloud_name', 'signature'].includes(k) && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto.createHash('sha1').update(s + SECRET).digest('hex');
}

function probe(file) {
  try {
    const out = execFileSync(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', file]).toString();
    const j = JSON.parse(out);
    return { width: j.streams?.[0]?.width ?? 0, height: j.streams?.[0]?.height ?? 0, duration: Number(j.format?.duration ?? 0) };
  } catch {
    return { width: 0, height: 0, duration: 0 };
  }
}

function serveFile(req, res, file) {
  const type = TYPES[path.extname(file).slice(1).toLowerCase()] || 'application/octet-stream';
  const { size } = fs.statSync(file);
  const range = req.headers.range && /bytes=(\d+)-(\d*)/.exec(req.headers.range);
  if (range) {
    const start = Number(range[1]);
    const end = range[2] ? Number(range[2]) : size - 1;
    res.writeHead(206, { 'content-type': type, 'content-range': `bytes ${start}-${end}/${size}`, 'accept-ranges': 'bytes', 'content-length': end - start + 1, 'access-control-allow-origin': '*' });
    return fs.createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { 'content-type': type, 'content-length': size, 'accept-ranges': 'bytes', 'access-control-allow-origin': '*', 'cache-control': 'max-age=3600' });
  return fs.createReadStream(file).pipe(res);
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
    const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    if (req.method === 'OPTIONS') return send(res, 204, '', { 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,DELETE' });
    if (url.pathname === '/__log') return send(res, 200, log);

    // Delivery
    if (parts[0] === CLOUD && parts[2] === 'upload' && req.method === 'GET') {
      const last = parts[parts.length - 1];
      const id = last.replace(/\.[a-z0-9]+$/i, '');
      const wantExt = (/\.([a-z0-9]+)$/i.exec(last) || [])[1];
      const stored = fs.readdirSync(STORE).find((f) => f.startsWith(`${id}.`) && !f.includes('.poster.'));
      if (!stored) return send(res, 404, { error: 'not found' });
      let file = path.join(STORE, stored);
      if (parts[1] === 'video' && wantExt === 'jpg') {
        const poster = path.join(STORE, `${id}.poster.jpg`);
        if (!fs.existsSync(poster)) execFileSync(FFMPEG, ['-v', 'error', '-y', '-i', file, '-frames:v', '1', '-q:v', '3', poster]);
        file = poster;
      }
      return serveFile(req, res, file);
    }
    if (parts[0] !== 'v1_1' || parts[1] !== CLOUD) return send(res, 404, { error: { message: 'unknown route' } });

    // Signed upload
    if (req.method === 'POST' && parts[3] === 'upload' && parts.length === 4) {
      const type = parts[2];
      const body = await readBody(req);
      const form = await new Request('http://standin', { method: 'POST', headers: { 'content-type': req.headers['content-type'] }, body }).formData();
      const params = {};
      let file = null;
      for (const [k, v] of form.entries()) { if (k === 'file') file = v; else params[k] = String(v); }
      if (params.api_key !== KEY) return send(res, 401, { error: { message: 'Invalid api_key' } });
      if (signature(params) !== params.signature) { log.push({ op: 'upload_bad_signature' }); return send(res, 401, { error: { message: 'Invalid Signature' } }); }
      if (Math.abs(Date.now() / 1000 - Number(params.timestamp)) > 3600) return send(res, 400, { error: { message: 'Stale request' } });
      if (!file) return send(res, 400, { error: { message: 'Missing file' } });
      const ext = (file.name || '').split('.').pop().toLowerCase();
      if (params.allowed_formats && !params.allowed_formats.split(',').includes(ext)) return send(res, 400, { error: { message: `Invalid ${type} file format ${ext}` } });
      const id = crypto.randomBytes(10).toString('hex');
      const publicId = params.folder ? `${params.folder}/${id}` : id;
      const bytes = Buffer.from(await file.arrayBuffer());
      const stored = path.join(STORE, `${id}.${ext}`);
      fs.writeFileSync(stored, bytes);
      const p = probe(stored);
      const meta = {
        public_id: publicId, version: Math.floor(Date.now() / 1000), resource_type: type, type: 'upload', format: ext,
        bytes: bytes.length, width: p.width, height: p.height, ...(type === 'video' ? { duration: p.duration } : {}),
        secure_url: `https://res.cloudinary.com/${CLOUD}/${type}/upload/${publicId}.${ext}`,
      };
      resources.set(`${type}:${publicId}`, meta);
      log.push({ op: 'upload', type, publicId, bytes: bytes.length });
      return send(res, 200, meta);
    }

    // Admin API (basic auth)
    if (parts[2] === 'resources') {
      const auth = Buffer.from((req.headers.authorization || '').replace(/^Basic /, ''), 'base64').toString();
      if (auth !== `${KEY}:${SECRET}`) return send(res, 401, { error: { message: 'Invalid credentials' } });
      const type = parts[3];
      if (req.method === 'GET' && parts.length >= 6) {
        const publicId = parts.slice(5).join('/');
        const meta = resources.get(`${type}:${publicId}`);
        log.push({ op: 'lookup', type, publicId, found: !!meta });
        if (!meta) return send(res, 404, { error: { message: `Resource not found - ${publicId}` } });
        return send(res, 200, meta);
      }
      if (req.method === 'DELETE') {
        const ids = url.searchParams.getAll('public_ids[]');
        const body = (await readBody(req)).toString();
        for (const m of body.matchAll(/public_ids%5B%5D=([^&]+)|public_ids\[\]=([^&]+)/g)) ids.push(decodeURIComponent(m[1] || m[2]));
        const deleted = {};
        for (const id of ids) deleted[id] = resources.delete(`${type}:${id}`) ? 'deleted' : 'not_found';
        log.push({ op: 'delete', type, ids });
        return send(res, 200, { deleted });
      }
    }
    send(res, 404, { error: { message: 'unknown route' } });
  } catch (e) {
    send(res, 500, { error: { message: e.message } });
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Cloudinary stand-in on http://127.0.0.1:${PORT} (cloud "${CLOUD}", files in ${STORE})`));
