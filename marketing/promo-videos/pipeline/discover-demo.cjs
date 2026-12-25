// Demo Discover posts, likes, a save and reviews for the promo captures. LOCAL ONLY: it goes
// through the real API of a local billing-web (owner sign-in -> upload ticket -> upload -> create
// post) and refuses any server or upload URL that is not on this machine.
//
// Needs: demo-seed.cjs loaded first (the demo cafes and customers); billing-web running on BASE with
// Cloudinary pointed at the local stand-in (billing-web/scripts/qa/cloudinary-standin.cjs), e.g.
//   CLOUDINARY_URL=cloudinary://testkey:testsecret@localcloud?upload_prefix=http://127.0.0.1:55440
//
// Pictures: Unsplash photos already in billing-web/public/themes/media (credited in
// billing-web/docs/DEMO_SHOWCASE_GUIDE.md). The video is made here from three of them with ffmpeg.
//
// Each run deletes the demo cafes' earlier Discover posts first, so the feed is always the same.
// Usage: node pipeline/discover-demo.cjs [baseUrl]   (default http://127.0.0.1:3217)
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const BASE = (process.argv[2] || process.env.APP_BASE || 'http://127.0.0.1:3217').replace(/\/$/, '');
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE)) throw new Error('Refusing: this only runs against a local server.');
const API = `${BASE}/api/mobile`;
const PASSWORD = process.env.DEMO_PASSWORD || 'Demo#2026';
const PHOTOS = path.join(__dirname, '../../../billing-web/public/themes/media');
const TOOLS = process.env.PROMO_TOOLS || path.join(os.homedir(), '.faceless-shorts');
const FFMPEG = process.env.FFMPEG || [path.join(TOOLS, 'bin', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg')].find((f) => fs.existsSync(f)) || 'ffmpeg';

// A 9-second vertical reel: latte, cappuccino, croissant, each slowly zooming, with a silent track.
function reelVideo() {
  const out = path.join(os.tmpdir(), 'cafeos-discover-demo-reel.mp4');
  if (fs.existsSync(out)) return out;
  const zoom = "scale=-2:1500,crop=720:1280,zoompan=z='min(zoom+0.0015,1.15)':d=90:s=720x1280:fps=30";
  execFileSync(FFMPEG, [
    '-y', '-loglevel', 'error',
    '-loop', '1', '-t', '3', '-i', path.join(PHOTOS, 'cozy-latte.webp'),
    '-loop', '1', '-t', '3', '-i', path.join(PHOTOS, 'cappuccino.webp'),
    '-loop', '1', '-t', '3', '-i', path.join(PHOTOS, 'croissant.webp'),
    '-f', 'lavfi', '-t', '9', '-i', 'anullsrc=r=44100:cl=stereo',
    '-filter_complex', `[0]${zoom}[a];[1]${zoom}[b];[2]${zoom}[c];[a][b][c]concat=n=3:v=1:a=0,format=yuv420p[v]`,
    '-map', '[v]', '-map', '3:a', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-c:a', 'aac', '-b:a', '64k',
    '-shortest', '-movflags', '+faststart', out,
  ]);
  return out;
}

async function call(method, url, { token, body } = {}) {
  const res = await fetch(url.startsWith('http') ? url : API + url, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { raw: text.slice(0, 200) }; }
  if (!res.ok) throw new Error(`${method} ${url} -> ${res.status} ${JSON.stringify(json)}`);
  return json;
}

async function upload(token, file) {
  const type = /\.(mp4|mov)$/i.test(file) ? 'video' : 'image';
  const ticket = await call('POST', '/discover/owner/upload', { token, body: { type } });
  if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(ticket.uploadUrl)) throw new Error(`Refusing: the upload URL is not the local stand-in (${ticket.uploadUrl}).`);
  const form = new FormData();
  for (const [k, v] of Object.entries(ticket.fields)) form.append(k, String(v));
  form.append('file', new Blob([fs.readFileSync(file)]), path.basename(file));
  const res = await fetch(ticket.uploadUrl, { method: 'POST', body: form });
  const json = await res.json();
  if (!res.ok) throw new Error(`upload failed: ${JSON.stringify(json)}`);
  return { type, publicId: json.public_id };
}

const photo = (f) => path.join(PHOTOS, f);
// Saffron Sips goes last, so its video is the newest post and opens the feed.
const CAFES = [
  {
    owner: 'owner@brewtown.demo.example',
    posts: [
      { files: [photo('cold-coffee.webp'), photo('espresso.webp')], caption: 'Cold coffee season never ends at Brewtown. Double shot, house syrup, lots of ice.', music: 'street-food', product: 'Cold Coffee' },
      { files: [photo('cozy-latte.webp')], caption: 'Latte art Friday. Come say hi to our baristas.', music: 'slow-pour' },
    ],
  },
  {
    owner: 'owner@crumb-and-co.demo.example',
    posts: [{ files: [photo('french-toast.webp'), photo('berry-parfait.webp')], caption: 'Weekend brunch is on: brioche French toast and a berry parfait. 🍓', music: 'sunday-brunch' }],
  },
  {
    owner: 'owner@green-bowl.demo.example',
    posts: [{ files: [photo('buddha-bowl.webp'), photo('green-juice.webp')], caption: 'Fresh, filling and under 500 kcal. Our Buddha bowl with a cold-pressed green juice.', music: 'corner-table' }],
  },
  {
    owner: 'owner@saffron-sips.demo.example',
    posts: [
      { files: ['REEL'], caption: 'Slow mornings at Saffron Sips. Our signature latte, poured fresh every few minutes. ☕✨ #CafeLatte #Jaipur', music: 'morning-brew', product: 'Cafe Latte' },
      { files: [photo('croissant.webp'), photo('cappuccino.webp'), photo('cozy-interior.webp')], caption: 'Butter croissants out of the oven at 8 am. Pair one with a cappuccino for ₹260.', music: 'sunday-brunch', product: 'Butter Croissant' },
      { files: [photo('brownie.webp')], caption: 'Walnut brownie, warm, with a scoop on request. The one everyone asks about.', music: 'late-night-latte', product: 'Walnut Brownie' },
    ],
  },
];

(async () => {
  const created = [];
  const tenants = {};
  for (const cafe of CAFES) {
    const { token, tenant } = await call('POST', '/auth/login', { body: { email: cafe.owner, password: PASSWORD } });
    tenants[cafe.owner] = tenant.id;
    const overview = await call('GET', '/discover/owner/posts', { token });
    for (const p of overview.posts) await call('DELETE', `/discover/owner/posts/${p.id}`, { token });
    // Oldest first, so the first post listed ends up newest.
    for (const post of [...cafe.posts].reverse()) {
      const media = [];
      for (const f of post.files) media.push(await upload(token, f === 'REEL' ? reelVideo() : f));
      let productId = null;
      if (post.product) {
        const { products } = await call('GET', `/discover/owner/products?search=${encodeURIComponent(post.product)}`, { token });
        productId = products.find((p) => p.name === post.product)?.id ?? null;
      }
      const res = await call('POST', '/discover/owner/posts', { token, body: { caption: post.caption, media, musicTrackId: post.music ?? null, productId } });
      created.push({ cafe: tenant.name, kind: res.post.kind, product: res.post.product?.name ?? null, id: res.post.id });
      await new Promise((r) => setTimeout(r, 30)); // distinct creation times
    }
  }

  // Customers: likes, a save and reviews (the demo customers from demo-seed.cjs).
  const login = (email) => call('POST', '/customer/auth/login', { body: { email, password: PASSWORD } });
  const ananya = (await login('ananya@demo.example')).token;
  const kabir = (await login('kabir@demo.example')).token;
  const saffron = tenants['owner@saffron-sips.demo.example'];
  const brewtown = tenants['owner@brewtown.demo.example'];
  // Ananya (the customer in the app capture) has not liked the reel yet: the capture likes it, so
  // the video shows the heart turning red and the count going from 1 to 2.
  const reel = created[created.length - 1];
  for (const p of created) {
    await call('POST', `/discover/posts/${p.id}/like`, { token: kabir });
    if (p.cafe.startsWith('Saffron') && p !== reel) await call('POST', `/discover/posts/${p.id}/like`, { token: ananya });
  }
  await call('POST', `/discover/posts/${reel.id}/save`, { token: kabir });
  // Reviews outlive posts: delete last run's, so they come back new and not marked "edited".
  for (const [token, cafe] of [[ananya, saffron], [kabir, saffron], [ananya, brewtown]]) {
    await call('DELETE', `/discover/cafes/${cafe}/reviews`, { token });
  }
  await call('PUT', `/discover/cafes/${saffron}/reviews`, { token: ananya, body: { rating: 5, comment: 'Best latte in Jaipur. The croissants sell out by 11, so go early!' } });
  await call('PUT', `/discover/cafes/${saffron}/reviews`, { token: kabir, body: { rating: 4, comment: 'Lovely place to work from. Gets busy on weekends.' } });
  await call('PUT', `/discover/cafes/${brewtown}/reviews`, { token: ananya, body: { rating: 4, comment: 'Strong cold coffee, friendly staff.' } });
  console.table(created.map(({ id, ...rest }) => rest));
  console.log(`Discover demo ready: ${created.length} posts`);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
