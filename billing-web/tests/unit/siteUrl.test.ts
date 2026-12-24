import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveSiteUrl } from "../../lib/marketing/seo.ts";

test("an explicit NEXT_PUBLIC_SITE_URL wins, without a trailing slash", () => {
  assert.equal(
    resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://cafeos.example/", VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" }),
    "https://cafeos.example",
  );
});

test("on Vercel, the production domain is used and gets https://", () => {
  assert.equal(resolveSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "billing.vercel.app", NEXTAUTH_URL: "http://localhost:3217" }), "https://billing.vercel.app");
});

test("then NEXTAUTH_URL, then localhost", () => {
  assert.equal(resolveSiteUrl({ NEXTAUTH_URL: "http://localhost:3217/" }), "http://localhost:3217");
  assert.equal(resolveSiteUrl({}), "http://localhost:3000");
  assert.equal(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "  " }), "http://localhost:3000");
});
