// End-to-end checks for Discover (customer-app reels, likes, saves, reviews, reports, owner posts),
// run against a RUNNING server and a disposable database that holds the load-test dataset
// (scripts/loadtest/seed.cjs). Uploads go to the server's Cloudinary, so the server must point at a
// local Cloudinary stand-in (scripts/qa/cloudinary-standin.cjs, with
// CLOUDINARY_URL=cloudinary://testkey:testsecret@localcloud?upload_prefix=http://127.0.0.1:55440); the script
// stops if the upload URL it gets isn't local, unless QA_ALLOW_REAL_UPLOADS=1.
//
//   BASE_URL=http://localhost:3217 DATABASE_URL=... node scripts/qa/discover.cjs
//
// NEVER run against production or shared staging. It creates customer accounts and staff users
// tagged "qa-disc", posts, likes and reviews, and deletes all of them at the end.
require('dotenv/config');
const { Client } = require('pg');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const BASE = process.env.BASE_URL || 'http://localhost:3217';
const LT_PASSWORD = process.env.LT_PASSWORD || 'LoadTest#2026';
const QA_PASSWORD = 'QaDiscover#2026';
if (/neon\.tech|prod/i.test(process.env.DATABASE_URL || '') && process.env.QA_I_KNOW_THIS_IS_DISPOSABLE !== '1') {
  console.error('Refusing to run: DATABASE_URL looks like production. Use a disposable database.');
  process.exit(2);
}

const results = [];
function record(area, name, status, detail = '') {
  results.push({ area, name, status, detail: String(detail).slice(0, 140) });
}
async function check(area, name, fn) {
  try {
    const out = await fn();
    if (out === 'SKIP') return record(area, name, 'SKIP');
    record(area, name, 'PASS', typeof out === 'string' ? out : '');
  } catch (e) {
    record(area, name, 'FAIL', e.message);
  }
}
const ok = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

async function api(method, url, { token, body } = {}) {
  const res = await fetch(BASE + url, {
    method,
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not json */
  }
  return { status: res.status, json, text, headers: res.headers };
}

const mockOrigins = new Set();
async function upload(token, type, file) {
  const sig = await api('POST', '/api/mobile/discover/owner/upload', { token, body: { type } });
  if (sig.status !== 200) throw new Error(`signature ${sig.status} ${sig.text}`);
  const target = new URL(sig.json.uploadUrl);
  if (!['127.0.0.1', 'localhost'].includes(target.hostname) && process.env.QA_ALLOW_REAL_UPLOADS !== '1') {
    throw new Error(`upload URL is not a local stand-in (${target.hostname}); refusing to upload test files`);
  }
  mockOrigins.add(target.origin);
  const form = new FormData();
  for (const [k, v] of Object.entries(sig.json.fields)) form.append(k, String(v));
  form.append('file', new File([fs.readFileSync(file)], path.basename(file)));
  const res = await fetch(sig.json.uploadUrl, { method: 'POST', body: form });
  const json = await res.json();
  if (!res.ok) throw new Error(`upload ${res.status} ${JSON.stringify(json)}`);
  return { publicId: json.public_id };
}

function makeVideo(file, seconds) {
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-f', 'lavfi', '-i', `color=c=0x6b4226:s=360x640:d=${seconds}:r=10`,
    '-f', 'lavfi', '-t', String(seconds), '-i', 'anullsrc=r=22050:cl=mono',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '40', '-c:a', 'aac', '-shortest', file,
  ]);
}

