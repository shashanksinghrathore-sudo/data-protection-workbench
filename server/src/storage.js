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

export function createStorage({ dir, masterKey, previousKeys = [] }) {
  if (!dir) throw new Error("EVIDENCE_DIR is not set");
  const key = Buffer.from(masterKey || "", "base64");
  // Older master keys, accepted for reading only while a key rotation is in progress.
  const old = previousKeys.map((k) => Buffer.from(k, "base64"));
  if ([key, ...old].some((k) => k.length !== 32)) throw new Error("EVIDENCE_KEY must be 32 random bytes, base64-encoded (openssl rand -base64 32)");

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
    return Buffer.concat([MAGIC, wrap(dataKey), iv, tag, body]);
  }

  // Wrap a file's data key with the current master key.
  function wrap(dataKey) {
    const kiv = crypto.randomBytes(12);
    const kc = crypto.createCipheriv("aes-256-gcm", key, kiv);
    const wrapped = Buffer.concat([kc.update(dataKey), kc.final()]);
    return Buffer.concat([kiv, kc.getAuthTag(), wrapped]);
  }

  function unwrap(kiv, ktag, wrapped) {
    let err;
    for (const [i, k] of [key, ...old].entries()) {
      try {
        const kd = crypto.createDecipheriv("aes-256-gcm", k, kiv);
        kd.setAuthTag(ktag);
        return { dataKey: Buffer.concat([kd.update(wrapped), kd.final()]), current: i === 0 };
      } catch (e) { err = e; }
    }
    throw err;
  }

  function open(blob) {
    if (!blob.subarray(0, 5).equals(MAGIC)) throw new Error("not an evidence file");
    let o = 5;
    const take = (n) => blob.subarray(o, (o += n));
    const kiv = take(12), ktag = take(16), wrapped = take(32), iv = take(12), tag = take(16);
    const body = blob.subarray(o);
    const { dataKey } = unwrap(kiv, ktag, wrapped);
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
    // Key rotation: re-wraps the data key with the current master key. False when it already uses it.
    async rewrap(storageKey) {
      const f = fileFor(storageKey), blob = await fs.readFile(f);
      if (!blob.subarray(0, 5).equals(MAGIC)) throw new Error("not an evidence file");
      const { dataKey, current } = unwrap(blob.subarray(5, 17), blob.subarray(17, 33), blob.subarray(33, 65));
      if (current) return false;
      await fs.writeFile(f + ".tmp", Buffer.concat([MAGIC, wrap(dataKey), blob.subarray(65)]), { mode: 0o600 });
      await fs.rename(f + ".tmp", f);
      return true;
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
