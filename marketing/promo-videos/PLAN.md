# CafeOS promo videos: plan

Five videos promote CafeOS to the two sides of the platform: people who go to cafes (download the
app) and cafe owners (register the cafe). A fifth, longer video introduces the whole platform for
meetings with owners, partners and investors.

The full scene-by-scene storyboards and voice-over scripts are in [SCRIPTS.md](SCRIPTS.md), generated
from the video specs in `videos/`. How to rebuild everything is in [README.md](README.md).

## Deliverables

| Video | Audience | Format | Length | Output folder |
|---|---|---|---|---|
| A. Customer promo | Cafe-goers | 16:9, 1920×1080 | 1:50 | `out/cafeos-customer-16x9/` |
| A. Customer reel | Cafe-goers | 9:16, 1080×1920 | 0:45 | `out/cafeos-customer-9x16/` |
| B. Owner promo | Cafe owners | 16:9, 1920×1080 | 3:44 | `out/cafeos-owner-16x9/` |
| B. Owner reel | Cafe owners | 9:16, 1080×1920 | 0:59 | `out/cafeos-owner-9x16/` |
| C. Platform introduction | Owners, partners, investors | 16:9, 1920×1080 | 4:30 | `out/cafeos-platform-16x9/` |

Each output folder holds:
- `<id>.mp4`: the finished video (H.264, AAC 192 kbps, loudness −16 LUFS, captions burned in).
- `<id>.srt` and `<id>.vtt`: subtitles, for platforms that show their own captions.
- `<id>-voiceover.wav`: the voice-over alone.
- `<id>-music-and-effects.wav`: the music and sound effects alone.
- `<id>-mix.wav`: the final audio mix.
- `timeline.json`: every scene and line with its time.

The editable project is this folder: the specs in `videos/`, the rendering engine in `engine/`, the
pipeline in `pipeline/`, and the screens, illustrations and font in `assets/`. The videos and audio
are not in git (`out/` is ignored); rebuild them with the commands in README.md.

## Feature inventory

Only features that exist and were seen working are promoted. Every screen in the videos is a real
capture of the current code (customer app: Flutter web build; owner app: the Next.js web app),
running on a local database with fictional demo data.

### Customer app (Video A, and the customer parts of C)

| Feature | Seen in | In the videos |
|---|---|---|
| Find cafes: home with popular cafes and favourites, nearby list with distance, search | `a-home`, `a-cafes`, `a-search` | Yes |
| Discover (cafe reels): photos and videos posted by the cafes, with music; like (double-tap), save, share; ratings and reviews; cafe profile; View menu and Order now | `a-discover*` | Yes |
| Cafe page: hours, address, about, offers, gallery | `a-cafe`, `a-cafe-2` | Yes |
| Menu: photos, prices, sizes, veg markers, discount tags | `a-menu`, `a-menu-coffee` | Yes |
| Item sheet: size, add-ons, quantity; cart; checkout (takeaway, or dine-in from a table QR) | `a-item`, `a-cart`, `a-checkout` | Yes |
| Pay at the cafe (there is no in-app payment) | `a-success` | Yes, stated plainly |
| Order tracking: placed, accepted, preparing, ready, completed; reorder | `a-order`, `a-orders` | Yes |
| In-app notifications of order updates | `a-notifications` | Yes ("in your notifications", not push) |
| Favourite cafes, loyalty points per cafe (1 point per ₹100), profile | `a-favorites`, `a-loyalty`, `a-profile` | Yes |

The Discover screens use 7 demo posts made by `pipeline/discover-demo.cjs` from the theme photos in
`billing-web/public/themes/media` (Unsplash, credited in `billing-web/docs/DEMO_SHOWCASE_GUIDE.md`).

### Cafe owner web app (Video B, and the owner parts of C)

