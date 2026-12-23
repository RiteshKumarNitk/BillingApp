import { test } from "node:test";
import assert from "node:assert/strict";
import { LEGAL_DETAILS, missingLegalDetails, operatorLine, telHref, type LegalDetails } from "../../lib/legal/site.ts";

const EMPTY: LegalDetails = {
  entityName: null,
  supportEmail: null,
  supportPhone: null,
  address: null,
  grievanceOfficer: null,
  jurisdictionCity: null,
};

test("the published contact details are set (Google Play and Razorpay check them)", () => {
  assert.ok(LEGAL_DETAILS.supportEmail?.includes("@"));
  assert.ok(LEGAL_DETAILS.supportPhone);
  assert.ok(LEGAL_DETAILS.entityName);
  assert.ok(LEGAL_DETAILS.grievanceOfficer);
  assert.equal(operatorLine(), `CafeOS, operated by ${LEGAL_DETAILS.entityName}`);
});

test("empty details are reported as missing and never replaced with invented values", () => {
  assert.equal(operatorLine(EMPTY), "CafeOS");
  assert.deepEqual(missingLegalDetails(EMPTY), ["entityName", "supportEmail", "supportPhone", "address", "grievanceOfficer"]);
  assert.deepEqual(missingLegalDetails({ ...EMPTY, entityName: "A", supportEmail: "a@b.in", supportPhone: "1", address: "x", grievanceOfficer: "A" }), []);
});

test("phone links dial the digits only", () => {
  assert.equal(telHref("+91 89468 87702"), "tel:+918946887702");
  assert.equal(telHref("(0141) 222-3344"), "tel:01412223344");
});