(async () => {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const q = async (sql, params) => (await db.query(sql, params)).rows;

  // ── Fixtures ────────────────────────────────────────────────────────────────────────────────
  const img = (n) => path.join(__dirname, '..', '..', 'public', 'themes', 'media', n);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-disc-'));
  let shortVideo = path.join(tmp, 'short.mp4');
  let longVideo = path.join(tmp, 'long.mp4');
  try {
    makeVideo(shortVideo, 6);
    makeVideo(longVideo, 95);
  } catch {
    shortVideo = null; // no ffmpeg: the video checks are skipped
    longVideo = null;
  }

  const [ownerA] = await q(`select id, "tenantId" from "User" where email = 'owner@loadtest.invalid'`);
  if (!ownerA) throw new Error('Load-test dataset missing (owner@loadtest.invalid). Run scripts/loadtest/seed.cjs first.');
  const tenantA = ownerA.tenantId;
  const [tB] = await q(`select t.id from "Tenant" t join "Website" w on w."tenantId" = t.id where t.name = 'LOADTEST-T1'`);
  const tenantB = tB.id;
  const [unlisted] = await q(
    `select t.id from "Tenant" t left join "Website" w on w."tenantId" = t.id
     where t.status <> 'ACTIVE' or t."businessType" is distinct from 'CAFE' or w.id is null limit 1`,
  );
  const hash = await bcrypt.hash(QA_PASSWORD, 10);
  const stamp = Date.now();
  const customers = [];
  for (let i = 1; i <= 4; i++) {
    const [c] = await q(
      `insert into "CustomerAccount"(id, email, password, name, "updatedAt") values (gen_random_uuid(), $1, $2, $3, now()) returning id, email`,
      [`qa-disc-c${i}-${stamp}@example.invalid`, hash, `Qa Tester${i} Kumar`],
    );
    customers.push(c);
  }
  const ownerBEmail = `qa-disc-owner-b-${stamp}@example.invalid`;
  const cashierEmail = `qa-disc-cashier-${stamp}@example.invalid`;
  const [ownerB] = await q(
    `insert into "User"(id, email, password, name, role, "tenantId", "updatedAt") values (gen_random_uuid(), $1, $2, 'QA Owner B', 'ADMIN', $3, now()) returning id`,
    [ownerBEmail, hash, tenantB],
  );
  const [cashier] = await q(
    `insert into "User"(id, email, password, name, role, "tenantId", "updatedAt") values (gen_random_uuid(), $1, $2, 'QA Cashier', 'USER', $3, now()) returning id`,
    [cashierEmail, hash, tenantA],
  );
  const created = [];

  try {
    const login = async (url, email, password) => {
      const r = await api('POST', url, { body: { email, password } });
      if (r.status !== 200) throw new Error(`login ${email}: ${r.status} ${r.text}`);
      return r.json.token;
    };
    const tokA = await login('/api/mobile/auth/login', 'owner@loadtest.invalid', LT_PASSWORD);
    const tokB = await login('/api/mobile/auth/login', ownerBEmail, QA_PASSWORD);
    const tokCashier = await login('/api/mobile/auth/login', cashierEmail, QA_PASSWORD);
    const ct = [];
    for (const c of customers) ct.push(await login('/api/mobile/customer/auth/login', c.email, QA_PASSWORD));

    const [productA] = await q(`select id, name from "Product" where "tenantId" = $1 and "isAvailable" order by name limit 1`, [tenantA]);
    const [productB] = await q(`select id from "Product" where "tenantId" = $1 limit 1`, [tenantB]);

    // ── Owner access ──────────────────────────────────────────────────────────────────────────
    await check('Owner access', 'Owner endpoints refuse no token, a customer token and a cashier', async () => {
      const none = await api('GET', '/api/mobile/discover/owner/posts');
      const cust = await api('GET', '/api/mobile/discover/owner/posts', { token: ct[0] });
      const cash = await api('GET', '/api/mobile/discover/owner/posts', { token: tokCashier });
      ok(none.status === 401 && cust.status === 401 && cash.status === 403, `${none.status}/${cust.status}/${cash.status}`);
      return `401 / 401 / 403 "${cash.json?.error}"`;
    });
    await check('Owner access', "Upload signature only covers this cafe's Discover folder", async () => {
      const r = await api('POST', '/api/mobile/discover/owner/upload', { token: tokA, body: { type: 'image' } });
      ok(r.status === 200 && r.json.fields.folder === `discover/${tenantA}` && r.json.fields.signature, `${r.status} ${r.text}`);
      const bad = await api('POST', '/api/mobile/discover/owner/upload', { token: tokA, body: { type: 'audio' } });
      ok(bad.status === 400, `audio → ${bad.status}`);
      return `folder discover/<cafe>, max ${r.json.maxBytes} bytes`;
    });

    // ── Owner posts ───────────────────────────────────────────────────────────────────────────
    let photoPost = null;
    await check('Owner posts', 'Photo post (2 photos, music, featured item) is published', async () => {
      const u1 = await upload(tokA, 'image', img('cappuccino.webp'));
      const u2 = await upload(tokA, 'image', img('croissant.webp'));
      const r = await api('POST', '/api/mobile/discover/owner/posts', {
        token: tokA,
        body: {
          caption: '  Fresh from the oven ☕🥐  ',
          media: [{ type: 'image', publicId: u1.publicId }, { type: 'image', publicId: u2.publicId }],
          musicTrackId: 'morning-brew',
          productId: productA.id,
        },
      });
      ok(r.status === 201, `${r.status} ${r.text}`);
      photoPost = r.json.post;
      created.push(photoPost.id);
      ok(photoPost.kind === 'PHOTO' && photoPost.media.length === 2 && photoPost.caption === 'Fresh from the oven ☕🥐', JSON.stringify(photoPost).slice(0, 120));
      ok(photoPost.media.every((m) => m.url.startsWith('https://res.cloudinary.com/localcloud/image/upload/') && !('publicId' in m)), 'media urls');
      ok(photoPost.music?.id === 'morning-brew' && photoPost.product?.id === productA.id, 'music/product');
      return `${photoPost.media[0].width}x${photoPost.media[0].height}, caption trimmed`;
    });
    let videoPost = null;
    await check('Owner posts', 'Video post: real length checked, poster made', async () => {
      if (!shortVideo) return 'SKIP';
      const u = await upload(tokA, 'video', shortVideo);
      const r = await api('POST', '/api/mobile/discover/owner/posts', { token: tokA, body: { caption: 'Latte art', media: [{ type: 'video', publicId: u.publicId }] } });
      ok(r.status === 201, `${r.status} ${r.text}`);
      videoPost = r.json.post;
      created.push(videoPost.id);
      const m = videoPost.media[0];
      ok(videoPost.kind === 'VIDEO' && m.durationSec === 6 && new URL(m.posterUrl ?? 'http://x/').pathname.endsWith('.jpg') && new URL(m.url).pathname.endsWith('.mp4'), JSON.stringify(m));
      return '6 s, mp4 + jpg poster';
    });
    await check('Owner posts', "Refused: 95 s video, other cafe's file, missing file, photo+video, unknown music, other cafe's item", async () => {
      const outs = [];
      if (longVideo) {
        const u = await upload(tokA, 'video', longVideo);
        const r = await api('POST', '/api/mobile/discover/owner/posts', { token: tokA, body: { media: [{ type: 'video', publicId: u.publicId }] } });
        ok(r.status === 400 && /90 seconds/.test(r.json?.error), `long video ${r.status} ${r.text}`);
        outs.push('95s→400');
      }
      const uB = await upload(tokB, 'image', img('espresso.webp'));
      const other = await api('POST', '/api/mobile/discover/owner/posts', { token: tokA, body: { media: [{ type: 'image', publicId: uB.publicId }] } });
      ok(other.status === 400, `other cafe file ${other.status}`);
      outs.push('other-cafe→400');
      const missing = await api('POST', '/api/mobile/discover/owner/posts', { token: tokA, body: { media: [{ type: 'image', publicId: `discover/${tenantA}/doesnotexist` }] } });
      ok(missing.status === 400 && /wasn't found/.test(missing.json?.error), `missing ${missing.status} ${missing.text}`);
      outs.push('missing→400');
      const uA = await upload(tokA, 'image', img('espresso.webp'));
      const mixed = await api('POST', '/api/mobile/discover/owner/posts', { token: tokA, body: { media: [{ type: 'image', publicId: uA.publicId }, { type: 'video', publicId: uA.publicId }] } });
      ok(mixed.status === 400, `mixed ${mixed.status}`);
      outs.push('mixed→400');
      const music = await api('POST', '/api/mobile/discover/owner/posts', { token: tokA, body: { media: [{ type: 'image', publicId: uA.publicId }], musicTrackId: 'top-40-hit' } });
      ok(music.status === 400, `music ${music.status}`);
      outs.push('music→400');
      const prod = await api('POST', '/api/mobile/discover/owner/posts', { token: tokA, body: { media: [{ type: 'image', publicId: uA.publicId }], productId: productB.id } });
      ok(prod.status === 400, `product ${prod.status}`);
      outs.push('item→400');
      return outs.join(', ');
    });

    // ── Feed ──────────────────────────────────────────────────────────────────────────────────
    await check('Feed', 'Guest feed: newest first, cafe + rating + music + item, no storage ids', async () => {
      const r = await api('GET', '/api/mobile/discover/feed?limit=20');
      ok(r.status === 200 && r.headers.get('access-control-allow-origin'), `${r.status}`);
      const p = r.json.posts.find((x) => x.id === photoPost.id);
      ok(p && p.cafe.id === tenantA && p.cafe.rating && p.music?.url.endsWith('/discover/music/morning-brew.m4a') && p.product?.name === productA.name, JSON.stringify(p || {}).slice(0, 140));
      ok(p.likedByMe === false && p.shareUrl.includes('/s/'), 'guest flags');
      // Delivery URLs contain the Cloudinary path (and so the cafe id, which is public anyway); the
      // publicId field itself is never sent.
      ok(!r.text.includes('publicId'), 'publicId sent to the app');
      const times = r.json.posts.map((x) => Date.parse(x.createdAt));
      ok(times.every((t, i) => i === 0 || times[i - 1] >= t), 'not newest first');
      return `${r.json.posts.length} posts`;
    });
    await check('Feed', "Cursor pages don't repeat or skip posts", async () => {
      const all = (await api('GET', '/api/mobile/discover/feed?limit=20')).json.posts.map((p) => p.id);
      const seen = [];
      let cursor = null;
      let pages = 0;
      do {
        const r = await api('GET', `/api/mobile/discover/feed?limit=1${cursor ? `&cursor=${cursor}` : ''}`);
        seen.push(...r.json.posts.map((p) => p.id));
        cursor = r.json.nextCursor;
        pages++;
      } while (cursor && pages < 30);
      ok(JSON.stringify(seen.slice(0, all.length)) === JSON.stringify(all), 'pages differ from the single page');
      ok(new Set(seen).size === seen.length, 'duplicates');
      return `${pages} pages of 1`;
    });
    await check('Feed', 'Filter by cafe and hide chosen cafes', async () => {
      const one = await api('GET', `/api/mobile/discover/feed?tenantId=${tenantA}`);
      ok(one.json.posts.length >= 1 && one.json.posts.every((p) => p.cafe.id === tenantA), 'tenant filter');
      const ex = await api('GET', `/api/mobile/discover/feed?exclude=${tenantA}`);
      ok(ex.json.posts.every((p) => p.cafe.id !== tenantA), 'exclude');
    });
    await check('Feed', 'Music catalog and files are public', async () => {
      const r = await api('GET', '/api/mobile/discover/music');
      ok(r.status === 200 && r.json.tracks.length === 6, `${r.status}`);
      const f = await fetch(BASE + new URL(r.json.tracks[0].url).pathname, { redirect: 'manual' });
      ok(f.status === 200 && /audio|mp4/.test(f.headers.get('content-type') || ''), `file ${f.status} ${f.headers.get('content-type')}`);
      return `6 tracks, ${f.headers.get('content-type')}`;
    });

    // ── Likes, saves, shares ──────────────────────────────────────────────────────────────────
    await check('Engagement', 'Like needs sign-in; double like counts once; unlike', async () => {
      const guest = await api('POST', `/api/mobile/discover/posts/${photoPost.id}/like`);
      ok(guest.status === 401, `guest ${guest.status}`);
      const a = await api('POST', `/api/mobile/discover/posts/${photoPost.id}/like`, { token: ct[0] });
      const b = await api('POST', `/api/mobile/discover/posts/${photoPost.id}/like`, { token: ct[0] });
      const c = await api('POST', `/api/mobile/discover/posts/${photoPost.id}/like`, { token: ct[1] });
      ok(a.json.likeCount === 1 && b.json.likeCount === 1 && c.json.likeCount === 2, `${a.json.likeCount}/${b.json.likeCount}/${c.json.likeCount}`);
      const feed = await api('GET', `/api/mobile/discover/feed?tenantId=${tenantA}`, { token: ct[0] });
      ok(feed.json.posts.find((p) => p.id === photoPost.id).likedByMe === true, 'likedByMe');
      const un = await api('DELETE', `/api/mobile/discover/posts/${photoPost.id}/like`, { token: ct[1] });
      ok(un.json.liked === false && un.json.likeCount === 1, JSON.stringify(un.json));
      return 'guest 401, 1→1→2→1';
    });
    await check('Engagement', 'A bad customer token on the feed still browses as a guest', async () => {
      const r = await api('GET', '/api/mobile/discover/feed', { token: 'not-a-real-token' });
      ok(r.status === 200, `${r.status}`);
    });
    await check('Engagement', 'Save shows in Saved; unsave removes it', async () => {
      const s = await api('POST', `/api/mobile/discover/posts/${photoPost.id}/save`, { token: ct[0] });
      ok(s.json.saved === true && s.json.saveCount === 1, JSON.stringify(s.json));
      const list = await api('GET', '/api/mobile/discover/saved', { token: ct[0] });
      ok(list.json.posts.some((p) => p.id === photoPost.id && p.savedByMe), 'not in saved');
      await api('DELETE', `/api/mobile/discover/posts/${photoPost.id}/save`, { token: ct[0] });
      const after = await api('GET', '/api/mobile/discover/saved', { token: ct[0] });
      ok(!after.json.posts.some((p) => p.id === photoPost.id), 'still saved');
      const guest = await api('GET', '/api/mobile/discover/saved');
      ok(guest.status === 401, `guest ${guest.status}`);
    });
    await check('Engagement', 'A share is counted once per device per 10 minutes', async () => {
      const a = await api('POST', `/api/mobile/discover/posts/${photoPost.id}/share`);
      const b = await api('POST', `/api/mobile/discover/posts/${photoPost.id}/share`);
      ok(a.json.counted === true && b.json.counted === false && a.json.shareCount === 1 && b.json.shareCount === 1, `${JSON.stringify(a.json)} ${JSON.stringify(b.json)}`);
    });

    // ── Reviews ───────────────────────────────────────────────────────────────────────────────
    let reviewC2 = null;
    await check('Reviews', 'One review per customer per cafe; editing replaces it; profile averages', async () => {
      const guest = await api('PUT', `/api/mobile/discover/cafes/${tenantA}/reviews`, { body: { rating: 5 } });
      ok(guest.status === 401, `guest ${guest.status}`);
      const r1 = await api('PUT', `/api/mobile/discover/cafes/${tenantA}/reviews`, { token: ct[0], body: { rating: 2, comment: '  Slow service  ' } });
      ok(r1.status === 200 && r1.json.review.comment === 'Slow service' && r1.json.review.authorName === 'Qa K.', `${r1.status} ${r1.text}`);
      const r1b = await api('PUT', `/api/mobile/discover/cafes/${tenantA}/reviews`, { token: ct[0], body: { rating: 4, comment: 'Better on a second visit' } });
      ok(r1b.json.review.id === r1.json.review.id, 'second review created instead of an edit');
      const r2 = await api('PUT', `/api/mobile/discover/cafes/${tenantA}/reviews`, { token: ct[1], body: { rating: 5 } });
      reviewC2 = r2.json.review;
      const prof = await api('GET', `/api/mobile/discover/cafes/${tenantA}`, { token: ct[0] });
      const rt = prof.json.rating;
      ok(prof.status === 200 && rt.count === 2 && rt.average === 4.5 && rt.distribution['4'] === 1 && rt.distribution['5'] === 1, JSON.stringify(rt));
      ok(prof.json.myReview?.rating === 4 && prof.json.myReview.isMine && prof.json.posts.some((p) => p.id === photoPost.id && p.thumbUrl), 'myReview/posts');
      const feed = await api('GET', `/api/mobile/discover/feed?tenantId=${tenantA}`);
      ok(feed.json.posts[0].cafe.rating.average === 4.5, 'feed rating');
      return 'avg 4.5 from 2 reviews';
    });
    await check('Reviews', 'Validation: 1-5 stars, comment up to 1000 characters', async () => {
      const a = await api('PUT', `/api/mobile/discover/cafes/${tenantA}/reviews`, { token: ct[2], body: { rating: 6 } });
      const b = await api('PUT', `/api/mobile/discover/cafes/${tenantA}/reviews`, { token: ct[2], body: { rating: 4, comment: 'x'.repeat(1001) } });
      ok(a.status === 400 && b.status === 400 && /1000/.test(b.json.error), `${a.status} ${b.status} ${b.json?.error}`);
    });
    await check('Reviews', "A cafe that isn't in the app: profile 404, no reviews", async () => {
      if (!unlisted) return 'SKIP';
      const p = await api('GET', `/api/mobile/discover/cafes/${unlisted.id}`);
      const r = await api('PUT', `/api/mobile/discover/cafes/${unlisted.id}/reviews`, { token: ct[2], body: { rating: 5 } });
      ok(p.status === 404 && r.status === 404, `${p.status} ${r.status}`);
    });
    await check('Reviews', "Reports: not your own; 3 people hide a review; repeats don't count", async () => {
      const own = await api('POST', `/api/mobile/discover/reviews/${reviewC2.id}/report`, { token: ct[1], body: { reason: 'SPAM' } });
      ok(own.status === 400, `own ${own.status}`);
      await api('POST', `/api/mobile/discover/reviews/${reviewC2.id}/report`, { token: ct[0], body: { reason: 'SPAM' } });
      const again = await api('POST', `/api/mobile/discover/reviews/${reviewC2.id}/report`, { token: ct[0], body: { reason: 'SPAM' } });
      ok(again.json.alreadyReported === true, 'repeat');
      await api('POST', `/api/mobile/discover/reviews/${reviewC2.id}/report`, { token: ct[2], body: { reason: 'INAPPROPRIATE' } });
      const [mid] = await q(`select status, "reportCount" from "DiscoverReview" where id = $1`, [reviewC2.id]);
      ok(mid.status === 'PUBLISHED' && mid.reportCount === 2, JSON.stringify(mid));
      const third = await api('POST', `/api/mobile/discover/owner/reviews/${reviewC2.id}/report`, { token: tokA, body: { reason: 'MISLEADING' } });
      ok(third.status === 200, `owner report ${third.status}`);
      const [after] = await q(`select status, "reportCount" from "DiscoverReview" where id = $1`, [reviewC2.id]);
      ok(after.status === 'HIDDEN' && after.reportCount === 3, JSON.stringify(after));
      const list = await api('GET', `/api/mobile/discover/cafes/${tenantA}/reviews`);
      ok(!list.json.reviews.some((r) => r.id === reviewC2.id), 'hidden review listed');
      const prof = await api('GET', `/api/mobile/discover/cafes/${tenantA}`);
      ok(prof.json.rating.count === 1 && prof.json.rating.average === 4, `avg ${JSON.stringify(prof.json.rating)}`);
      const ownerList = await api('GET', '/api/mobile/discover/owner/reviews', { token: tokA });
      ok(ownerList.json.reviews.find((r) => r.id === reviewC2.id)?.status === 'HIDDEN', 'owner sees status');
      const otherCafe = await api('POST', `/api/mobile/discover/owner/reviews/${reviewC2.id}/report`, { token: tokB, body: { reason: 'SPAM' } });
      ok(otherCafe.status === 404, `other cafe owner ${otherCafe.status}`);
      return 'hidden at 3 reports; average 4.5 → 4';
    });

    // ── Post moderation and owner controls ────────────────────────────────────────────────────
    await check('Moderation', "3 reports hide a post; the owner can't unhide it; likes refused", async () => {
      for (let i = 0; i < 3; i++) {
        const r = await api('POST', `/api/mobile/discover/posts/${photoPost.id}/report`, { token: ct[i], body: { reason: 'INAPPROPRIATE', details: 'qa' } });
        ok(r.status === 200, `report ${i} ${r.status}`);
      }
      const feed = await api('GET', `/api/mobile/discover/feed?tenantId=${tenantA}`);
      ok(!feed.json.posts.some((p) => p.id === photoPost.id), 'still in feed');
      const like = await api('POST', `/api/mobile/discover/posts/${photoPost.id}/like`, { token: ct[3] });
      ok(like.status === 404, `like hidden ${like.status}`);
      const unhide = await api('PATCH', `/api/mobile/discover/owner/posts/${photoPost.id}`, { token: tokA, body: { hidden: false } });
      ok(unhide.status === 403, `unhide ${unhide.status}`);
      const mine = await api('GET', '/api/mobile/discover/owner/posts', { token: tokA });
      const p = mine.json.posts.find((x) => x.id === photoPost.id);
      ok(p.status === 'HIDDEN' && p.hiddenReason === 'REPORTS' && p.reportCount === 3, JSON.stringify(p).slice(0, 120));
    });
    await check('Owner posts', "Owner hides, shows and edits a post; another cafe's owner can't touch it", async () => {
      if (!videoPost) return 'SKIP';
      const hide = await api('PATCH', `/api/mobile/discover/owner/posts/${videoPost.id}`, { token: tokA, body: { hidden: true } });
      ok(hide.json.post.status === 'HIDDEN', 'hide');
      let feed = await api('GET', `/api/mobile/discover/feed?tenantId=${tenantA}`);
      ok(!feed.json.posts.some((p) => p.id === videoPost.id), 'hidden still in feed');
      const show = await api('PATCH', `/api/mobile/discover/owner/posts/${videoPost.id}`, {
        token: tokA,
        body: { hidden: false, caption: 'Latte art, slow', musicTrackId: 'slow-pour' },
      });
      ok(show.json.post.status === 'PUBLISHED' && show.json.post.caption === 'Latte art, slow' && show.json.post.music.id === 'slow-pour', JSON.stringify(show.json).slice(0, 120));
      feed = await api('GET', `/api/mobile/discover/feed?tenantId=${tenantA}`);
      ok(feed.json.posts.some((p) => p.id === videoPost.id), 'shown post not in feed');
      const bPatch = await api('PATCH', `/api/mobile/discover/owner/posts/${videoPost.id}`, { token: tokB, body: { caption: 'hacked' } });
      const bDel = await api('DELETE', `/api/mobile/discover/owner/posts/${videoPost.id}`, { token: tokB });
      ok(bPatch.status === 404 && bDel.status === 404, `${bPatch.status} ${bDel.status}`);
      const bList = await api('GET', '/api/mobile/discover/owner/posts', { token: tokB });
      ok(!bList.json.posts.some((p) => p.id === videoPost.id), "B sees A's posts");
      return 'hide/show/edit ok; other owner 404';
    });
    await check('Owner posts', 'Delete removes the post, its likes and its files', async () => {
      if (!videoPost) return 'SKIP';
      await api('POST', `/api/mobile/discover/posts/${videoPost.id}/like`, { token: ct[3] });
      const del = await api('DELETE', `/api/mobile/discover/owner/posts/${videoPost.id}`, { token: tokA });
      ok(del.status === 200, `${del.status}`);
      const [n] = await q(
        `select (select count(*) from "DiscoverPost" where id = $1)::int posts, (select count(*) from "DiscoverLike" where "postId" = $1)::int likes`,
        [videoPost.id],
      );
      ok(n.posts === 0 && n.likes === 0, JSON.stringify(n));
      for (const origin of mockOrigins) {
        const log = await fetch(`${origin}/__log`).then((r) => r.json()).catch(() => null);
        if (log) ok(log.some((e) => e.op === 'delete' && e.type === 'video'), 'no Cloudinary delete');
      }
    });
    await check('Owner posts', 'Items for "Order now" are only this cafe\'s available items', async () => {
      const r = await api('GET', '/api/mobile/discover/owner/products?search=', { token: tokA });
      ok(r.status === 200 && r.json.products.length > 0, `${r.status}`);
      const [n] = await q(`select count(*)::int n from "Product" where id = any($1) and "tenantId" <> $2`, [r.json.products.map((p) => p.id), tenantA]);
      ok(n.n === 0, 'other cafe products');
    });
    await check('Owner posts', 'Daily limit: a 21st post in a day is refused', async () => {
      const up = await upload(tokB, 'image', img('americano.webp'));
      // Fill to the limit in the database (20 real uploads through the API would only be slower).
      const [{ n }] = await q(`select count(*)::int n from "DiscoverPost" where "tenantId" = $1 and "createdAt" > now() - interval '1 day'`, [tenantB]);
      for (let i = n; i < 20; i++) {
        const [row] = await q(`insert into "DiscoverPost"(id, "tenantId", kind, media, "updatedAt") values (gen_random_uuid(), $1, 'PHOTO', '[]', now()) returning id`, [tenantB]);
        created.push(row.id);
      }
      const r = await api('POST', '/api/mobile/discover/owner/posts', { token: tokB, body: { media: [{ type: 'image', publicId: up.publicId }] } });
      ok(r.status === 429 && /20 posts a day/.test(r.json?.error), `${r.status} ${r.text}`);
    });

    // ── Account deletion ──────────────────────────────────────────────────────────────────────
    await check('Privacy', 'Deleting a customer account removes their likes, saves, reviews and reports', async () => {
      const up = await upload(tokA, 'image', img('brownie.webp'));
      const r = await api('POST', '/api/mobile/discover/owner/posts', { token: tokA, body: { media: [{ type: 'image', publicId: up.publicId }] } });
      ok(r.status === 201, `post ${r.status}`);
      const pid = r.json.post.id;
      created.push(pid);
      await api('POST', `/api/mobile/discover/posts/${pid}/like`, { token: ct[3] });
      await api('POST', `/api/mobile/discover/posts/${pid}/save`, { token: ct[3] });
      await api('PUT', `/api/mobile/discover/cafes/${tenantA}/reviews`, { token: ct[3], body: { rating: 3 } });
      await api('POST', `/api/mobile/discover/posts/${pid}/report`, { token: ct[3], body: { reason: 'OTHER' } });
      const id = customers[3].id;
      const count = async () =>
        (await q(
          `select (select count(*) from "DiscoverLike" where "customerId" = $1)::int l, (select count(*) from "DiscoverSave" where "customerId" = $1)::int s,
                  (select count(*) from "DiscoverReview" where "customerId" = $1)::int r, (select count(*) from "DiscoverReport" where "reporterCustomerId" = $1)::int rp`,
          [id],
        ))[0];
      const before = await count();
      ok(before.l && before.s && before.r && before.rp, `setup ${JSON.stringify(before)}`);
      const del = await fetch(`${BASE}/api/mobile/customer/profile`, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${ct[3]}`, 'content-type': 'application/json' },
        body: JSON.stringify({ password: QA_PASSWORD }),
      });
      ok(del.status === 200, `delete ${del.status}`);
      const after = await count();
      ok(after.l + after.s + after.r + after.rp === 0, JSON.stringify(after));
      return 'all four gone';
    });
  } finally {
    // ── Clean up everything this run created ────────────────────────────────────────────────────
    await q(`delete from "DiscoverPost" where id = any($1) or "createdById" = any($2)`, [created, [ownerA.id, ownerB.id]]).catch((e) => console.error('cleanup posts', e.message));
    await q(`delete from "CustomerAccount" where id = any($1)`, [customers.map((c) => c.id)]);
    await q(`delete from "User" where id = any($1)`, [[ownerB.id, cashier.id]]);
    fs.rmSync(tmp, { recursive: true, force: true });
    await db.end();
  }

  console.table(results);
  const failed = results.filter((r) => r.status === 'FAIL').length;
  const skipped = results.filter((r) => r.status === 'SKIP').length;
  console.log(failed ? `${failed} FAILED` : `ALL ${results.length - skipped} PASSED${skipped ? ` (${skipped} skipped)` : ''}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