| Feature | Seen in | In the videos |
|---|---|---|
| POS billing: menu grid, sizes and add-ons, GST, discount %, customer mobile, cash/card/UPI | `o-pos-*` | Yes |
| Hold a bill and resume it (Held Orders) | `o-pos-held` | Yes |
| Transaction history and printable invoice | `o-transactions`, `o-invoice` | Yes |
| Menu management with inventory modes (inventory managed, always available) | `o-products`, `o-product-edit` | Yes |
| Bulk inventory updates | `o-inventory` | Yes |
| Low-stock filter and dashboard alert | `o-lowstock`, `o-dashboard` | Yes |
| Order requests: accept, hold, reject; kitchen queue new → preparing → ready | `o-orders`, `o-kitchen` | Yes |
| Customers: list, profile with order history, loyalty points, CSV export | `o-customers`, `o-customer` | Yes |
| Team members and roles with permissions (create bill, view profit, …) | `o-users`, `o-roles`, `o-role-new` | Yes |
| Dashboard, expenses, profit and loss, GST, peak hours, payments, top categories and customers, CSV exports | `o-dashboard`, `o-expenses`, `o-reports*` | Yes |
| Website Studio: six themes, brand colours, fonts and logo with a live preview, homepage sections, draft then publish; public cafe website and online menu | `o-studio*`, `o-themes*`, `o-site*`, `m-site`, `m-shop*` | Yes |
| Discover posts, from the app: photos or a video, caption, music, featured item; the cafe's posts with likes, saves and shares | `a-owner-posts`, `a-owner-editor` | Yes |
| Tables with a QR code each; QR orders arrive with the table number | `o-tables`, `o-orders` | Yes |
| Registration, then review and activation by the CafeOS team | `o-register` | Yes, as "we review and activate it" |
| Discounts and coupons | `o-discounts` | Captured, not featured |

Completing an online order records the sale, deducts stock and credits loyalty points
(`app/api/tenant/orders/[id]/route.ts`), which backs the "how an order flows" scene in Video C.

### Not promoted, on purpose

- **Automatic daily stock refill (AUTO_REFILL):** the code exists, but its scheduled job is not set up
  in production yet (see `billing-web/docs/PRODUCTION_READINESS.md`).
- **Trial length:** the website says 90 days, but the real length comes from each plan's settings and
  could not be checked against production. The videos say "free trial, no credit card needed".
- **Push notifications:** the app shows updates in its notifications screen; there are no push
  notifications, so the videos never say "we'll notify you".
- **Online payment in the app:** there is none; customers pay at the cafe.
- **Map view:** it exists, but its map tiles don't draw in the headless capture, so it isn't shown.
- **Delivery:** the POS has a Delivery order type, but the customer app has no delivery flow.
- **Discover is not live yet.** It is built and tested, but it reaches customers only after it is
  merged, its database migration runs on production, and the new app version is on Google Play (see
  "Before publishing").
- **Store links and store QR codes:** the app isn't on Google Play yet. The videos say "Coming soon to
  Android". `videos/brand.cjs` has a switch for when it is live.

## Audience analysis

**Cafe-goers (Video A).** Mostly 18 to 35, mobile-first, in Indian cities; they choose cafes for the
mood and the food, and dislike queues and guessing what's on the menu. What matters: finding a cafe
nearby, seeing real menus and prices, ordering without waiting, knowing when it's ready, and
rewards for coming back. Where: Instagram Reels, YouTube Shorts, Facebook Reels (the 9:16 cut), and
YouTube or the website (16:9). Ask: get the app (now "coming soon to Android").

**Cafe owners (Video B).** Owners and managers of independent cafes, coffee shops and small chains;
busy, cost-conscious, often running billing on paper or separate tools. What matters: fast, correct
GST bills; knowing stock; handling online and table orders without chaos; controlling what staff can
do; knowing the real profit. Doubts: is it hard to set up, will staff cope, what does it cost. Ask:
register the cafe (QR code to the sign-up page), or call or email.

**Partners and investors (Video C).** Want the why, how the two sides connect, how an order flows,
and how a cafe joins. Shown in meetings, so it is slower, explains more, and closes with both asks.

## Concepts

- **A. "Your favourite cafes, one tap away."** Warm and inviting: an illustrated cafe counter, then the
  real app in a phone, following one order from discovery to loyalty points. Bright music.
- **B. "Running a cafe should be easier."** Problem first (six everyday pains), then CafeOS as the
  answer, module by module, on the real web app in a browser frame with zooms and a phone for the
  customer side. Dark, businesslike look; steady music; ends with "Take your cafe to the next
  level" and a QR code to register.
- **C. "The connected platform for cafes."** Presentation style: why we built it, the problems, how
  it fits together, what each side gets, live screens, how an order flows, what makes it reliable,
  how a cafe joins. Calm music.

The vertical reels are shorter cuts with the same claims, bigger type, zoomed screens, and captions
kept clear of the Reels/Shorts buttons.

## Production approach and limits

- **Real screens.** Captured from the current code with scripts (`pipeline/capture-*.cjs`) against a
  local database filled by `pipeline/demo-seed.cjs`. All names, phone numbers and figures are
  fictional sample data, and every video says so in its closing small print.
