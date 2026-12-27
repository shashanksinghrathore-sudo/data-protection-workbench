// Single sign-on with OpenID Connect: authorisation code flow with PKCE, state and nonce.
// Works with Microsoft Entra ID, Okta, Google Workspace, Keycloak and other standard providers.
import crypto from "node:crypto";

const ALGS = { RS256: ["RSA-SHA256", {}], PS256: ["RSA-SHA256", { padding: crypto.constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 }], ES256: ["SHA256", { dsaEncoding: "ieee-p1363" }] };
const b64u = (b) => Buffer.from(b).toString("base64url");

export function createOidc({ issuer, clientId, clientSecret, redirectUri }, fetchFn = fetch) {
  const iss = issuer.replace(/\/$/, "");
  if (!/^https:/.test(iss) && !/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(iss + "/")) throw new Error("OIDC_ISSUER must use https");
  let meta = null, metaAt = 0, keys = null, keysAt = 0;
  const get = async (url) => { const r = await fetchFn(url, { signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error(`identity provider returned ${r.status}`); return r.json(); };
  async function discover() {
    if (meta && Date.now() - metaAt < 3600e3) return meta;
    const m = await get(iss + "/.well-known/openid-configuration");
    if (String(m.issuer).replace(/\/$/, "") !== iss) throw new Error("issuer mismatch");
    meta = m; metaAt = Date.now(); return m;
  }
  async function keyFor(kid, alg) {
    const find = () => (keys || []).find((k) => (!kid || k.kid === kid) && k.use !== "enc" && k.kty === (alg === "ES256" ? "EC" : "RSA"));
    if (!keys || Date.now() - keysAt > 3600e3 || (!find() && Date.now() - keysAt > 30e3)) { keys = (await get((await discover()).jwks_uri)).keys; keysAt = Date.now(); }
    const k = find();
    if (!k) throw new Error("unknown signing key");
    return crypto.createPublicKey({ key: k, format: "jwk" });
  }
  async function verifyIdToken(token, nonce) {
    const [h, p, s] = String(token).split(".");
    const head = JSON.parse(Buffer.from(h, "base64url")), c = JSON.parse(Buffer.from(p, "base64url"));
    const alg = Object.hasOwn(ALGS, head.alg) ? ALGS[head.alg] : null;
    if (!alg) throw new Error("unsupported signature");
    if (!crypto.verify(alg[0], Buffer.from(h + "." + p), { key: await keyFor(head.kid, head.alg), ...alg[1] }, Buffer.from(s, "base64url"))) throw new Error("bad signature");
    const now = Date.now() / 1000, aud = [].concat(c.aud);
    if (String(c.iss).replace(/\/$/, "") !== iss) throw new Error("wrong issuer");
    if (!aud.includes(clientId) || (aud.length > 1 && c.azp !== clientId)) throw new Error("wrong audience");
    if (!(c.exp > now - 60) || (c.nbf && c.nbf > now + 60) || (c.iat && c.iat > now + 60)) throw new Error("expired token");
    if (!nonce || c.nonce !== nonce) throw new Error("wrong nonce");
    if (!c.sub) throw new Error("no subject");
    return c;
  }
  return {
    issuer: iss,
    async start() {
      const m = await discover();
      const state = b64u(crypto.randomBytes(32)), nonce = b64u(crypto.randomBytes(32)), verifier = b64u(crypto.randomBytes(48));
      const u = new URL(m.authorization_endpoint);
      Object.entries({ response_type: "code", client_id: clientId, redirect_uri: redirectUri, scope: "openid email profile", state, nonce,
        code_challenge: b64u(crypto.createHash("sha256").update(verifier).digest()), code_challenge_method: "S256" }).forEach(([k, v]) => u.searchParams.set(k, v));
      return { url: u.toString(), state, nonce, verifier };
    },
    async finish(codeParam, nonce, verifier) {
      const m = await discover();
      const r = await fetchFn(m.token_endpoint, { method: "POST", signal: AbortSignal.timeout(10000), headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ grant_type: "authorization_code", code: codeParam, redirect_uri: redirectUri, client_id: clientId, client_secret: clientSecret, code_verifier: verifier }) });
      if (!r.ok) throw new Error(`token request returned ${r.status}`);
      return verifyIdToken((await r.json()).id_token, nonce);
    },
  };
}
