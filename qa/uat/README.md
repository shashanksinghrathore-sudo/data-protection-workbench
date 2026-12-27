# User acceptance test scripts

Scripted browser tests behind `docs/LEGAL_REVIEW_AND_UAT.md`. They drive the hosted Workbench as a platform admin, a consultant, a client admin, a client user and a user of a second client, using Playwright and Chromium. Every request that leaves the machine is blocked.

Run them against a **disposable** deployment: the scripts create organisations and users, and change passwords.

1. Start PostgreSQL. Create an empty database, then start the server on port 8091 with these settings: `DATA_REGION=SA`, `COOKIE_SECURE=false`, `EVIDENCE_DIR` and `EVIDENCE_KEY`.
2. Create the first admin, and keep the output in a file only you can read:

   ```bash
   npm run -s create-admin -- uat-admin@intellect.test "UAT Admin" > /var/tmp/uat-admin.txt
   ```

3. Run the full test with an output folder inside this folder. `policy.pdf` (a one-line test file) must stay next to the scripts:

   ```bash
   node qa/uat/uat.js qa/uat/out
   ```

4. Run the breach-pack test (it signs in as the client admin that `uat.js` created):

   ```bash
   node qa/uat/breach-test.js qa/uat/out-breach
   ```

Results are written to `uat-results.json` and `breach-results.json`, with the exported files and screenshots alongside. The output folders are not committed.
