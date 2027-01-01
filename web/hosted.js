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
    if (res.status === 403 && data && data.error === "terms_required") { location.href = "/login.html?terms=1&next=" + encodeURIComponent(location.pathname + location.hash); throw new Error("terms"); }
    if (res.status === 403 && data && data.error === "mfa_setup_required") { location.href = "/login.html?mfa=1&next=" + encodeURIComponent(location.pathname + location.hash); throw new Error("mfa"); }
    if (!res.ok) { const e = new Error((data && data.message) || "Request failed"); e.status = res.status; e.code = data && data.error; e.data = data; throw e; }
    return data;
  }
  H.api = api;
  // Library approvals, shown in the toolkit and in the reports (modules.js).
  H.loadApprovals = async () => {
    const r = await api("GET", "/api/library/approvals");
    APPR = Object.fromEntries(r.approvals.map((a) => [a.key, Object.assign(a, { date: new Date(a.at).toLocaleDateString("en-GB", { dateStyle: "medium" }) })]));
  };
  H.approve = async (item, action, qualification, note) => { await api("POST", "/api/library/approvals", { key: item.key, ref: item.ref, text: item.text, action, qualification, note }); await H.loadApprovals(); toast(action === "approve" ? "Approval recorded" : "Approval withdrawn"); };
  H.flagActions = async (items) => { if (H.orgId && items.length && !S.example) await api("POST", "/api/actions/law-flags", { orgId: H.orgId, items }); };
  const domReady = new Promise((r) => (document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", r) : r()));

  window.DPW_READY = (async function () {
    const me = await api("GET", "/api/auth/me");
    H.me = me.user; H.region = me.region; H.aiConfigured = me.ai; H.evidenceOn = !!me.evidence;
    // Step 1.5: the server opens the client's public page, because a browser may not read another site.
    if (me.siteCheck && ["platform_admin", "consultant"].includes(me.user.role)) H.siteCheck = (url) => api("POST", "/api/site-check", { orgId: H.orgId, url, agreed: true });
    H.canApprove = !!me.user.canApprove;
    H.orgs = (await api("GET", "/api/orgs")).orgs;
    H.orgId = (H.me.org && H.me.org.id) || (sessionStorage.getItem("dpw.org") || "") || (H.orgs[0] && H.orgs[0].id) || null;
    if (!H.orgs.some((o) => o.id === H.orgId)) H.orgId = H.orgs[0] ? H.orgs[0].id : null;
    // Open the assessment named in the URL, or the most recently updated one for this organisation.
    const want = new URLSearchParams(location.search).get("a");
    const list = H.orgId ? (await api("GET", "/api/assessments?org=" + H.orgId)).assessments : [];
    const pick = want || (list[0] && list[0].id);
    if (pick) await openAssessment(pick, false);
    await loadEvidence(true); // ratings depend on it: load it before the first calculation
    await domReady;
    installOverrides();
  })();

  async function openAssessment(id, rerender) {
    const a = (await api("GET", "/api/assessments/" + id)).assessment;
    H.id = a.id; H.version = a.version; H.orgId = a.orgId; H.current = a.state; H.conflict = false;
    if (rerender) await loadEvidence(true);
    sessionStorage.setItem("dpw.org", a.orgId);
    history.replaceState(null, "", "?a=" + a.id + location.hash);
    if (rerender) { S = migrateState(a.state); H.current = S; window.upReset && upReset(); go(isClient() ? "1.1" : "2.3"); }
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
          H.id = a.id; H.version = a.version; takeReasons(a.evOk, a.wp);
          history.replaceState(null, "", "?a=" + a.id + location.hash);
        } else {
          const a = (await api("PUT", "/api/assessments/" + H.id, { version: H.version, name, state: st, gaps: gapsNow() })).assessment;
          H.version = a.version; takeReasons(a.evOk, a.wp);
        }
        setStatus("Saved");
      } catch (e) {
        if (e.status === 409) { H.conflict = true; setStatus("Not saved: changed elsewhere"); toast(e.message, 8000); }
        else { H.dirty = true; setStatus("Not saved: retrying"); clearTimeout(timer); timer = setTimeout(flush, 5000); }
      }
    })();
    await H.saving; H.saving = null;
  }
  // The server records who accepted a rating without a file, and when. Take its version of each reason.
  function takeReasons(ok, wp) {
    // Who approved and released a document is also recorded by the server.
    (wp || []).forEach((w) => { const m = (S.wp || []).find((x) => x.id === w.id); if (!m) return; if (m.legal && w.legal && m.legal.key === w.legal.key) m.legal = w.legal; else if (m.legal && !w.legal && ACC.mark(m.doc) === ACC.mark(w.doc)) delete m.legal; if (m.rel) { if (w.rel) m.rel = w.rel; else delete m.rel; } });
    if (!ok || !S.evOk) return;
    for (const k of Object.keys(S.evOk)) if (ok[k] && ok[k].reason === S.evOk[k].reason) S.evOk[k] = ok[k];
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
      SAMPLE = { read: async (doc) => {
        try { return (await api("POST", "/api/ai/json", Object.assign({ orgId: H.orgId }, doc))).data; }
        catch (e) { const err = new Error(e.message); err.code = e.code || "ai_error"; throw err; }
      } };
    }


    // After every render, add the hosted-only panels (evidence, remediation tracker).
    const r0 = window.render;
    window.render = function () { r0(); try { afterRender(); } catch (e) { console.error(e); } };
    // Bulk upload in step 1.4: optionally keep the files as evidence as well.
    const i0 = window.ingest;
    if (i0) window.ingest = function (list) {
      const files = [...list];
      const keep = document.getElementById("dpw-keep");
      if (keep && keep.checked && H.evidenceOn) uploadFiles(files, []);
      return i0(files);
    };

    // A file added to a slot in step 1.4 is read for the check, and its original is kept as evidence for that document request.
    const c0 = window.csAdd;
    if (c0) window.csAdd = async function (list, type) {
      const files = [...list], i = RFIT[type], take = files.filter((f) => DPWEvidence.ACCEPT.split(",").some((x) => f.name.toLowerCase().endsWith(x.trim())));
      if (H.evidenceOn && !S.example && take.length) await uploadFiles(take, i == null ? [] : [{ kind: "rfi", ref: String(i + 1) }]);
      return c0(files, type);
    };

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
      el.innerHTML = list.length ? list.map((x) => `<div class="srow"><div><b>${esc(x.name)}</b>${x.id === H.id ? " (open)" : ""}<br><span>${x.gaps == null ? "" : x.gaps + " gaps · "}${esc(x.orgName || "")} · updated ${new Date(x.updatedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}${x.updatedBy ? " by " + esc(x.updatedBy) : ""}</span></div><div class="acts"><button class="btn sm" data-act="open" data-id="${x.id}" type="button">Open</button><button class="btn sm" data-act="copy" data-id="${x.id}" type="button" title="Start a new assessment from a copy of this one, for a reassessment">Copy for reassessment</button>${canDelete ? `<button class="btn sm" data-act="del" data-id="${x.id}" type="button">Archive</button>` : ""}</div></div>`).join("") : '<p class="sub">No assessments for this organisation yet. Start one with New assessment.</p>';
    } catch (e) { el.innerHTML = `<p class="sub">${esc(e.message)}</p>`; }
  }

  async function onSavedClick(e) {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.act === "open") { await flush(); await openAssessment(b.dataset.id, true); document.querySelector("#saved-panel").hidden = true; return; }
    if (b.dataset.act === "copy") {
      try {
        await flush();
        const src = (await api("GET", "/api/assessments/" + b.dataset.id)).assessment;
        const name = (src.name + " (reassessment " + new Date().toLocaleDateString("en-GB", { month: "short", year: "numeric" }) + ")").slice(0, 200);
        const st = src.state;
        (st.wp || []).forEach((w) => { delete w.self; delete w.ai; delete w.asked; delete w.legal; delete w.rel; }); st.cdocs = {}; st.regOk = null;
        st.ut = {}; st.utAuto = []; st.logs = []; st.sysReq = {}; st.sysA = {}; // a reassessment tests the product again
        Object.entries(st.chg || {}).forEach(([k, v]) => (k === "own" ? v : [v]).forEach((x) => { delete x.dec; delete x.shots; delete x.ev; }));
        st.evOk = {}; // a consultant's reason belongs to the assessment it was given for
        const a = (await api("POST", "/api/assessments", { orgId: src.orgId, name, state: st, gaps: src.gaps })).assessment;
        await openAssessment(a.id, true); document.querySelector("#saved-panel").hidden = true;
        toast("Reassessment started from a copy. Update the ratings, then send the initiatives to the tracker again.", 7000);
      } catch (err) { toast(err.message); }
      return;
    }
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
      <span>${esc(H.me.name || H.me.email)}</span><a href="/tracker.html${H.orgId ? "?org=" + H.orgId : ""}">Remediation tracker</a>${H.evidenceOn ? `<a href="/requests.html${H.orgId ? "?org=" + H.orgId : ""}">Evidence requests${myTurn().length ? ` <b class="dpw-n">${myTurn().length}</b>` : ""}</a>` : ""}${admin ? '<a href="/admin.html">Admin</a>' : ""}<button type="button" id="dpw-logout">Sign out</button><a href="/privacy.html" target="_blank" rel="noopener">Privacy</a><a href="/terms.html" target="_blank" rel="noopener">Terms</a><a href="/api/me/data" download>My account data</a><a href="/login.html?mfa=1">Two-step sign-in</a>`;
    const sel = document.getElementById("dpw-org");
    if (sel) sel.onchange = async () => {
      await flush(); sessionStorage.setItem("dpw.org", sel.value);
      location.href = location.pathname; // reload into the chosen client's latest assessment
    };
    document.getElementById("dpw-logout").onclick = async () => { await flush(); await api("POST", "/api/auth/logout", {}); location.href = "/login.html"; };
  }


  /* ---------- Evidence files inside the workbench ---------- */
  H.ev = null; // cached evidence list for the organisation
  async function loadEvidence(force) {
    if (!H.evidenceOn || !H.orgId) return [];
    if (!H.ev || force) { H.evRefs = {};
      try { H.ev = await DPWEvidence.list(H.orgId); H.evOrg = H.orgId; }
      catch (_) { H.ev = []; domReady.then(() => toast("The evidence list did not load, so ratings with files show as claimed. Reload the page.", 8000)); }
      H.evOld = {};
      // An expired file is kept but no longer supports a rating.
      H.ev.forEach((f) => f.links.forEach((l) => { const k = l.kind + ":" + l.ref; if (!f.expired) H.evRefs[k] = (H.evRefs[k] || 0) + 1; else if (!H.evOld[k] || H.evOld[k] < f.expiresOn) H.evOld[k] = f.expiresOn; }));
      await loadRequests(); }
    return H.ev;
  }
  H.evCount = (k) => (H.evRefs && H.evOrg === H.orgId && H.evRefs[k]) || 0; // used by the evidence rule in modules.js
  H.evExpired = (k) => (H.evOrg === H.orgId && H.evOld && H.evOld[k]) || "";

  /* ---------- Evidence requests (requests.html holds the full list) ---------- */
  const isStaff = () => ["platform_admin", "consultant"].includes(H.me.role);
  const canAsk = () => isStaff() || H.me.role === "client_admin";
  async function loadRequests() {
    H.reqs = []; H.people = [];
    if (!H.orgId) return;
    try { const r = await api("GET", "/api/evidence-requests?org=" + H.orgId); H.reqs = r.requests; H.people = r.people; }
    catch (_) { domReady.then(() => toast("The evidence requests did not load. Reload the page.")); }
    domReady.then(renderHostBar);
  }
  // Whose turn it is: the client's when something is asked, intellect&'s when something is sent.
  const myTurn = () => (H.reqs || []).filter((q) => (isStaff() ? q.status === "submitted" : q.status === "requested" && (!q.assigneeUserId || q.assigneeUserId === H.me.id)));
  const openReq = (k) => (H.reqs || []).find((q) => q.kind + ":" + q.ref === k && ["requested", "submitted"].includes(q.status));
  const shortDate = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  function askWidget(kind, ref) {
    const k = kind + ":" + ref, q = openReq(k);
    if (q) return `<a class="dpw-chip ${q.overdue ? "late" : ""}" href="/requests.html?org=${H.orgId}&r=${q.id}">${q.status === "submitted" ? "Sent, waiting for review" : q.overdue ? "Requested, overdue" : q.dueDate ? "Requested, due " + shortDate(q.dueDate) : "Requested"}</a>`;
    return canAsk() ? `<button type="button" class="dpw-up" data-dpwask="${esc(k)}">Request from the client</button>` : "";
  }
  /* One dialog for one request or many. */
  function askFor(keys) {
    const items = keys.filter((k) => !openReq(k)).map((k) => { const i = k.indexOf(":"); return Object.assign({ kind: k.slice(0, i), ref: k.slice(i + 1) }, evAsk(k)); });
    if (!items.length) { toast("Everything here has already been requested."); return; }
    const d = document.createElement("dialog"); d.className = "dpw-dlg"; d.setAttribute("aria-labelledby", "ask-h");
    const due = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10), one = items.length === 1;
    d.innerHTML = `<form method="dialog"><h3 id="ask-h">${one ? "Request evidence" : "Request evidence for several items"}</h3>
      ${one ? `<label>Document or information needed<input type="text" id="ask-t" maxlength="300" required value="${esc(items[0].title.slice(0, 300))}"></label><label>Details<textarea id="ask-d" rows="4" maxlength="2000">${esc(items[0].details.slice(0, 2000))}</textarea></label>`
        : `<div class="dpw-list">${items.map((x, i) => `<label><input type="checkbox" checked data-i="${i}"><span>${esc(x.title)}</span></label>`).join("")}</div>`}
      <div class="dpw-two"><label>Ask<select id="ask-w"><option value="">Anyone at the client</option>${H.people.map((u) => `<option value="${u.id}">${esc(u.name || u.email)}</option>`).join("")}</select></label><label>Due<input type="date" id="ask-due" value="${due}"></label></div>
      <p class="sub">The client sees this when they sign in. No email is sent.</p>
      <div class="acts"><button type="button" class="btn sm" id="ask-x">Close</button><button type="submit" class="btn sm primary" id="ask-ok">Send request</button></div></form>`;
    document.body.appendChild(d); d.showModal();
    d.addEventListener("close", () => d.remove());
    d.querySelector("#ask-x").onclick = () => d.close();
    d.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      let list = items;
      if (one) list = [{ ...items[0], title: d.querySelector("#ask-t").value.trim(), details: d.querySelector("#ask-d").value.trim() }];
      else list = items.filter((_, i) => d.querySelector(`[data-i="${i}"]`).checked);
      if (!list.length) { toast("Tick at least one item."); return; }
      const ok = d.querySelector("#ask-ok"); ok.disabled = true;
      try {
        await flush();
        const r = await api("POST", "/api/evidence-requests", { orgId: H.orgId, assessmentId: H.id, dueDate: d.querySelector("#ask-due").value || null, assigneeUserId: d.querySelector("#ask-w").value || null,
          items: list.map((x) => ({ kind: x.kind, ref: x.ref, title: x.title.slice(0, 300), details: x.details.slice(0, 2000) })) });
        d.close(); toast(`Requested ${r.created}${r.skipped ? `, ${r.skipped} already open` : ""}`);
        await loadRequests(); window.render();
      } catch (err) { toast(err.message, 6000); ok.disabled = false; }
    };
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-dpwask]"); if (!b) return;
    if (b.dataset.dpwask === "claims") askFor(evClaims().map((u) => u.k));
    else if (b.dataset.dpwask === "rfi") askFor(rfiIdx().filter((i) => (S.rfi[i] || {}).status !== "Received").map((i) => "rfi:" + (i + 1)));
    else askFor([b.dataset.dpwask]);
  });
  async function uploadFiles(files, links) {
    if (!H.id) await flush();
    if (!H.id) { toast("Make a change first so the assessment is saved, then upload evidence."); return; }
    let n = 0;
    for (const f of files) {
      try { await DPWEvidence.upload(f, { org: H.orgId, assessment: H.id, links }); n++; }
      catch (e) { toast(e.message, 6000); }
    }
    if (n) toast(`Kept ${n} file${n > 1 ? "s" : ""} as evidence`);
    await loadEvidence(true);
    window.render(); // a new file can confirm a claimed rating
  }
  function evWidget(kind, ref) {
    const files = (H.ev || []).filter((f) => f.links.some((l) => l.kind === kind && l.ref === String(ref)));
    const chips = files.map((f) => `<a class="dpw-chip ${f.expired ? "late" : ""}" href="/api/evidence/${f.id}/download" title="${esc(f.filename)} · ${DPWEvidence.size(f.size)} · ${esc(f.uploadedBy || "")}">${esc(f.filename)}${f.expired ? " (expired)" : ""}</a>`).join("");
    return `<div class="dpw-ev">${chips}<label class="dpw-up"><input type="file" multiple hidden accept="${DPWEvidence.ACCEPT}" data-dpwev="${kind}:${esc(String(ref))}">${files.length ? "Add file" : "Attach evidence file"}</label>${askWidget(kind, ref)}</div>`;
  }
  function injectEvidence() {
    if (!H.evidenceOn || (S && S.example)) return;
    if (!H.ev) { loadEvidence().then(() => { if (H.ev) injectEvidence(); }); return; }
    document.querySelectorAll(".dpw-ev").forEach((el) => el.remove());
    // Steps 2.2 and 2.2 and the AI assessment: a slot wherever a compliant rating needs evidence.
    document.querySelectorAll("[data-supw]").forEach((el) => { const k = el.dataset.supw, i = k.indexOf(":"); el.insertAdjacentHTML("beforeend", evWidget(k.slice(0, i), k.slice(i + 1))); });
    // Step 2.3: ask for everything that is claimed. Step 1.2: ask for every document still outstanding.
    if (canAsk()) {
      const ask = (key, label) => `<div class="dpw-ev"><button type="button" class="btn sm" data-dpwask="${key}">${label}</button></div>`;
      const p = document.getElementById("ev-panel"); if (p && evClaims().length) p.insertAdjacentHTML("beforeend", ask("claims", "Request evidence for all claims"));
      const r0 = document.querySelector('input[data-rfi][data-k="doc"]'); if (r0) r0.closest(".panel").querySelector(".ph2").insertAdjacentHTML("afterend", ask("rfi", "Request the outstanding documents"));
    }
    // Step 1.2: one evidence slot per information request.
    document.querySelectorAll('input[data-rfi][data-k="doc"]').forEach((inp) => inp.parentElement.insertAdjacentHTML("beforeend", evWidget("rfi", +inp.dataset.rfi + 1)));
  }
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (!t.dataset || !t.dataset.dpwev || !t.files || !t.files.length) return;
    const i = t.dataset.dpwev.indexOf(":");
    uploadFiles([...t.files], [{ kind: t.dataset.dpwev.slice(0, i), ref: t.dataset.dpwev.slice(i + 1) }]);
  });

  /* ---------- Remediation tracker hand-off (steps 3.2 and 3.3) ---------- */
  function trackerItems() {
    return X.inits.map((x) => {
      const gaps = [...new Set(x.recs.flatMap((r) => r.gaps || []))];
      return {
        ref: x.id, title: x.title, priority: x.pri, gapRefs: gaps.slice(0, 500), ownerName: (x.owner || "").slice(0, 200),
        description: x.recs.map((r) => "• " + (r.code ? r.code + " " : "") + r.title).join("\n").slice(0, 5000),
      };
    });
  }
  async function sendToTracker(btn) {
    if (S.example) { toast("Start a real assessment first: the example client is not tracked."); return; }
    await flush();
    if (!H.id) { toast("The assessment is not saved yet."); return; }
    btn.disabled = true;
    try {
      const r = await api("POST", "/api/actions/sync", { assessmentId: H.id, items: trackerItems() });
      const parts = [`${r.created} new`, `${r.updated} updated`];
      if (r.reopened) parts.push(`${r.reopened} reopened because gaps remain`);
      if (r.noLongerListed) parts.push(`${r.noLongerListed} no longer needed`);
      toast("Remediation tracker: " + parts.join(", "), 7000);
      injectTracker(true);
    } catch (e) { toast(e.message, 6000); }
    btn.disabled = false;
  }
  async function injectTracker(refresh) {
    if (isClient() || ui.step !== "3.2") return;
    const main = document.getElementById("main");
    let box = document.getElementById("dpw-track");
    if (!box) {
      box = document.createElement("div"); box.id = "dpw-track"; box.className = "panel";
      const first = main.querySelector(".panel"); if (first) main.insertBefore(box, first); else main.appendChild(box);
    }
    const n = X.inits.length;
    let stats = "";
    if (H.orgId && !S.example) {
      try {
        const A = (await api("GET", "/api/actions?org=" + H.orgId)).actions.filter((a) => a.status !== "cancelled");
        if (A.length) {
          const closed = A.filter((a) => a.status === "done" || a.status === "verified").length;
          stats = ` The tracker has ${A.length} action${A.length > 1 ? "s" : ""}: ${closed} done or verified, ${A.filter((a) => a.overdue).length} overdue.`;
        }
      } catch (_) { /* tracker unavailable */ }
    }
    if (!document.body.contains(box)) return;
    box.innerHTML = `<div class="ph2"><div><h3>Remediation tracker</h3><p class="sub">Send the ${n} initiative${n === 1 ? "" : "s"} to the tracker, where owners, due dates, progress and evidence are recorded. Sending again after a reassessment updates the list without losing progress, reopens finished actions whose gaps remain, and flags actions whose gaps have closed.${esc(stats)}</p></div><div class="acts"><button class="btn sm primary" id="dpw-sync" type="button" ${n ? "" : "disabled"}>Send to the remediation tracker</button><a class="btn sm" href="/tracker.html?org=${H.orgId || ""}">Open the tracker</a></div></div>`;
    document.getElementById("dpw-sync").onclick = (e) => sendToTracker(e.currentTarget);
    if (refresh) { /* stats refreshed above */ }
  }

  function afterRender() {
    injectEvidence();
    injectTracker();
    const drop = document.getElementById("up-drop");
    if (drop && H.evidenceOn && !document.getElementById("dpw-keep") && !S.example)
      drop.insertAdjacentHTML("afterend", '<label class="dpw-keep"><input type="checkbox" id="dpw-keep"> Also keep the uploaded files as evidence (encrypted on the server)</label>');
  }

  // Styles for the hosted-only elements.
  domReady.then(() => {
    const st = document.createElement("style");
    st.textContent = ".dpw-ev{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;align-items:center}.dpw-chip{font-size:12px;padding:2px 9px;border-radius:999px;background:var(--accent-soft,#ecfdf5);color:var(--accent-strong,#047857);text-decoration:none;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dpw-chip.late{background:var(--crit-soft,#fdecea);color:var(--crit,#c2261f)}.dpw-n{display:inline-block;min-width:18px;padding:0 5px;border-radius:999px;background:var(--crit,#c2261f);color:#fff;text-align:center;text-decoration:none}.dpw-dlg{width:min(560px,calc(100vw - 24px));border:1px solid var(--line);border-radius:12px;padding:18px;background:var(--surface);color:var(--ink)}.dpw-dlg::backdrop{background:rgba(15,23,42,.45)}.dpw-dlg label{display:block;font-size:12.5px;font-weight:600;margin:10px 0 0}.dpw-dlg input:not([type=checkbox]),.dpw-dlg select,.dpw-dlg textarea{display:block;width:100%;margin-top:4px}.dpw-dlg h3{margin:0}.dpw-dlg .acts{display:flex;gap:8px;justify-content:flex-end}.dpw-list{max-height:40vh;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:4px 10px 10px;margin-top:10px}.dpw-list label{display:flex;gap:8px;font-weight:400;align-items:flex-start}.dpw-list input{width:auto;margin-top:3px}.dpw-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}button.dpw-up{background:none;border:0;padding:0;font-family:inherit}.dpw-up{font-size:12px;color:var(--accent-strong,#047857);text-decoration:underline;cursor:pointer}.dpw-keep{display:flex;gap:6px;align-items:center;font-size:12.5px;color:var(--ink-2);margin:8px 0}.dpw-keep input{width:auto}";
    document.head.appendChild(st);
  });

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
})();
