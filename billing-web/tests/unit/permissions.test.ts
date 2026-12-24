import { test } from "node:test";
import assert from "node:assert/strict";
import { PERMISSIONS, PERMISSION_GROUPS, permissionLabel } from "../../lib/permissions.client.ts";

test("every permission appears exactly once in the role picker groups", () => {
  const listed = PERMISSION_GROUPS.flatMap((g) => g.items.map((i) => i.key));
  assert.deepEqual([...listed].sort(), Object.keys(PERMISSIONS).sort());
  assert.equal(new Set(listed).size, listed.length);
});

test("every permission has a label and a description", () => {
  for (const item of PERMISSION_GROUPS.flatMap((g) => g.items)) {
    assert.ok(item.label.trim().length > 0, `${item.key} label`);
    assert.ok(item.description.trim().length > 0, `${item.key} description`);
  }
});

test("permissionLabel uses the plain-language label, and replaces every underscore otherwise", () => {
  assert.equal(permissionLabel("CREATE_BILL"), "Create bills");
  assert.equal(permissionLabel("SOME_NEW_THING"), "Some new thing");
});
