# Discover — cafe reels in the customer app

Discover is a tab in the customer app (`cafeos-app`). Cafes post photos and short videos; customers
scroll them full screen, like and save them, rate and review the cafe, and order from the cafe's
menu. There are no Discover screens on the website.

This document covers the server side (API, data, moderation, limits) and how to test it locally.
The app code is in `cafeos-app/lib/features/discover/`.

## What customers can do

- Scroll the reels: newest first, from every cafe listed in the app.
- Watch videos, swipe through a post's photos, hear the cafe's chosen music. The web build starts
  muted, because browsers block sound until the user taps.
- Like a post (or double-tap it), save it, share it (the share text links to the cafe's page).
- Open the cafe's profile: rating, reviews, other posts, its menu and its cafe page.
- Rate the cafe from 1 to 5 stars with an optional comment (one review per cafe, can be edited or
  deleted). "Ordered here" shows when the reviewer completed an order at that cafe.
- **Order now:** a post with a featured item opens that item's sheet (the same one as the menu) to
  add it to the cart; otherwise it opens the menu. Checkout is the existing order flow, unchanged.
- Report a post or a review, and hide one cafe's posts on their own phone.

Browsing needs no account. Liking, saving, reviewing and reporting need a customer sign-in.

## What cafe owners can do

In the app: **Discover → shop icon (top right) → sign in with the owner's CafeOS staff login.**

- Only the cafe **owner** (role Admin) can manage Discover, the same rule as Website Studio.
  Cashiers, managers and other staff are refused.
- New post: up to 10 photos, or one video up to 90 seconds; a caption; optional music; optional
  featured item from the cafe's menu.
- Edit a post's caption, music and featured item; hide it; show it again; delete it.
- See the cafe's reviews (including hidden ones) and report a review.

The owner sign-in is separate from the customer sign-in on the same phone: signing in or out of one
never affects the other.

A cafe's posts are only shown to customers while the cafe is **listed** in the app: status Active,
business type Cafe, and a website saved. Owners of unlisted cafes can still prepare posts; the
app tells them customers can't see them yet.

## Limits

All in `lib/discover/constants.ts`.

| What | Limit |
|---|---|
| Caption | 2,200 characters |
| Photos per post | 10 |
| Photo size | 10 MB (jpg, jpeg, png, webp, heic) |
| Video | 100 MB and 90 seconds (mp4, mov, webm) |
| Posts per cafe | 20 in any 24 hours |
| Review comment | 1,000 characters |
| Report details | 500 characters |
| Reports that hide a post or review | 3 different people |
| Feed page | 8 posts (up to 20) |
| Cafes a customer can hide | 50 (on the phone) |

Rate limits (in-memory per server instance, like the rest of the API): feed and cafe pages 120 a
minute per IP; likes and saves 60 a minute per customer; review writes 10 an hour per customer;
reports 20 an hour; owner uploads 60 and new posts 30 per 10 minutes per owner; a share is counted
once per IP and post every 10 minutes.

## Music

Six 30-second tracks made for CafeOS by `scripts/discover/generate-music.cjs` (synthesised, no
samples), served from `public/discover/music/`. Owners pick one; they can't upload audio, which
keeps copyrighted songs out of the feed. On a video post the music replaces the video's own sound.
To add a track, add it to the generator and to `MUSIC_TRACKS` in `lib/discover/music.ts`, then
run the generator.

## Photos and videos (Cloudinary)

Uploads go from the phone straight to Cloudinary, so the 100 MB videos never pass through the
CafeOS server:

1. The app asks `POST /api/mobile/discover/owner/upload` for a ticket. The server signs it with the
   Cloudinary secret, for the cafe's own folder `discover/<tenantId>` and the allowed file types.
2. The app uploads the file to Cloudinary with the ticket and gets back a `public_id`.
3. The app creates the post with those ids. Before saving, the server checks each file with the
   Cloudinary Admin API: it must be in this cafe's folder, exist, be the right type, and be within
   the size and length limits.

Customers get resized delivery URLs (images up to 1080×1920, videos as 720p H.264/AAC MP4 with a
poster frame). Storage ids are never sent to customers. Deleting a post also deletes its files
(best effort: a failure is logged, the post is still deleted).

Needs `CLOUDINARY_URL` (or `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`),
already set on production for other uploads. Without it the upload ticket answers 503.

## API

All under `/api/mobile/discover`, JSON, with CORS like the rest of the mobile API. Errors are
`{ "error": "<message for the user>" }`.

Auth: **public** = no token needed (a customer token adds `likedByMe` / `savedByMe` / `isMine`; an
invalid token is treated as a guest). **customer** = customer bearer token. **owner** = staff bearer
token from `POST /api/mobile/auth/login`, role Admin or Superadmin, cafe business type.

| Route | Methods | Auth | What it does |
|---|---|---|---|
| `/feed` | GET | public | Reels, newest first. `cursor`, `limit` (8, max 20), `tenantId` (one cafe), `exclude` (comma-separated cafe ids). Returns `{ posts, nextCursor }` |
| `/music` | GET | public | `{ tracks: [{ id, title, mood, durationSec, artist, url }] }` |
| `/saved` | GET | customer | The customer's saved posts, newest save first. `{ posts, nextCursor }` |
| `/posts/[id]/like` | POST, DELETE | customer | Like / unlike. Repeat calls are harmless. `{ liked, likeCount }` |
| `/posts/[id]/save` | POST, DELETE | customer | Save / unsave. `{ saved, saveCount }` |
| `/posts/[id]/share` | POST | public | Counts a share (once per IP and post per 10 minutes). `{ shareCount, counted }` |
| `/posts/[id]/report` | POST | customer | `{ reason, details? }`. Reason: SPAM, INAPPROPRIATE, MISLEADING, OTHER. A repeat report by the same person is ignored |
| `/cafes/[id]` | GET | public | Cafe profile: `cafe`, `rating` (average, count, distribution), 5 latest `reviews`, `myReview`, 12 post thumbnails, `postCount`, `shareUrl` |
| `/cafes/[id]/reviews` | GET | public | All published reviews, 20 a page. `{ reviews, nextCursor }` |
| `/cafes/[id]/reviews` | PUT | customer | Create or update the customer's review: `{ rating 1-5, comment? }`. Returns `{ review, rating }` |
| `/cafes/[id]/reviews` | DELETE | customer | Delete the customer's review. Returns `{ ok, rating }` |
| `/reviews/[id]/report` | POST | customer | Report a review (not your own) |
| `/owner/posts` | GET | owner | The cafe (`listed`), `rating`, `postsToday`, `postsPerDayLimit`, all its posts with counts and status |
| `/owner/posts` | POST | owner | Create: `{ caption?, media: [{ type, publicId }], musicTrackId?, productId? }`. 201 with the post |
| `/owner/posts/[id]` | PATCH | owner | `{ caption?, musicTrackId?, productId?, hidden? }` (null removes music or the item) |
| `/owner/posts/[id]` | DELETE | owner | Deletes the post, its likes, saves and reports, and its files |
| `/owner/upload` | POST | owner | `{ type: image \| video }` → upload ticket `{ uploadUrl, fields, maxBytes, maxDurationSec }` |
| `/owner/products` | GET | owner | The cafe's available menu items (up to 50, `search`) for the featured-item picker |
| `/owner/reviews` | GET | owner | All the cafe's reviews including hidden ones, with `reportedByMe` |
| `/owner/reviews/[id]/report` | POST | owner | Report a review of the owner's own cafe |

Pages use a cursor: pass the previous page's `nextCursor`; `null` means the end.

Tenant isolation: every owner route takes the cafe from the token, never from the request; another
cafe's post, review or menu item answers 404. A featured item must be on the same cafe's menu, and
is only shown while it is available.

## Data

Migration `20261225100000_discover`, additive only (five new tables, no change to existing ones).
Details in [DATABASE_CHANGELOG.md](DATABASE_CHANGELOG.md).

| Table | Holds |
|---|---|
| `DiscoverPost` | cafe, kind (PHOTO / VIDEO), caption, media (JSON list: type, publicId, URLs, size, duration), music track id, featured item, status (PUBLISHED / HIDDEN) and why hidden (OWNER / REPORTS), share and report counts |
| `DiscoverLike`, `DiscoverSave` | one row per customer and post |
| `DiscoverReview` | one per customer and cafe: rating 1-5, comment, status, report count |
| `DiscoverReport` | one per reporter and post or review: reason, details |

The database itself enforces the allowed values, lengths and the 1-5 rating (CHECK constraints).
Deleting a cafe, a customer account or a post deletes the rows that belong to it. Deleting a menu
item only clears it from posts that featured it.

## Moderation

- Three reports from different people hide a post (`hiddenReason = REPORTS`) or a review. The
  reporter's own feed drops a reported post at once.
- An owner can hide and show their own posts, but **can't show a post hidden by reports**; the app
  tells them to contact support.
- A customer who edits a review that was hidden by reports keeps it hidden; only they see it.
- There is no moderation screen yet. Support restores a post or review after checking it, in the
  database (Neon SQL editor), for example:

```sql
-- Look at what was reported
select r.reason, r.details, r."createdAt" from "DiscoverReport" r where r."postId" = '<post id>';
-- Restore the post and clear its reports
begin;
delete from "DiscoverReport" where "postId" = '<post id>';
update "DiscoverPost" set status = 'PUBLISHED', "hiddenReason" = null, "reportCount" = 0 where id = '<post id>';
commit;
-- The same for a review: "reviewId" and table "DiscoverReview" (no hiddenReason column).
```

## Privacy

Reviews show the customer's first name and last initial ("Ananya S."). Likes, saves and reviews
are deleted with the customer's account (`/api/mobile/customer/account` deletion cascades).
Reports never tell the cafe who reported. The privacy policy (section "Discover: what others can
see"), the terms (section 7) and the account-deletion page cover Discover since 2026-12-25.

## Testing locally

Never against production: the scripts refuse a Neon or non-local database.

1. A local PostgreSQL with the migrations applied, and billing-web running on it.
2. A Cloudinary stand-in: start `node scripts/qa/cloudinary-standin.cjs` (port 55440; it needs
   `ffprobe` and `ffmpeg` on PATH) and give the server
   `CLOUDINARY_URL=cloudinary://testkey:testsecret@localcloud?upload_prefix=http://127.0.0.1:55440`,
   plus `CLOUDINARY_CLOUD_NAME=localcloud`, `CLOUDINARY_API_KEY=testkey` and
   `CLOUDINARY_API_SECRET=testsecret` (those three win over `CLOUDINARY_URL`, so leaving the real
   ones from `.env` in place sends the uploads to the stand-in under the wrong account and they
   fail). It accepts signed uploads and answers the Admin API lookups and deletes. No test touches the
   real Cloudinary account.
3. `node scripts/qa/discover.cjs` runs 23 API checks (owner access, uploads and their checks, the
   feed, likes, saves, shares, reviews, reports and hiding, tenant isolation, the daily cap, and
   account deletion). It creates its own test users and removes everything it made.
4. `npm test` includes the pure Discover helpers (`tests/unit/discover.test.ts`).
5. In the app: `flutter test` (models, the reels state, owner sign-in rules), and a web build with
   `--dart-define=API_BASE_URL=http://localhost:3217/api/mobile` for a browser run.

Results of the last run: [QA_TEST_REPORT.md](QA_TEST_REPORT.md).

## Before release

- ~~Run migration `20261225100000_discover` on production.~~ Done 2026-12-25.
- ~~Add Discover to the website's privacy policy and account-deletion page (reviews, likes, saves,
  owner photos and videos), and to the Play Store Data safety form (`cafeos-app/docs/RELEASE.md`).~~
  Done 2026-12-25: privacy policy, terms (section 7) and `/delete-account`; the Data safety table
  already listed Discover. A lawyer should still review the wording.
- Decide who handles reports, and how quickly (no moderation screen yet).
- Try uploads with the real Cloudinary account once (upload limits and video processing).
- Test the app on a real Android phone: video playback, music, picking photos and videos.
