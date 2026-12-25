import { test } from "node:test";
import assert from "node:assert/strict";
import {
  auditMarker, cleanNote, keepUpdate, moderationState, parseAuditMarker, removeUpdate, splitReports, summarizeReasons,
} from "../../lib/discover/moderationView.ts";

const at = (min: number) => new Date(Date.UTC(2026, 11, 25, 10, min));

test("splitReports: the newest reportCount reports are the ones waiting", () => {
  const reports = [
    { id: "a", reason: "SPAM", createdAt: at(1) },
    { id: "c", reason: "OTHER", createdAt: at(30) },
    { id: "b", reason: "SPAM", createdAt: at(10) },
  ];
  const { pending, earlier } = splitReports(reports, 2);
  assert.deepEqual(pending.map((r) => r.id), ["c", "b"]);
  assert.deepEqual(earlier.map((r) => r.id), ["a"]);
  assert.equal(splitReports(reports, 0).pending.length, 0);
  assert.equal(splitReports(reports, 9).pending.length, 3, "a count above the rows left (a reporter deleted their account) takes them all");
});

test("summarizeReasons: most common first, then the fixed reason order", () => {
  assert.equal(summarizeReasons([{ reason: "OTHER" }, { reason: "SPAM" }, { reason: "INAPPROPRIATE" }, { reason: "SPAM" }]), "Spam ×2 · Inappropriate · Other");
  assert.equal(summarizeReasons([]), "");
});

test("audit marker round trip", () => {
  const id = "3f2b8c1e-9d4a-4c7e-8b1f-2a6d5e4c3b2a";
  assert.deepEqual(parseAuditMarker(`Removed Discover post ${auditMarker("post", id)} of "Cafe"`), { kind: "post", id });
  assert.equal(parseAuditMarker("Subscription cancelled"), null);
});

test("cleanNote trims, empties to null and limits length", () => {
  assert.equal(cleanNote("  spam   link \n"), "spam link");
  assert.equal(cleanNote("   "), null);
  assert.equal(cleanNote(undefined), null);
  assert.throws(() => cleanNote("x".repeat(501)));
});

test("moderationState reads the stored fields", () => {
  assert.equal(moderationState("post", { status: "HIDDEN", hiddenReason: "REPORTS", reportCount: 3 }), "HIDDEN_BY_REPORTS");
  assert.equal(moderationState("post", { status: "HIDDEN", hiddenReason: "REPORTS", reportCount: 0 }), "REMOVED");
  assert.equal(moderationState("post", { status: "HIDDEN", hiddenReason: "OWNER", reportCount: 2 }), "HIDDEN_BY_CAFE");
  assert.equal(moderationState("post", { status: "PUBLISHED", hiddenReason: null, reportCount: 1 }), "REPORTED_VISIBLE");
  assert.equal(moderationState("review", { status: "HIDDEN", reportCount: 0 }), "REMOVED");
  assert.equal(moderationState("review", { status: "PUBLISHED", reportCount: 0 }), "VISIBLE");
});

test("Keep shows a post hidden by reports again, but not one the cafe hid itself", () => {
  assert.deepEqual(keepUpdate("post", { status: "HIDDEN", hiddenReason: "REPORTS" }), { status: "PUBLISHED", hiddenReason: null, reportCount: 0 });
  assert.deepEqual(keepUpdate("post", { status: "HIDDEN", hiddenReason: "OWNER" }), { reportCount: 0 });
  assert.deepEqual(keepUpdate("review", { status: "HIDDEN" }), { status: "PUBLISHED", reportCount: 0 });
});

test("Remove stays within the values the database allows", () => {
  // DiscoverPost_hiddenReason_check allows only OWNER and REPORTS (migration 20261225100000_discover).
  assert.deepEqual(removeUpdate("post"), { status: "HIDDEN", hiddenReason: "REPORTS", reportCount: 0 });
  assert.deepEqual(removeUpdate("review"), { status: "HIDDEN", reportCount: 0 });
  assert.equal(moderationState("post", { ...removeUpdate("post") }), "REMOVED");
});
