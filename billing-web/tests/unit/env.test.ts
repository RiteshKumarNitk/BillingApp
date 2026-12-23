import { test } from "node:test";
import assert from "node:assert/strict";
import { validateProductionEnv } from "../../lib/env.ts";

const strong = (c: string) => c.repeat(40);
const base = {
  DATABASE_URL: "postgresql://u:p@host/db",
  NEXTAUTH_URL: "https://app.example.org",
  NEXTAUTH_SECRET: strong("a"),
  JWT_SECRET: strong("b"),
  CRON_SECRET: strong("c"),
};

test("a complete, strong configuration passes", () => {
  assert.deepEqual(validateProductionEnv(base as NodeJS.ProcessEnv), []);
});

test("missing, short and placeholder secrets are all reported", () => {
  const problems = validateProductionEnv({ ...base, NEXTAUTH_SECRET: "short", JWT_SECRET: "change-in-production-please-xxxxxxxxxxxxxx", CRON_SECRET: "" } as NodeJS.ProcessEnv);
  const names = problems.map((p) => p.name).sort();
  assert.deepEqual(names, ["CRON_SECRET", "JWT_SECRET", "NEXTAUTH_SECRET"]);
});

test("the session and bearer-token secrets must differ", () => {
  const problems = validateProductionEnv({ ...base, JWT_SECRET: base.NEXTAUTH_SECRET } as NodeJS.ProcessEnv);
  assert.ok(problems.some((p) => p.name === "JWT_SECRET" && /differ/.test(p.problem)));
});

test("real Razorpay keys require a webhook secret", () => {
  const problems = validateProductionEnv({ ...base, RAZORPAY_KEY_ID: "rzp_live_abc123", RAZORPAY_KEY_SECRET: "k" } as NodeJS.ProcessEnv);
  assert.ok(problems.some((p) => p.name === "RAZORPAY_WEBHOOK_SECRET"));
});
