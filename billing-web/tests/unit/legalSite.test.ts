import { test } from "node:test";
import assert from "node:assert/strict";
import { getLegalDetails, missingLegalDetails, operatorLine } from "../../lib/legal/site.ts";

const KEYS = ["LEGAL_ENTITY_NAME", "SUPPORT_EMAIL", "SUPPORT_PHONE", "BUSINESS_ADDRESS", "GRIEVANCE_OFFICER_NAME", "LEGAL_JURISDICTION_CITY"];

function withEnv(values: Record<string, string | undefined>, fn: () => void) {
  const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
  try {
    for (const k of KEYS) delete process.env[k];
    for (const [k, v] of Object.entries(values)) if (v !== undefined) process.env[k] = v;
    fn();
  } finally {
    for (const k of KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
}

test("unset or blank business details come back as null, never as an invented value", () => {
  withEnv({ SUPPORT_EMAIL: "   " }, () => {
    const d = getLegalDetails();
    assert.equal(d.entityName, null);
    assert.equal(d.supportEmail, null);
    assert.equal(operatorLine(d), "CafeOS");
    assert.deepEqual(missingLegalDetails(d), ["LEGAL_ENTITY_NAME", "SUPPORT_EMAIL", "SUPPORT_PHONE", "BUSINESS_ADDRESS", "GRIEVANCE_OFFICER_NAME"]);
  });
});

test("configured details are trimmed and name the operator", () => {
  withEnv(
    {
      LEGAL_ENTITY_NAME: " Example Foods Pvt. Ltd. ",
      SUPPORT_EMAIL: "help@example.in",
      SUPPORT_PHONE: "+91 90000 00000",
      BUSINESS_ADDRESS: "1 MG Road, Jaipur",
      GRIEVANCE_OFFICER_NAME: "A. Officer",
    },
    () => {
      const d = getLegalDetails();
      assert.equal(d.entityName, "Example Foods Pvt. Ltd.");
      assert.equal(operatorLine(d), "CafeOS, operated by Example Foods Pvt. Ltd.");
      assert.deepEqual(missingLegalDetails(d), []);
      assert.equal(d.jurisdictionCity, null);
    },
  );
});
