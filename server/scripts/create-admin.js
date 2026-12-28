// Creates the first platform administrator, or resets an existing one's password and two-step sign-in
// (the way back in when the last admin loses their phone and recovery codes).
// Usage: npm run create-admin -- admin@example.com "Full Name"
// Prints a temporary password once; the admin must change it at first sign-in.
import { createPool } from "../src/db.js";
import { migrate } from "../src/migrate.js";
import { hashPassword, tempPassword } from "../src/security.js";

const [email, name = ""] = process.argv.slice(2);
if (!email || !/^[^@\s]+@[^@\s]+$/.test(email)) {
  console.error('Usage: npm run create-admin -- admin@example.com "Full Name"');
  process.exit(1);
}
const pool = createPool(process.env.DATABASE_URL);
try {
  await migrate(pool);
  const pw = tempPassword();
  const hash = await hashPassword(pw);
  const existing = (await pool.query("SELECT id, role FROM users WHERE lower(email) = lower($1)", [email])).rows[0];
  if (existing && existing.role !== "platform_admin") throw new Error("That email belongs to a non-admin account. Nothing was changed.");
  if (existing) {
    await pool.query(
      `UPDATE users SET password_hash = $2, must_change_password = true, disabled = false, failed_logins = 0, locked_until = NULL,
              mfa_secret = NULL, mfa_enabled_at = NULL, mfa_recovery = '{}' WHERE id = $1`,
      [existing.id, hash]);
    await pool.query("DELETE FROM sessions WHERE user_id = $1", [existing.id]);
  } else {
    await pool.query("INSERT INTO users (email, name, role, password_hash) VALUES ($1,$2,'platform_admin',$3)", [email, name, hash]);
  }
  console.log(`Platform admin ready: ${email}\nTemporary password (shown once): ${pw}`);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
