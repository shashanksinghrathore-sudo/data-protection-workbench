// Evidence file storage. Files are encrypted with AES-256-GCM before they are written, so the
// disk or volume (and its backups) only ever holds ciphertext. Each file gets its own random
// data key, wrapped with the deployment's master key (EVIDENCE_KEY).
//
// The "local" driver writes to a directory: mount an in-country persistent volume there. All
// instances of the app must share it. An object-storage driver is on the roadmap.
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const MAGIC = Buffer.from("DPWE1"); // file format marker and version

export function createStorage({ dir, masterKey }) {
  if (!dir) throw new Error("EVIDENCE_DIR is not set");
  const key = Buffer.from(masterKey || "", "base64");
  if (key.length !== 32) throw new Error("EVIDENCE_KEY must be 32 random bytes, base64-encoded (openssl rand -base64 32)");

  const fileFor = (storageKey) => {
    if (!/^[0-9a-f]{2}\/[0-9a-f-]{36}$/.test(storageKey)) throw new Error("bad storage key");
    return path.join(dir, storageKey);
  };

  function seal(plain) {
    const dataKey = crypto.randomBytes(32);
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv("aes-256-gcm", dataKey, iv);
    const body = Buffer.concat([c.update(plain), c.final()]);
    const tag = c.getAuthTag();
    // Wrap the data key with the master key.
    const kiv = crypto.randomBytes(12);
    const kc = crypto.createCipheriv("aes-256-gcm", key, kiv);
    const wrapped = Buffer.concat([kc.update(dataKey), kc.final()]);
    const ktag = kc.getAuthTag();
    return Buffer.concat([MAGIC, kiv, ktag, wrapped, iv, tag, body]);
  }

  function open(blob) {
    if (!blob.subarray(0, 5).equals(MAGIC)) throw new Error("not an evidence file");
    let o = 5;
    const take = (n) => blob.subarray(o, (o += n));
    const kiv = take(12), ktag = take(16), wrapped = take(32), iv = take(12), tag = take(16);
    const body = blob.subarray(o);
    const kd = crypto.createDecipheriv("aes-256-gcm", key, kiv);
    kd.setAuthTag(ktag);
    const dataKey = Buffer.concat([kd.update(wrapped), kd.final()]);
    const d = crypto.createDecipheriv("aes-256-gcm", dataKey, iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(body), d.final()]);
  }

  return {
    async put(plain) {
      const id = crypto.randomUUID();
      const storageKey = `${id.slice(0, 2)}/${id}`;
      const f = fileFor(storageKey);
      await fs.mkdir(path.dirname(f), { recursive: true });
      const tmp = f + ".tmp";
      await fs.writeFile(tmp, seal(plain), { mode: 0o600 });
      await fs.rename(tmp, f);
      return storageKey;
    },
    async get(storageKey) {
      return open(await fs.readFile(fileFor(storageKey)));
    },
    async remove(storageKey) {
      await fs.rm(fileFor(storageKey), { force: true });
    },
    // For tests: the raw bytes as stored.
    async raw(storageKey) {
      return fs.readFile(fileFor(storageKey));
    },
  };
}
