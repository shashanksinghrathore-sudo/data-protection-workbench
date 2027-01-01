// Opens one public web page for the website test in step 1.5. Because staff choose the address, every connection is
// checked: only public addresses, the usual ports, few redirects, limited size and time. Scripts on the page never run.
import dns from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";

const blocked = new net.BlockList();
for (const [a, p] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.31.196.0", 24], ["192.52.193.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["192.175.48.0", 24], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3]]) blocked.addSubnet(a, p, "ipv4");
// IPv6: only 2000::/3 is public; these parts of it are not, or can carry an IPv4 address.
for (const [a, p] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]]) blocked.addSubnet(a, p, "ipv6");
const global6 = new net.BlockList(); global6.addSubnet("2000::", 3, "ipv6");

export function isPublicAddress(ip) {
  const v = net.isIP(ip);
  if (v === 4) return !blocked.check(ip, "ipv4");
  if (v === 6) return global6.check(ip, "ipv6") && !blocked.check(ip, "ipv6");
  return false;
}

export class SiteError extends Error { constructor(code, message) { super(message); this.code = code; } }
const MAX = 2 * 1024 * 1024, HOPS = 5, TOTAL_MS = 20000;
const WANT = ["strict-transport-security", "content-security-policy", "referrer-policy", "content-type"];

// allowAddress, allowPort and resolve are replaced only in tests.
export function createSiteFetcher({ allowAddress = isPublicAddress, allowPort = (p) => p === "", resolve = (h) => dns.lookup(h, { all: true }) } = {}) {
  const parse = (u, base) => {
    let x; try { x = new URL(u, base); } catch { throw new SiteError("bad_url", "This is not a complete web address."); }
    if (!/^https?:$/.test(x.protocol) || x.username || x.password || !allowPort(x.port)) throw new SiteError("bad_url", "Only ordinary http and https addresses can be opened.");
    return x;
  };
  async function address(host) {
    const h = host.replace(/^\[|\]$/g, "");
    let list; try { list = net.isIP(h) ? [{ address: h, family: net.isIP(h) }] : await resolve(h); } catch { throw new SiteError("not_found", "The website's address was not found."); }
    if (!list.length || !list.every((a) => allowAddress(a.address))) throw new SiteError("not_public", "This address is not a public website.");
    return list[0];
  }
  async function one(x, signal) {
    const a = await address(x.hostname); signal.throwIfAborted();
    return new Promise((ok, no) => {
      const fail = (e) => no(e instanceof SiteError ? e : new SiteError("unreachable", "The website did not answer."));
      // The connection goes to the address checked above, so a second DNS answer cannot redirect it.
      const q = (x.protocol === "https:" ? https : http).get(x, { agent: false, signal, lookup: (_h, o, cb) => (o.all ? cb(null, [a]) : cb(null, a.address, a.family)),
        headers: { "User-Agent": "DataProtectionWorkbench/0.5 (website test)", Accept: "text/html", "Accept-Encoding": "gzip, identity" } }, (r) => {
        const loc = r.headers.location;
        if (r.statusCode >= 300 && r.statusCode < 400 && loc) { r.destroy(); return ok({ r, loc }); }
        const type = String(r.headers["content-type"] || "");
        if (!/^(text\/html|application\/xhtml\+xml)/i.test(type)) { r.destroy(); return fail(new SiteError("not_html", "The address does not lead to a web page.")); }
        const enc = String(r.headers["content-encoding"] || "identity").toLowerCase();
        if (!["identity", "gzip"].includes(enc)) { r.destroy(); return fail(new SiteError("not_html", "The page uses a format that cannot be read.")); }
        r.on("error", fail);
        const s = enc === "gzip" ? r.pipe(zlib.createGunzip()) : r, parts = []; let n = 0;
        s.on("data", (c) => { n += c.length; if (n > MAX) { r.destroy(); s.destroy(); fail(new SiteError("too_large", "The page is too large to check.")); } else parts.push(c); });
        s.on("error", fail); s.on("end", () => ok({ r, html: Buffer.concat(parts).toString("utf8") }));
      });
      q.on("error", fail);
    });
  }
  return async function fetchSite(url) {
    const signal = AbortSignal.timeout(TOTAL_MS), cookies = []; let x = parse(url);
    for (let i = 0; i <= HOPS; i++) {
      let o; try { o = await one(x, signal); } catch (e) { throw e instanceof SiteError ? e : new SiteError("unreachable", "The website did not answer in time."); }
      // Names only: cookie values are not returned.
      for (const c of o.r.headers["set-cookie"] || []) { const name = c.split("=")[0].trim().slice(0, 80); if (name && !cookies.some((k) => k.name === name)) cookies.push({ name, secure: /;\s*secure\b/i.test(c) }); }
      if (o.loc) { x = parse(o.loc, x); continue; }
      return { url: x.origin + x.pathname, status: o.r.statusCode, headers: Object.fromEntries(WANT.filter((h) => o.r.headers[h]).map((h) => [h, String(o.r.headers[h]).slice(0, 2000)])), cookies: cookies.slice(0, 60), html: o.html };
    }
    throw new SiteError("redirects", "The address redirects too many times.");
  };
}
