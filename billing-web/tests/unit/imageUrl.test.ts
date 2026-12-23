import { test } from "node:test";
import assert from "node:assert/strict";
import { thumbnailUrl } from "../../lib/utils/imageUrl.ts";

const BASE = "https://res.cloudinary.com/demo/image/upload/";

test("adds a width-limited auto-format transformation to a versioned Cloudinary URL", () => {
  assert.equal(
    thumbnailUrl(`${BASE}v1712345678/billing-app/latte.jpg`, 320),
    `${BASE}f_auto,q_auto,c_limit,w_320/v1712345678/billing-app/latte.jpg`
  );
});

test("works without a version segment", () => {
  assert.equal(thumbnailUrl(`${BASE}folder/a.png`, 128), `${BASE}f_auto,q_auto,c_limit,w_128/folder/a.png`);
});

test("leaves a URL that already has a transformation alone", () => {
  const url = `${BASE}w_200,c_fill/v1/a.jpg`;
  assert.equal(thumbnailUrl(url, 320), url);
});

test("leaves non-Cloudinary and empty URLs alone", () => {
  const unsplash = "https://images.unsplash.com/photo-1?w=400";
  assert.equal(thumbnailUrl(unsplash, 320), unsplash);
  assert.equal(thumbnailUrl("http://res.cloudinary.com/demo/image/upload/a.jpg", 320), "http://res.cloudinary.com/demo/image/upload/a.jpg");
  assert.equal(thumbnailUrl(null, 320), "");
  assert.equal(thumbnailUrl(undefined, 320), "");
});

test("clamps the width", () => {
  assert.equal(thumbnailUrl(`${BASE}a.jpg`, 5), `${BASE}f_auto,q_auto,c_limit,w_16/a.jpg`);
  assert.equal(thumbnailUrl(`${BASE}a.jpg`, 9999), `${BASE}f_auto,q_auto,c_limit,w_2000/a.jpg`);
});
