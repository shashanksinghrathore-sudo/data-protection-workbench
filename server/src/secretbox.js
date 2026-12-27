// Encrypts small secrets (two-step sign-in keys) before they go into the database. Accepts several keys so
// the current one can be rotated: the first encrypts, any of them decrypts.
import crypto from "node:crypto";

export function createSecretBox(keys) {
  const derived = keys.filter(Boolean).map((k) => {
    const raw = Buffer.from(k, "base64");
    if (raw.length !== 32) throw new Error("SECRET_KEY must be 32 random bytes, base64-encoded (openssl rand -base64 32)");
    return Buffer.from(crypto.hkdfSync("sha256", raw, Buffer.alloc(0), "dpw-user-secrets", 32));
  });
  if (!derived.length) return null;
  return {
    seal(text) {
      const iv = crypto.randomBytes(12);
      const c = crypto.createCipheriv("aes-256-gcm", derived[0], iv);
      const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
      return "v1." + Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
    },
    open(blob) {
      const b = Buffer.from(String(blob).replace(/^v1\./, ""), "base64");
      for (const k of derived) {
        try {
          const d = crypto.createDecipheriv("aes-256-gcm", k, b.subarray(0, 12));
          d.setAuthTag(b.subarray(12, 28));
          return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
        } catch { /* try the next key */ }
      }
      throw new Error("No configured key opens this secret");
    },
  };
}
