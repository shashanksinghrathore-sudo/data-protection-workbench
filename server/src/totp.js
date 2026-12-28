// Time-based one-time codes (RFC 6238: SHA-1, 6 digits, 30 seconds), as every authenticator app expects.
import crypto from "node:crypto";

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function base32(buf) {
  let bits = 0, v = 0, out = "";
  for (const b of buf) { v = (v << 8) | b; bits += 8; while (bits >= 5) { out += B32[(v >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits) out += B32[(v << (5 - bits)) & 31];
  return out;
}
export function unbase32(s) {
  let bits = 0, v = 0; const out = [];
  for (const c of s.toUpperCase().replace(/[^A-Z2-7]/g, "")) { v = (v << 5) | B32.indexOf(c); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
}
export const newSecret = () => base32(crypto.randomBytes(20));
export const stepNow = (ms = Date.now()) => Math.floor(ms / 30000);

export function code(secret, step) {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac("sha1", unbase32(secret)).update(msg).digest();
  const o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0");
}
// The matching time step, or null. Allows one step of clock drift and refuses a step already used.
export function verify(secret, given, lastStep = 0, ms = Date.now()) {
  const g = String(given).replace(/\s/g, "");
  if (!/^\d{6}$/.test(g)) return null;
  const now = stepNow(ms);
  for (const s of [now, now - 1, now + 1])
    if (s > lastStep && crypto.timingSafeEqual(Buffer.from(code(secret, s)), Buffer.from(g))) return s;
  return null;
}
export const otpauth = (secret, email) => `otpauth://totp/${encodeURIComponent("DP Workbench:" + email)}?secret=${secret}&issuer=${encodeURIComponent("DP Workbench")}`;
export const recoveryCodes = () => Array.from({ length: 10 }, () => base32(crypto.randomBytes(10)).slice(0, 16).toLowerCase().replace(/(.{4})(?=.)/g, "$1-"));