- **Visuals.** Cafe scenes, food and logos are flat illustrations drawn in code
  (`pipeline/illustrations.cjs`). There is no live-action footage, no stock photos and no people on
  camera. That keeps everything free to use, but it is less cinematic than filmed footage. If you
  want filmed scenes later, the engine can take video clips as a new scene type.
- **Voice.** An offline neural voice (Kokoro v1.0, Apache-2.0), US English, one voice across all
  videos. It is clear and natural, but a professional Indian-English voice artist would suit the
  audience better; replace the WAVs, keeping `timeline.json` timings, or change `voice` in a spec.
- **Music and effects.** Generated by `pipeline/music.cjs`, so there is nothing to license.
- **Subtitles.** Burned in, plus SRT and VTT files.
- **Duration.** Each video is as long as its script needs. Rendering happens frame by frame in
  parallel workers, then the parts are joined, so there is no clip-length limit.

## Product fixes made while producing the videos

Capturing every screen end to end found real bugs, which were fixed in the product (not hidden in
the video). They are listed in `billing-web/docs/CHANGELOG.md` and `billing-web/docs/BUG_REPORT.md`.
- **Owner app low-stock alerts** counted always-available and sized items (whose own stock stays 0)
  as critical. The dashboard showed 7 alerts where 1 was real.
- **Public shop on phones:** the category tabs covered the search box, tapping a tab didn't scroll,
  and the active tab never changed.
- **Dashboard:** rupee figures were clipped on laptop screens.
- **Customer app, after a restart:** Profile said "browsing as a guest" for signed-in customers.
- **Customer app:** "Total Paid" appeared on the order-placed screen although nothing is paid in the
  app.
- **Discover, in the app (2026-12-25 update):** the owner's Likes card was captioned "on posts
  below", which was cut off on phones; it now says "in total".
- **Customer app, earlier in this work:**
  - Always-available items showed as out of stock.
  - Checkout crashed on the web build.
  - Rupee amounts were grouped wrongly (₹1,0777).
  - Tables showed as "Table Table 2".

## Checks done

Run on the final renders of 2026-12-25 (re-recorded with Discover and Website Studio).

| Video | Length | Picture | Loudness | Narration vs script (Whisper) |
|---|---|---|---|---|
| Customer promo | 1:50.5 | 1920×1080, 30 fps, H.264 | −16.0 LUFS | 0.975 |
| Customer reel | 0:45.4 | 1080×1920, 30 fps, H.264 | −16.0 LUFS | 0.990 |
| Owner promo | 3:43.7 | 1920×1080, 30 fps, H.264 | −16.0 LUFS | 0.996 |
| Owner reel | 0:59.3 | 1080×1920, 30 fps, H.264 | −16.0 LUFS | 1.000 |
| Platform introduction | 4:29.7 | 1920×1080, 30 fps, H.264 | −16.0 LUFS | 0.985 |

- Picture: one frame from the middle of every scene, plus the frames either side of each point
  where the four parallel render workers join, reviewed as contact sheets. Before rendering, stills
  at every zoom and tap were checked against the new screens.
- Narration: every difference was a spelling variant (favourite/favorite, colours/colors), a
  homophone (real/reel), "CafeOS" heard as "cafe OS" (the intended pronunciation), or a
  transcription slip. The three that could have mattered ("Updates arrive…", "Discover cafes…",
  "Accept, hold or reject…") were re-checked on the clean voice track with a larger model and are
  said correctly.
- Demo data: the dashboard was recorded in the evening of the demo day (`DEMO_TZ=America/Chicago`),
  so "today" shows a full day of sales.
- Not checked by a person: the videos haven't been watched in full by someone at real speed, and
  the sound hasn't been listened to (see "Before publishing").

## Before publishing

1. Watch each video in full.
2. **Don't post the videos before Discover is live.** All five show it: it must be merged, its
   migration run on production, and the app with Discover released. Until then, cut the Discover
   scenes or wait.
3. Confirm the trial wording with the current plans (`videos/brand.cjs`, `trial`).
4. When the app is on Google Play:
   - Set `appStatus: "live"` and `appStoreUrl` in `videos/brand.cjs`.
   - Change the customer CTA to use a QR code.
   - Re-render.
5. If CafeOS moves to its own domain, update `website`, `websiteShort` and `registerUrl` in
   `videos/brand.cjs` and re-render (the URL appears in browser frames and on the CTA).
