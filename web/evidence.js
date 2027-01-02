/* Evidence files, shared by the workbench (hosted.js) and the remediation tracker.
   Files go to the server, which checks the type, encrypts them and keeps them in-country. */
(function () {
  "use strict";
  const MAX = 25 * 1024 * 1024;
  const KIND = { law: "Check", area: "Law area", req: "Sector requirement", inst: "Sector rule or standard", dm: "Data management domain", ai: "AI requirement", rfi: "Information request", ropa: "RoPA activity", action: "Action", gap: "Gap", request: "Evidence request" };
  const ACCEPT = ".pdf,.docx,.xlsx,.pptx,.doc,.xls,.csv,.txt,.md,.png,.jpg,.jpeg";

  async function call(method, url, opts = {}) {
    const res = await fetch(url, Object.assign({ method, credentials: "same-origin" }, opts, { headers: Object.assign({ "X-DPW": "1" }, opts.headers || {}) }));
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) { location.href = "/login.html?next=" + encodeURIComponent(location.pathname + location.search); throw new Error("Sign in first."); }
    if (!res.ok) { const e = new Error(data.message || "Request failed."); e.status = res.status; e.code = data.error; throw e; }
    return data;
  }

  async function upload(file, { org, assessment, links = [], note = "" }) {
    if (file.size > MAX) throw new Error(`${file.name} is larger than 25 MB.`);
    const q = new URLSearchParams({ org });
    if (assessment) q.set("assessment", assessment);
    if (links.length) q.set("links", links.map((l) => l.kind + ":" + encodeURIComponent(l.ref)).join(","));
    if (note) q.set("note", note);
    return (await call("POST", "/api/evidence?" + q, { body: file, headers: { "Content-Type": "application/octet-stream", "X-File-Name": encodeURIComponent(file.name) } })).evidence;
  }
  const list = async (org) => (await call("GET", "/api/evidence?org=" + encodeURIComponent(org))).evidence;
  const remove = (id) => call("DELETE", "/api/evidence/" + id);
  const size = (n) => (n < 1024 ? n + " B" : n < 1048576 ? Math.round(n / 1024) + " KB" : (n / 1048576).toFixed(1) + " MB");
  const mayDelete = (me, f) => ["platform_admin", "consultant", "client_admin"].includes(me.role) || f.uploadedBy === me.email;

  window.DPWEvidence = { upload, list, remove, size, mayDelete, KIND, ACCEPT, MAX };
})();
