import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blockedLoginMessage, checkGstin, isValidUpiId, normalizeIndianMobile, trialEndingNotice, whatsappNumber,
} from "../../lib/onboarding/rules.ts";
import { passwordFingerprint, readPasswordLink, signPasswordLink } from "../../lib/auth/passwordLinkToken.ts";
import { buildSetupSteps, summarizeSetup, type SetupFacts } from "../../lib/onboarding/setupProgress.ts";

test("checkGstin: real GSTINs pass, typos in the check digit or state fail", () => {
  for (const g of ["27AAPFU0939F1ZV", "29AAGCB7383J1Z4", "07AAACR5055K1Z9", "24aaacc1206d1zm"]) {
    assert.equal(checkGstin(g).status, "valid", g);
  }
  assert.deepEqual(checkGstin("27AAPFU0939F1ZV") , { status: "valid", stateCode: "27", pan: "AAPFU0939F" });
  assert.equal(checkGstin("27AAPFU0939F1ZX").status, "invalid"); // wrong check digit
  assert.equal(checkGstin("99AAPFU0939F1ZV").status, "invalid"); // no such state
  assert.equal(checkGstin("22AAAAA0000A1Z").status, "invalid"); // too short
  assert.equal(checkGstin("").status, "missing");
  assert.equal(checkGstin(null).status, "missing");
});

test("normalizeIndianMobile accepts the usual ways people type a mobile", () => {
  for (const raw of ["9876543210", "+91 98765 43210", "+919876543210", "919876543210", "098765-43210", "(98765) 43210"]) {
    assert.equal(normalizeIndianMobile(raw), "+919876543210", raw);
  }
  assert.equal(normalizeIndianMobile("12345"), null);
  assert.equal(normalizeIndianMobile("5876543210"), null); // mobiles start 6-9
  assert.equal(whatsappNumber("98765 43210"), "919876543210");
  assert.equal(whatsappNumber("0141 222 3333x"), null);
});

test("isValidUpiId", () => {
  assert.equal(isValidUpiId("saffronsips@okaxis"), true);
  assert.equal(isValidUpiId("9876543210@ybl"), true);
  assert.equal(isValidUpiId("not a upi"), false);
  assert.equal(isValidUpiId("@okaxis"), false);
});

test("blockedLoginMessage says why, and includes a rejection reason", () => {
  assert.match(blockedLoginMessage("PENDING"), /being reviewed/);
  assert.match(blockedLoginMessage("REJECTED", { reason: "GSTIN does not match." }), /wasn't approved: GSTIN does not match\./);
  assert.match(blockedLoginMessage("INACTIVE", { supportContact: "help@x.com" }), /paused.*help@x\.com/);
});

test("trialEndingNotice: only a trial within 7 days", () => {
  const now = new Date("2026-12-25T10:00:00Z");
  const end = (days: number) => new Date(now.getTime() + days * 86400000);
  assert.deepEqual(trialEndingNotice({ status: "TRIAL", endDate: end(3) }, now), { daysLeft: 3, endsAt: end(3) });
  assert.equal(trialEndingNotice({ status: "TRIAL", endDate: end(10) }, now), null);
  assert.equal(trialEndingNotice({ status: "ACTIVE", endDate: end(2) }, now), null);
  assert.equal(trialEndingNotice({ status: "TRIAL", endDate: end(-1) }, now), null);
  assert.equal(trialEndingNotice(null, now), null);
});

const SECRET = "test-secret-for-links";
const HASH = "$2a$10$abcdefghijklmnopqrstuv";

test("password links: round trip, purpose and expiry", () => {
  const now = Date.UTC(2026, 11, 25, 10, 0);
  const token = signPasswordLink({ userId: "u1", purpose: "invite", passwordHash: HASH, now }, SECRET);
  const ok = readPasswordLink(token, SECRET, now + 1000);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.userId, "u1");
    assert.equal(ok.purpose, "invite");
    assert.equal(ok.fingerprint, passwordFingerprint(HASH));
    assert.equal(ok.expiresAt.getTime(), now + 7 * 24 * 3600 * 1000);
  }
  const reset = signPasswordLink({ userId: "u1", purpose: "reset", passwordHash: HASH, now }, SECRET);
  assert.deepEqual(readPasswordLink(reset, SECRET, now + 25 * 3600 * 1000), { ok: false, reason: "expired" });
});

test("password links: tampering, other secrets and junk are refused", () => {
  const token = signPasswordLink({ userId: "u1", purpose: "reset", passwordHash: HASH }, SECRET);
  const [body, sig] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url").toString()), uid: "admin" })).toString("base64url");
  assert.deepEqual(readPasswordLink(`${forged}.${sig}`, SECRET), { ok: false, reason: "signature" });
  assert.deepEqual(readPasswordLink(token, "another-secret"), { ok: false, reason: "signature" });
  for (const junk of ["", "abc", "a.b.c", null, 42, "x".repeat(700)]) {
    assert.equal(readPasswordLink(junk, SECRET).ok, false);
  }
});

test("password links: setting a new password changes the fingerprint (single use)", () => {
  assert.notEqual(passwordFingerprint(HASH), passwordFingerprint(HASH + "x"));
});

const empty: SetupFacts = { hasPhone: false, hasAddress: false, hasUpi: false, productCount: 0, tableCount: 0, staffCount: 0, websitePublished: false, billCount: 0, discoverPostCount: 0 };

test("setup checklist: progress counts required steps only", () => {
  const start = summarizeSetup(buildSetupSteps(empty));
  assert.equal(start.total, 6);
  assert.equal(start.done, 0);
  assert.equal(start.next?.id, "details");
  assert.equal(start.complete, false);

  const someMenu = summarizeSetup(buildSetupSteps({ ...empty, hasPhone: true, hasAddress: true, productCount: 4 }));
  assert.equal(someMenu.done, 1);
  assert.equal(someMenu.next?.id, "bill");

  const allRequired = { ...empty, hasPhone: true, hasAddress: true, hasUpi: true, productCount: 5, tableCount: 1, websitePublished: true, billCount: 1 };
  const done = summarizeSetup(buildSetupSteps(allRequired));
  assert.equal(done.complete, true);
  assert.equal(done.percent, 100);
  // Optional steps (staff, Discover) still listed as missing, but don't block completion.
  assert.deepEqual(done.missing.map((s) => s.id), ["staff", "discover"]);
});
