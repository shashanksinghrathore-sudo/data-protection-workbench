// Malware scanning of uploads through a ClamAV daemon (clamd INSTREAM). The daemon must run in the same
// country as the app: file contents are sent to it. If it is configured but does not answer, uploads are refused.
import net from "node:net";

export function createScanner({ host, port = 3310, timeoutMs = 60000 }) {
  if (!host) return null;
  return {
    scan(buf) {
      return new Promise((resolve, reject) => {
        const s = net.connect(port, host);
        let out = "";
        s.setTimeout(timeoutMs, () => s.destroy(new Error("scanner timed out")));
        s.on("connect", () => {
          s.write("zINSTREAM\0");
          for (let i = 0; i < buf.length; i += 65536) {
            const chunk = buf.subarray(i, i + 65536), len = Buffer.alloc(4);
            len.writeUInt32BE(chunk.length); s.write(len); s.write(chunk);
          }
          s.write(Buffer.alloc(4));
        });
        s.on("data", (d) => { out += d; });
        s.on("error", reject);
        s.on("close", () => {
          const r = out.replace(/\0/g, "").trim();
          const bad = r.match(/^stream: (.+) FOUND$/);
          if (bad) resolve({ clean: false, name: bad[1] });
          else if (/^stream: OK$/.test(r)) resolve({ clean: true });
          else reject(new Error("scanner answered: " + (r.slice(0, 100) || "nothing")));
        });
      });
    },
  };
}
