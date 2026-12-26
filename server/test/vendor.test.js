// The bundled third-party libraries match their manifest, and nothing loads from another origin.
import assert from "node:assert/strict";
import { test } from "node:test";
import { verifyVendor } from "../scripts/verify-vendor.js";

test("web/vendor matches its manifest and the workbench uses no third-party origins", () => {
  assert.deepEqual(verifyVendor(), []);
});
