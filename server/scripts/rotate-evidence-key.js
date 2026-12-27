// Re-wraps every evidence file's data key with the current EVIDENCE_KEY, after a key change.
// 1. Set EVIDENCE_KEY to the new key and EVIDENCE_KEYS_PREVIOUS to the old one (comma-separated if several); restart the app.
// 2. Run: npm run rotate-evidence-key
// 3. When it reports no failures, remove EVIDENCE_KEYS_PREVIOUS and restart. Re-encrypts two-step sign-in keys too
//    when they are derived from EVIDENCE_KEY.
import { loadConfig } from "../src/config.js";
import { createPool } from "../src/db.js";
import { createSecretBox } from "../src/secretbox.js";
import { createStorage } from "../src/storage.js";

const cfg = loadConfig();
const pool = createPool(cfg.databaseUrl);
let ok = 0, failed = 0;
try {
  if (cfg.evidence.dir && cfg.evidence.key) {
    const storage = createStorage({ dir: cfg.evidence.dir, masterKey: cfg.evidence.key, previousKeys: cfg.evidence.previousKeys });
    for (const f of (await pool.query("SELECT id, storage_key FROM evidence_files WHERE deleted_at IS NULL")).rows) {
      try { if (await storage.rewrap(f.storage_key)) ok++; } catch (e) { failed++; console.error("Not re-wrapped:", f.id, e.message); }
    }
  }
  const box = createSecretBox(cfg.secretKeys);
  if (box) for (const u of (await pool.query("SELECT id, mfa_secret FROM users WHERE mfa_secret IS NOT NULL")).rows) {
    try { await pool.query("UPDATE users SET mfa_secret = $2 WHERE id = $1 AND mfa_secret = $3", [u.id, box.seal(box.open(u.mfa_secret)), u.mfa_secret]); }
    catch (e) { failed++; console.error("Sign-in key not re-encrypted for user", u.id, e.message); }
  }
  console.log(`Re-wrapped ${ok} files; ${failed} failures.`);
  if (failed) process.exitCode = 1;
} finally { await pool.end(); }
