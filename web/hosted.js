/* Hosted mode for the Data Protection Workbench.
   Loaded before app.js. It signs the user in, loads their assessment from the server, and once
   app.js has defined its functions, replaces the browser-storage parts (lsGet/lsSet/persist,
   the Saved panel, file downloads and AI reading) with server-backed versions. */
(function () {
  "use strict";
  const H = { me: null, orgs: [], current: null, orgId: null, version: 0, id: null, saving: null, dirty: false, conflict: false };
  window.DPW = H;

  async function api(method, url, body) {
    const res = await fetch(url, {
      method, credentials: "same-origin",
      headers: Object.assign({ "X-DPW": "1" }, body !== undefined ? { "Content-Type": "application/json" } : {}),
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    let data = null;
    try { data = await res.json(); } catch (_) { /* empty */ }
    if (res.status === 401) { location.href = "/login.html?next=" + encodeURIComponent(location.pathname + location.hash); throw new Error("unauthenticated"); }
    if (res.status === 403 && data && data.error === "password_change_required") { location.href = "/login.html?change=1"; throw new Error("password"); }
    if (!res.ok) { const e = new Error((data && data.message) || "Request failed"); e.status = res.status; e.code = data && data.error; e.data = data; throw e; }
    return data;
  }
  H.api = api;
  const domReady = new Promise((r) => (document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", r) : r()));

  window.DPW_READY = (async function () {
    const me = await api("GET", "/api/auth/me");
    H.me = me.user; H.region = me.region; H.aiConfigured = me.ai;
    H.orgs = (await api("GET", "/api/orgs")).orgs;
    H.orgId = (H.me.org && H.me.org.id) || (sessionStorage.getItem("dpw.org") || "") || (H.orgs[0] && H.orgs[0].id) || null;
    if (!H.orgs.some((o) => o.id === H.orgId)) H.orgId = H.orgs[0] ? H.orgs[0].id : null;
    // Open the assessment named in the URL, or the most recently updated one for this organisation.
    const want = new URLSearchParams(location.search).get("a");
    const list = H.orgId ? (await api("GET", "/api/assessments?org=" + H.orgId)).assessments : [];
    const pick = want || (list[0] && list[0].id);
    if (pick) await openAssessment(pick, false);
    await domReady;
    installOverrides();
  })();

  async function openAssessment(id, rerender) {
    const a = (await api("GET", "/api/assessments/" + id)).assessment;
    H.id = a.id; H.version = a.version; H.orgId = a.orgId; H.current = a.state; H.conflict = false;
    sessionStorage.setItem("dpw.org", a.orgId);
    history.replaceState(null, "", "?a=" + a.id + location.hash);
    if (rerender) { S = a.state; window.upReset && upReset(); go("2.3"); }
    renderHostBar();
  }

  const orgById = (id) => H.orgs.find((o) => o.id === id) || (H.me.org && H.me.org.id === id ? H.me.org : null);
  const gapsNow = () => { try { return X && X.gaps ? X.gaps.length : 0; } catch (_) { return 0; } };

  /* ---------- Autosave ---------- */
  let timer = null;
  function schedule() { H.dirty = true; clearTimeout(timer); timer = setTimeout(flush, 800); setStatus("Saving…"); }
  async function flush() {
    if (H.conflict || !H.dirty) return;
    if (H.saving) { await H.saving; return flush(); }
    H.dirty = false;
    const st = JSON.parse(JSON.stringify(S));
    const name = (st.profile && st.profile.name) || "Untitled entity";
    H.saving = (async () => {
      try {
        if (!H.id) {
          if (!H.orgId) { setStatus("Not saved: no organisation"); toast("Ask an administrator to give you access to an organisation."); return; }
          const a = (await api("POST", "/api/assessments", { orgId: H.orgId, name, state: st, gaps: gapsNow() })).assessment;
          H.id = a.id; H.version = a.version;
          history.replaceState(null, "", "?a=" + a.id + location.hash);
        } else {
          const a = (await api("PUT", "/api/assessments/" + H.id, { version: H.version, name, state: st, gaps: gapsNow() })).assessment;
          H.version = a.version;
        }
        setStatus("Saved");
      } catch (e) {
        if (e.status === 409) { H.conflict = true; setStatus("Not saved: changed elsewhere"); toast(e.message, 8000); }
        else { H.dirty = true; setStatus("Not saved: retrying"); clearTimeout(timer); timer = setTimeout(flush, 5000); }
      }
    })();
    await H.saving; H.saving = null;
  }
  window.addEventListener("beforeunload", (e) => { if (H.dirty && !H.conflict) { flush(); e.preventDefault(); } });

  /* ---------- Overrides of app.js ---------- */
  function installOverrides() {
    // No assessment yet: start blank. (The fictional example client is for the prototype only, so
    // it is never saved into a real client's records.)
    if (!H.current) H.current = blank();
    window.lsGet = function () { return { current: H.current || null, saved: [] }; };
    window.lsSet = function () { return true; };
    window.persist = function () { H.current = S; if (S && S.example) return; schedule(); };

    // Downloads: a normal browser download instead of the claude.ai downloads capability.
    window.save = async function (filename, data) {
      const blob = data instanceof Blob ? data : new Blob([data]);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      toast("Downloaded " + filename);
    };

    // AI reading goes through the server, which checks the organisation allows it.
    const org = orgById(H.orgId);
    if (H.aiConfigured) {
      SAMPLE = { json: async (prompt) => {
        try { return (await api("POST", "/api/ai/json", { orgId: H.orgId, prompt })).data; }
        catch (e) { const err = new Error(e.message); err.code = e.code || "ai_error"; throw err; }
      } };
    }

    // Assessments list replaces the browser "Saved" panel.
    window.renderSaved = renderSavedHosted;
    const w0 = window.wire;
    window.wire = function () {
      w0();
      const panelHead = document.querySelector("#saved-panel .sub");
      if (panelHead) panelHead.textContent = "Stored on the " + H.region + " server for " + ((org && org.name) || "your organisation") + ".";
      document.querySelector("#b-saved").textContent = "Assessments";
      document.querySelector("#b-save").onclick = saveCheckpoint;
      document.querySelector("#saved-list").onclick = onSavedClick;
      const fresh = async () => { await flush(); H.id = null; H.version = 0; S = blank(); window.upReset && upReset(); history.replaceState(null, "", location.pathname); H.current = S; go("1.1"); toast("New assessment started"); };
      document.querySelector("#b-new").onclick = fresh;
      const n2 = document.querySelector("#b-new2"); if (n2) n2.onclick = fresh;
      renderHostBar();
    };
  }

  async function saveCheckpoint() {
    if (S.example) { toast("Start a real assessment first: the example client is not saved."); return; }
    await flush();
    if (!H.id || H.conflict) return;
    try { await api("POST", "/api/assessments/" + H.id + "/checkpoints", { label: "" }); toast("Saved a version of " + (S.profile.name || "this assessment")); }
    catch (e) { toast(e.message); }
  }

  async function renderSavedHosted() {
    const el = document.querySelector("#saved-list");
    el.innerHTML = '<p class="sub">Loading…</p>';
    try {
      const list = (await api("GET", "/api/assessments" + (H.orgId ? "?org=" + H.orgId : ""))).assessments;
      const canDelete = ["platform_admin", "consultant", "client_admin"].includes(H.me.role);
      el.innerHTML = list.length ? list.map((x) => `<div class="srow"><div><b>${esc(x.name)}</b>${x.id === H.id ? " (open)" : ""}<br><span>${x.gaps} gaps · ${esc(x.orgName || "")} · updated ${new Date(x.updatedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}${x.updatedBy ? " by " + esc(x.updatedBy) : ""}</span></div><div class="acts"><button class="btn sm" data-act="open" data-id="${x.id}" type="button">Open</button>${canDelete ? `<button class="btn sm" data-act="del" data-id="${x.id}" type="button">Archive</button>` : ""}</div></div>`).join("") : '<p class="sub">No assessments for this organisation yet. Start one with New assessment.</p>';
    } catch (e) { el.innerHTML = `<p class="sub">${esc(e.message)}</p>`; }
  }

  async function onSavedClick(e) {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.act === "open") { await flush(); await openAssessment(b.dataset.id, true); document.querySelector("#saved-panel").hidden = true; return; }
    if (b.dataset.act === "del") {
      if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = "Confirm archive"; return; }
      try { await api("DELETE", "/api/assessments/" + b.dataset.id); if (b.dataset.id === H.id) { H.id = null; H.version = 0; } renderSavedHosted(); toast("Archived"); }
      catch (err) { toast(err.message); }
    }
  }

  /* ---------- Top bar: user, organisation, save status ---------- */
  function setStatus(t) { const el = document.getElementById("dpw-status"); if (el) el.textContent = t; }
  function renderHostBar() {
    let bar = document.getElementById("dpw-bar");
    if (!bar) {
      bar = document.createElement("div"); bar.id = "dpw-bar";
      const st = document.createElement("style");
      st.textContent = "#dpw-bar{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:flex-end;padding:6px 16px;font-size:12.5px;color:var(--ink-2);border-bottom:1px solid var(--line);background:var(--surface)}#dpw-bar select{font:inherit;padding:3px 6px;border-radius:6px;border:1px solid var(--line);background:var(--surface);color:var(--ink);max-width:220px}#dpw-bar a,#dpw-bar button{font:inherit;color:var(--accent-strong);background:none;border:0;cursor:pointer;padding:0;text-decoration:underline}#dpw-status{color:var(--ink-3)}";
      document.head.appendChild(st);
      document.body.insertBefore(bar, document.body.firstChild);
    }
    const staff = ["platform_admin", "consultant"].includes(H.me.role);
    const admin = ["platform_admin", "consultant", "client_admin"].includes(H.me.role);
    bar.innerHTML = `${staff && H.orgs.length ? `<label>Client <select id="dpw-org">${H.orgs.map((o) => `<option value="${o.id}" ${o.id === H.orgId ? "selected" : ""}>${esc(o.name)}</option>`).join("")}</select></label>` : `<span>${esc((H.me.org && H.me.org.name) || "")}</span>`}
      <span>Data region: ${esc(H.region)}</span><span id="dpw-status">${H.conflict ? "Not saved: changed elsewhere" : H.id ? "Saved" : ""}</span>
      <span>${esc(H.me.name || H.me.email)}</span>${admin ? '<a href="/admin.html">Admin</a>' : ""}<button type="button" id="dpw-logout">Sign out</button>`;
    const sel = document.getElementById("dpw-org");
    if (sel) sel.onchange = async () => {
      await flush(); sessionStorage.setItem("dpw.org", sel.value);
      location.href = location.pathname; // reload into the chosen client's latest assessment
    };
    document.getElementById("dpw-logout").onclick = async () => { await flush(); await api("POST", "/api/auth/logout", {}); location.href = "/login.html"; };
  }

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
})();
