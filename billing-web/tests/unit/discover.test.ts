import { test } from "node:test";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { reviewerName, encodeCursor, decodeCursor, beforeCursor, clampLimit } from "../../lib/discover/format.ts";
import { createPostSchema, reviewSchema, reportSchema, updatePostSchema, postKindFor, firstIssue } from "../../lib/discover/validation.ts";
import { isOwnDiscoverPublicId, parseStoredMedia } from "../../lib/discover/media.ts";
import { MUSIC_TRACKS, getMusicTrack, toPublicTrack } from "../../lib/discover/music.ts";
import { DISCOVER_LIMITS } from "../../lib/discover/constants.ts";

const TENANT = "3f6c2a1e-0b7d-4c1a-9e2f-5a6b7c8d9e0f";

test("reviewer names show a first name and last initial only", () => {
  assert.equal(reviewerName("Ananya Sharma"), "Ananya S.");
  assert.equal(reviewerName("  rohit   kumar  verma "), "rohit V.");
  assert.equal(reviewerName("Priya"), "Priya");
  assert.equal(reviewerName(""), "CafeOS customer");
  assert.equal(reviewerName(null), "CafeOS customer");
});

test("cursors round-trip and reject junk", () => {
  const at = new Date("2026-12-24T10:00:00.000Z");
  const c = encodeCursor(at, "post-1");
  assert.deepEqual(decodeCursor(c), { createdAt: at, id: "post-1" });
  assert.equal(decodeCursor(null), null);
  assert.equal(decodeCursor("not-a-cursor"), null);
  assert.equal(decodeCursor("x".repeat(500)), null);
  assert.deepEqual(beforeCursor(null), {});
  assert.deepEqual(beforeCursor({ createdAt: at, id: "p" }), { OR: [{ createdAt: { lt: at } }, { createdAt: at, id: { lt: "p" } }] });
});

test("page sizes are clamped", () => {
  assert.equal(clampLimit(null, 8, 20), 8);
  assert.equal(clampLimit("abc", 8, 20), 8);
  assert.equal(clampLimit("0", 8, 20), 1);
  assert.equal(clampLimit("500", 8, 20), 20);
  assert.equal(clampLimit("12", 8, 20), 12);
});

test("a post is 1-10 photos or exactly one video", () => {
  assert.deepEqual(postKindFor([{ type: "image" }, { type: "image" }]), { kind: "PHOTO" });
  assert.deepEqual(postKindFor([{ type: "video" }]), { kind: "VIDEO" });
  assert.ok("error" in postKindFor([{ type: "video" }, { type: "image" }]));
  assert.ok("error" in postKindFor([{ type: "video" }, { type: "video" }]));
  const tooMany = Array.from({ length: DISCOVER_LIMITS.photosPerPostMax + 1 }, () => ({ type: "image", publicId: "a" }));
  assert.equal(createPostSchema.safeParse({ media: tooMany }).success, false);
  assert.equal(createPostSchema.safeParse({ media: [] }).success, false);
});

test("captions are trimmed and capped", () => {
  const ok = createPostSchema.parse({ caption: "  Fresh brew  ", media: [{ type: "image", publicId: "x" }] });
  assert.equal(ok.caption, "Fresh brew");
  assert.equal(createPostSchema.parse({ media: [{ type: "image", publicId: "x" }] }).caption, "");
  const long = createPostSchema.safeParse({ caption: "a".repeat(DISCOVER_LIMITS.captionMax + 1), media: [{ type: "image", publicId: "x" }] });
  assert.equal(long.success, false);
  if (!long.success) assert.match(firstIssue(long.error), /up to 2200 characters/);
  assert.equal(updatePostSchema.parse({ hidden: true }).hidden, true);
});

test("reviews need 1-5 whole stars; blank comments become null", () => {
  assert.deepEqual(reviewSchema.parse({ rating: 5, comment: "  Great coffee " }), { rating: 5, comment: "Great coffee" });
  assert.deepEqual(reviewSchema.parse({ rating: 3, comment: "   " }), { rating: 3, comment: null });
  assert.deepEqual(reviewSchema.parse({ rating: 4 }), { rating: 4, comment: null });
  for (const rating of [0, 6, 4.5, "5"]) assert.equal(reviewSchema.safeParse({ rating }).success, false, `rating ${rating}`);
  const long = reviewSchema.safeParse({ rating: 4, comment: "a".repeat(DISCOVER_LIMITS.reviewCommentMax + 1) });
  assert.equal(long.success, false);
  if (!long.success) assert.match(firstIssue(long.error), /up to 1000 characters/);
});

test("reports need a known reason", () => {
  assert.equal(reportSchema.safeParse({ reason: "SPAM" }).success, true);
  const bad = reportSchema.safeParse({ reason: "BORING" });
  assert.equal(bad.success, false);
  if (!bad.success) assert.equal(firstIssue(bad.error), "Choose a reason.");
});

test("uploads must be in the cafe's own Discover folder", () => {
  assert.equal(isOwnDiscoverPublicId(TENANT, `discover/${TENANT}/abc123XYZ_-`), true);
  assert.equal(isOwnDiscoverPublicId(TENANT, `discover/other-tenant/abc123`), false);
  assert.equal(isOwnDiscoverPublicId(TENANT, `discover/${TENANT}/../x`), false);
  assert.equal(isOwnDiscoverPublicId(TENANT, `discover/${TENANT}/a/b`), false);
  assert.equal(isOwnDiscoverPublicId(TENANT, `billing_app_uploads/${TENANT}/abc`), false);
  assert.equal(isOwnDiscoverPublicId(TENANT, `discover/${TENANT}/`), false);
});

test("stored media is read defensively", () => {
  const media = parseStoredMedia([
    { type: "image", publicId: "p1", url: "https://x/1.jpg", width: 1080, height: 1350 },
    { type: "audio", publicId: "p2", url: "https://x/2.mp3" },
    { type: "video", publicId: "p3", url: "https://x/3.mp4", posterUrl: "https://x/3.jpg", thumbUrl: "https://x/3t.jpg", durationSec: 12.4 },
    null,
    "junk",
  ]);
  assert.equal(media.length, 2);
  assert.equal(media[0].thumbUrl, "https://x/1.jpg");
  assert.equal(media[0].durationSec, null);
  assert.equal(media[1].durationSec, 12.4);
  assert.deepEqual(parseStoredMedia({ not: "an array" }), []);
});

test("music catalog: unique ids, files under /discover/music", () => {
  assert.equal(new Set(MUSIC_TRACKS.map((t) => t.id)).size, MUSIC_TRACKS.length);
  assert.equal(getMusicTrack("nope"), null);
  assert.equal(getMusicTrack(null), null);
  const t = toPublicTrack(MUSIC_TRACKS[0], "https://example.com");
  assert.equal(t.url, `https://example.com/discover/music/${MUSIC_TRACKS[0].id}.m4a`);
  for (const track of MUSIC_TRACKS) assert.ok(existsSync(`public/discover/music/${track.id}.m4a`), `missing ${track.id}.m4a`);
});
