import { test } from "node:test";
import assert from "node:assert/strict";
import { __redactForTest as redact } from "../../lib/logger.ts";

test("secrets, tokens and connection strings are redacted at any depth", () => {
  const out = redact({ user: { password: "hunter2", apiKey: "k" }, headers: { authorization: "Bearer x" }, DATABASE_URL: "postgres://u:p@h/d" }) as { user: Record<string, unknown>; headers: Record<string, unknown>; DATABASE_URL: unknown };
  assert.equal(out.user.password, "[redacted]");
  assert.equal(out.user.apiKey, "[redacted]");
  assert.equal(out.headers.authorization, "[redacted]");
  assert.equal(out.DATABASE_URL, "[redacted]");
});

test("emails and phone numbers are masked, not dropped", () => {
  const out = redact({ email: "owner@cafe.in", phone: "+91 98765 43210" }) as Record<string, unknown>;
  assert.equal(out.email, "ow***@cafe.in");
  assert.equal(out.phone, "***3210");
});

test("ordinary fields pass through", () => {
  const out = redact({ tenantId: "t1", count: 3 }) as Record<string, unknown>;
  assert.deepEqual(out, { tenantId: "t1", count: 3 });
});
