# CafeOS promo videos

Source for the CafeOS promotional videos: specs, rendering engine, capture and render pipeline, and
assets. What the videos say and why is in [PLAN.md](PLAN.md); the storyboards and voice-over scripts
are in [SCRIPTS.md](SCRIPTS.md).

## Layout

| Path | What it is |
|---|---|
| `videos/*.cjs` | One spec per video: scenes, on-screen text, screenshots, narration lines |
| `videos/brand.cjs` | Every fact the videos state about CafeOS (name, URLs, contact, app status, trial wording) |
| `engine/` | `stage.html` + `engine.js` + `engine.css`: draws any frame of a timeline at time t |
| `pipeline/make-video.cjs` | Builds a video: voice-over, timeline, subtitles, audio mix, frames, mp4 |
| `pipeline/demo-seed.cjs` | Fills a LOCAL database with fictional demo cafes, menus, sales and orders |
| `pipeline/capture-app.cjs` | Captures the customer app (Flutter web build) into `assets/screens/a-*.png` |
| `pipeline/capture-owner.cjs` | Captures the owner web app and public pages into `assets/screens/o-*.png`, `m-*.png` |
| `pipeline/illustrations.cjs` | Draws the food, cafe-cover and logo illustrations |
| `pipeline/music.cjs` | Generates the background music and sound effects |
| `pipeline/tts.py`, `transcribe.py` | Offline voice-over (Kokoro) and transcript check (faster-whisper) |
| `pipeline/export-scripts.cjs` | Regenerates SCRIPTS.md from the specs |
| `assets/` | Screens, illustrations, and the Inter font (OFL) |
| `out/` | Builds (ignored by git) |

## One-time tools

Everything runs offline once these are in place (default folder `~/.faceless-shorts`, or set
`PROMO_TOOLS`):
- `bin/ffmpeg(.exe)` and `bin/ffprobe(.exe)`, or set `FFMPEG`.
- `kokoro/kokoro-v1.0.onnx` and `kokoro/voices-v1.0.bin` (Kokoro v1.0 for kokoro-onnx).
- `venv/` with `pip install kokoro-onnx faster-whisper`, or set `PYTHON`.
- Microsoft Edge or Google Chrome (or set `BROWSER_PATH`).
- `billing-web` dependencies installed (`npm ci` in `billing-web`): the pipeline uses its `sharp`,
  `pg`, `bcryptjs`, `jiti`, `react`, `react-dom`, `lucide-react` and `qrcode.react`.

## Rebuild a video (screens already captured)

```sh
cd marketing/promo-videos
node pipeline/make-video.cjs customer-16x9 --workers 4    # out/cafeos-customer-16x9/
node pipeline/make-video.cjs owner-16x9 --stills 20,45    # still frames only, to check a layout
node pipeline/make-video.cjs owner-9x16 --to 12           # first 12 seconds only, as a preview
node pipeline/make-video.cjs platform-16x9 --no-video     # voice-over, audio and subtitles only
node pipeline/export-scripts.cjs                          # refresh SCRIPTS.md
```

The GPU renders about 3.5 times faster than software rendering; set `PROMO_GPU=0` if frames come
out wrong on a machine without a working GPU. Narration is cached in `out/vo-cache`, so only changed
lines are spoken again.

To check the voice-over says what the script says:

```sh
~/.faceless-shorts/venv/Scripts/python pipeline/transcribe.py out/cafeos-owner-16x9/cafeos-owner-16x9-voiceover.wav
```

## Recapture the screens

Only needed when the product's screens change. **Use a local database only**: `demo-seed.cjs` and
`capture-app.cjs` refuse any database that is not on localhost.

1. Start a throwaway Postgres, for example:
   `docker run -d --name cafeos-promo-pg -p 127.0.0.1:55433:5432 -e POSTGRES_PASSWORD=<choose> postgres:17-alpine`
2. In `billing-web`:
   - Point `DATABASE_URL` at it and run `npx prisma migrate deploy`.
   - Then `npm run build`.
   - Then start the server on port 3217.
   - The demo's "today" follows `DEMO_TZ` (default `Europe/London`). Set it for the seed and both
     capture scripts to a zone where it is evening when you capture, so "today" already has a full
     day of sales: `Europe/London` for a late-night capture in India, `America/Chicago` for a morning
     one. In a zone where it is just after midnight, the dashboard shows ₹0 for today.
   - Set `NEXTAUTH_URL=http://localhost:3217` and local-only secrets.
   - For the Discover posts, point uploads at the local Cloudinary stand-in, never the real account:
     `CLOUDINARY_URL=cloudinary://testkey:testsecret@localcloud?upload_prefix=http://127.0.0.1:55440`,
     and start the stand-in with `node scripts/qa/cloudinary-standin.cjs` (it needs `ffprobe` and
     `ffmpeg` on PATH, or set `FFPROBE` / `FFMPEG`).
   - Also start the server with `CLOUDINARY_CLOUD_NAME=localcloud`, `CLOUDINARY_API_KEY=testkey`
     and `CLOUDINARY_API_SECRET=testsecret`. These three win over `CLOUDINARY_URL`, so if
     `billing-web/.env` has the real ones the demo uploads fail with "unknown route", and empty
     values fail with "Uploads aren't set up".
3. Serve the demo images:
   - `node pipeline/illustrations.cjs` (once).
   - `node pipeline/serve.cjs assets 4545`.
4. Build and serve the customer app for the web:
   - In a copy of `cafeos-app`, run
     `flutter build web --release --no-web-resources-cdn --dart-define=API_BASE_URL=http://localhost:3217/api/mobile`.
   - Then `node pipeline/serve.cjs <that build/web> 4546 --spa`.
5. With the same `DATABASE_URL` set, run in order:

```sh
node pipeline/demo-seed.cjs
node pipeline/discover-demo.cjs                         # the Discover posts, likes and reviews
DEMO_MEDIA_REWRITE="https://res.cloudinary.com/localcloud/=http://127.0.0.1:55440/localcloud/" \
  node pipeline/capture-app.cjs                         # or name groups: app discover owner
PROMO_GPU=1 node pipeline/capture-owner.cjs            # or name flows: dashboard pos studio ...
```

The demo logins (local only) are printed by `demo-seed.cjs`.

- **Only demo cafes should be active.** The app lists every active cafe, so other data in the same
  database (for example the load-test dataset from `billing-web/scripts/loadtest/seed.cjs`) shows up
  as extra cafes in the home and cafe-list shots. Use a database without it, or set those cafes'
  `status` to something other than `ACTIVE` while capturing.

- **`discover-demo.cjs`** posts through the real API (owner sign-in, upload ticket, upload,
  create). It deletes the demo cafes' earlier posts first, so every run gives the same feed, and it
  makes the 9-second reel from three of the theme photos with ffmpeg.
- **`DEMO_MEDIA_REWRITE`** is needed because the app shows the pictures from
  `res.cloudinary.com/localcloud/...`: the capture browser redirects those requests to the stand-in,
  so nothing goes to the real Cloudinary.
- **The owner's new post** in the Discover capture is written but not published, so the feed stays
  the same on the next run.

## Licences of what's inside

- **Inter font:** SIL Open Font License.
- **Icons:** Lucide (ISC), rendered at build time.
- **Kokoro voice model:** Apache-2.0.
- **Illustrations, music and sound effects:** generated by this pipeline.
- **Screens:** the CafeOS product, showing fictional data.
