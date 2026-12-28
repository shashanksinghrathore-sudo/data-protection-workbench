/* Remediation tracker: actions with owners, due dates, status and evidence, per client organisation. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const EV = window.DPWEvidence;
  const STATUS = { not_started: "Not started", in_progress: "In progress", blocked: "Blocked", done: "Done", verified: "Verified", cancelled: "Cancelled" };
  const CLOSED = ["done", "verified", "cancelled"];
  const T = { me: null, orgs: [], org: null, actions: [], owners: [], evidence: [], open: null };
  const params = new URLSearchParams(location.search);

  async function api(method, url, body) {
    const res = await fetch(url, { method, credentials: "same-origin", headers: Object.assign({ "X-DPW": "1" }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) { location.href = "/login.html?next=" + encodeURIComponent("/tracker.html" + location.search); throw new Error("Sign in first."); }
    if (res.status === 403 && data.error === "password_change_required") { location.href = "/login.html?change=1"; throw new Error(data.message); }
    if (res.status === 403 && data.error === "terms_required") { location.href = "/login.html?terms=1&next=" + encodeURIComponent(location.pathname + location.search); throw new Error(data.message); }
    if (res.status === 403 && data.error === "mfa_setup_required") { location.href = "/login.html?mfa=1&next=" + encodeURIComponent(location.pathname + location.search); throw new Error(data.message); }
    if (!res.ok) throw new Error(data.message || "Request failed.");
    return data;
  }
  let tt;
  function toast(t) { const el = $("#toast"); el.textContent = t; el.hidden = false; clearTimeout(tt); tt = setTimeout(() => (el.hidden = true), 3500); }
  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
  const fmtTime = (d) => new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
  const verifier = () => ["platform_admin", "consultant", "client_admin"].includes(T.me.role);

  async function load() {
    const me = await api("GET", "/api/auth/me");
    T.me = me.user; T.evidenceOn = me.evidence;
    T.orgs = (await api("GET", "/api/orgs")).orgs;
    T.org = params.get("org") || (T.me.org && T.me.org.id) || sessionStorage.getItem("dpw.org") || (T.orgs[0] && T.orgs[0].id);
    if (!T.orgs.some((o) => o.id === T.org)) T.org = T.orgs[0] && T.orgs[0].id;
    if (!T.org) { $("main").innerHTML = '<div class="card"><p>You do not have access to any organisation yet. Ask an administrator. <a href="/">Back to the workbench</a></p></div>'; return; }
    const staff = ["platform_admin", "consultant"].includes(T.me.role);
    $("#org-wrap").hidden = !staff || T.orgs.length < 2;
    $("#org").innerHTML = T.orgs.map((o) => `<option value="${o.id}" ${o.id === T.org ? "selected" : ""}>${esc(o.name)}</option>`).join("");
    $("#org").onchange = () => { sessionStorage.setItem("dpw.org", $("#org").value); location.href = "/tracker.html?org=" + $("#org").value; };
    await refresh();
  }

  async function refresh() {
    const org = T.orgs.find((o) => o.id === T.org);
    $("#who").textContent = `${org ? org.name : ""} · ${T.me.email}`;
    $("#to-req").hidden = !T.evidenceOn;
    $("#to-req").href = "/requests.html?org=" + T.org;
    $("#b-csv").href = "/api/actions.csv?org=" + T.org;
    const r = await api("GET", "/api/actions?org=" + T.org);
    T.actions = r.actions; T.owners = r.owners;
    T.evidence = T.evidenceOn ? await EV.list(T.org) : [];
    renderTiles(); renderFilters(); renderRows(); renderEvidence();
    if (T.open) openDetail(T.open);
  }

  function renderTiles() {
    const A = T.actions.filter((a) => a.status !== "cancelled");
    const closed = A.filter((a) => a.status === "done" || a.status === "verified").length;
    const avg = A.length ? Math.round(A.reduce((s, a) => s + a.progress, 0) / A.length) : 0;
    const overdue = A.filter((a) => a.overdue).length, reopened = A.filter((a) => a.reopened).length;
    const tile = (n, label, cls = "", extra = "") => `<div class="tile ${cls}"><b>${n}</b><span>${label}</span>${extra}</div>`;
    $("#tiles").innerHTML = tile(A.length, "actions") + tile(A.length - closed, "open") + tile(overdue, "overdue", overdue ? "warn" : "") +
      tile(closed, "done or verified") + tile(A.filter((a) => a.status === "verified").length, "verified") +
      tile(avg + "%", "average progress", "", `<div class="bar"><i style="width:${avg}%"></i></div>`) + (reopened ? tile(reopened, "reopened by reassessment", "warn") : "");
  }

  function renderFilters() {
    const cur = $("#flt-owner").value;
    const names = [...new Set(T.actions.map((a) => a.ownerName).filter(Boolean))].sort();
    $("#flt-owner").innerHTML = `<option value="">Anyone</option><option value="-">No owner</option>${names.map((n) => `<option ${n === cur ? "selected" : ""}>${esc(n)}</option>`).join("")}`;
  }

  function visible() {
    const st = $("#flt-status").value, ow = $("#flt-owner").value, q = $("#flt-q").value.trim().toLowerCase();
    return T.actions.filter((a) => {
      if (st === "open" && CLOSED.includes(a.status)) return false;
      if (st === "overdue" && !a.overdue) return false;
      if (st === "reopened" && !a.reopened) return false;
      if (STATUS[st] && a.status !== st) return false;
      if (ow === "-" && a.ownerName) return false;
      if (ow && ow !== "-" && a.ownerName !== ow) return false;
      if (q && !(a.title + " " + a.ref + " " + a.gapRefs.join(" ")).toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function ownerSelect(a) {
    const opts = T.owners.map((u) => `<option value="u:${u.id}" ${a.ownerUserId === u.id ? "selected" : ""}>${esc(u.name || u.email)}</option>`).join("");
    const free = !a.ownerUserId && a.ownerName ? `<option value="n:" selected>${esc(a.ownerName)}</option>` : "";
    return `<select data-f="owner" data-id="${a.id}" aria-label="Owner"><option value="">Unassigned</option>${free}${opts}<option value="other">Someone else…</option></select>`;
  }

  function renderRows() {
    const rows = visible();
    $("#rows").innerHTML = rows.map((a) => `<tr data-id="${a.id}" class="${T.open === a.id ? "sel" : ""}">
      <td class="mono">${esc(a.ref.startsWith("X-") ? "Added" : a.ref)}</td>
      <td style="min-width:240px"><button class="at" data-open="${a.id}" type="button">${esc(a.title)}</button><br>
        ${a.gapRefs.length ? `<span class="flag">${a.gapRefs.length} gap${a.gapRefs.length > 1 ? "s" : ""}</span>` : ""}${a.overdue ? '<span class="flag crit">Overdue</span>' : ""}${a.reopened ? '<span class="flag crit">Reassessment still finds gaps</span>' : ""}${a.lawFlag ? `<span class="flag crit" title="${esc(a.lawFlag)}">Law changed</span> <button class="link" data-lawok="${a.id}" type="button">Mark checked</button>` : ""}${!a.inLatest && a.source === "initiative" && !CLOSED.includes(a.status) ? '<span class="flag ok">Gaps closed in latest assessment</span>' : ""}</td>
      <td><span class="pri-${a.priority}">${a.priority}</span></td>
      <td>${ownerSelect(a)}</td>
      <td><input type="date" data-f="dueDate" data-id="${a.id}" value="${a.dueDate || ""}" aria-label="Due date" style="min-width:130px"></td>
      <td><select data-f="status" data-id="${a.id}" aria-label="Status">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${a.status === k ? "selected" : ""} ${k === "verified" && !verifier() && a.status !== "verified" ? "disabled" : ""}>${v}</option>`).join("")}</select></td>
      <td><input type="number" min="0" max="100" step="10" data-f="progress" data-id="${a.id}" value="${a.progress}" aria-label="Progress percent" style="width:70px"></td>
      <td>${a.evidenceCount ? `<button class="link" data-open="${a.id}" type="button">${a.evidenceCount} file${a.evidenceCount > 1 ? "s" : ""}</button>` : '<span class="sub">None</span>'}</td></tr>`).join("") ||
      `<tr><td colspan="8">${T.actions.length ? "No actions match these filters." : "No actions yet. In the workbench, open step 3.2 Initiatives and choose Send to the remediation tracker, or add an action here."}</td></tr>`;
  }

  async function patch(id, body, quiet) {
    try {
      const r = await api("PATCH", "/api/actions/" + id, body);
      const i = T.actions.findIndex((a) => a.id === id);
      T.actions[i] = r.action;
      renderTiles(); renderFilters(); renderRows();
      if (T.open === id) openDetail(id);
      if (!quiet) toast("Saved");
    } catch (e) { toast(e.message); renderRows(); }
  }

  $("#rows").addEventListener("click", (e) => { const b = e.target.closest("[data-lawok]"); if (b) patch(b.dataset.lawok, { clearLawFlag: true }); });
  $("#rows").addEventListener("change", (e) => {
    const el = e.target, id = el.dataset.id, f = el.dataset.f;
    if (!id || !f) return;
    if (f === "owner") {
      if (el.value === "other") {
        const name = prompt("Owner's name or team (for someone without an account here):");
        if (name && name.trim()) patch(id, { ownerUserId: null, ownerName: name.trim().slice(0, 200) }); else renderRows();
      } else if (el.value.startsWith("u:")) patch(id, { ownerUserId: el.value.slice(2) });
      else if (el.value === "") patch(id, { ownerUserId: null, ownerName: "" });
      return;
    }
    if (f === "dueDate") return patch(id, { dueDate: el.value || null });
    if (f === "status") return patch(id, { status: el.value });
    if (f === "progress") return patch(id, { progress: Math.max(0, Math.min(100, Math.round(+el.value || 0))) });
  });
  $("#rows").addEventListener("click", (e) => { const b = e.target.closest("[data-open]"); if (b) openDetail(b.dataset.open, true); });
  ["#flt-status", "#flt-owner"].forEach((s) => $(s).addEventListener("change", renderRows));
  $("#flt-q").addEventListener("input", renderRows);

  async function openDetail(id, scroll) {
    T.open = id;
    const d = $("#detail");
    let r;
    try { r = await api("GET", "/api/actions/" + id); } catch (e) { toast(e.message); return; }
    const a = r.action;
    document.querySelectorAll("#rows tr").forEach((tr) => tr.classList.toggle("sel", tr.dataset.id === id));
    d.hidden = false;
    d.innerHTML = `<div class="top" style="margin-bottom:6px"><div><p class="sub" style="margin:0">${esc(a.ref.startsWith("X-") ? "Action added by hand" : "Initiative " + a.ref)} · <span class="pri-${a.priority}">${a.priority} priority</span> · ${STATUS[a.status]}${a.verifiedBy ? " by " + esc(a.verifiedBy) + " on " + fmtDate(a.verifiedAt) : ""}</p><h2 style="margin:2px 0 0">${esc(a.title)}</h2></div><button class="link" id="d-close" type="button">Close</button></div>
      ${a.reopened ? `<div class="msg err">The latest assessment still finds gaps for this action. Check the work and the evidence, then set the status again. <button class="link" id="d-ack" type="button">Dismiss</button></div>` : ""}
      <div class="grid2" style="margin-top:12px">
        <div>
          ${a.description ? `<h3 style="font-size:13px;margin:0 0 4px">What to do</h3><p style="margin:0 0 12px;white-space:pre-line">${esc(a.description)}</p>` : ""}
          ${a.gapRefs.length ? `<h3 style="font-size:13px;margin:0 0 4px">Gaps it closes</h3><p class="sub">${a.gapRefs.map(esc).join(" · ")}</p>` : ""}
          <h3 style="font-size:13px;margin:10px 0 4px">Progress log</h3>
          <form id="f-note"><label for="note" class="vh">Add an update</label><textarea id="note" rows="2" maxlength="5000" placeholder="Add an update: what was done, what is blocking, next step"></textarea>
            <div class="row" style="margin-top:6px;gap:8px"><div style="flex:0 0 auto"><button class="btn sm primary" type="submit">Add update</button></div>
            ${a.status === "done" && verifier() ? '<div style="flex:0 0 auto"><button class="btn sm" id="d-verify" type="button">Verify as complete</button></div>' : ""}</div></form>
          <ul class="log">${r.updates.map((u) => `<li><small>${fmtTime(u.at)} · ${esc(u.email || "system")}</small><br>${u.status_to ? `<b>${u.status_from ? esc(STATUS[u.status_from]) + " → " : ""}${esc(STATUS[u.status_to])}.</b> ` : ""}${esc(u.note)}</li>`).join("")}</ul>
        </div>
        <div>
          <h3 style="font-size:13px;margin:0 0 4px">Evidence</h3>
          ${T.evidenceOn ? `<p class="sub">Documents that show the action is done: policies, signed agreements, screenshots, training records. Up to 25 MB each.</p>
          <label class="btn sm primary" for="d-file" style="display:inline-block;margin:0 0 8px;color:#fff">Upload evidence</label><input type="file" id="d-file" multiple hidden accept="${EV.ACCEPT}">
          <ul class="log">${r.evidence.map((f) => `<li><a href="/api/evidence/${f.id}/download">${esc(f.filename)}</a> <small>${EV.size(f.size)} · ${esc(f.uploadedBy || "")} · ${fmtDate(f.uploadedAt)}</small></li>`).join("") || '<li class="sub">No evidence yet.</li>'}</ul>`
            : '<p class="sub">Evidence storage is not set up on this deployment.</p>'}
        </div>
      </div>`;
    $("#d-close").onclick = () => { T.open = null; d.hidden = true; renderRows(); };
    if ($("#d-ack")) $("#d-ack").onclick = () => patch(id, { clearReopened: true, note: "Reviewed after reassessment." });
    if ($("#d-verify")) $("#d-verify").onclick = () => patch(id, { status: "verified" });
    $("#f-note").onsubmit = (e) => { e.preventDefault(); const n = $("#note").value.trim(); if (n) patch(id, { note: n }); };
    const f = $("#d-file");
    if (f) f.onchange = async () => {
      for (const file of f.files) {
        try { await EV.upload(file, { org: T.org, links: [{ kind: "action", ref: id }] }); toast("Uploaded " + file.name); }
        catch (e) { toast(e.message); }
      }
      await refresh();
    };
    if (scroll) d.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const isStaff = () => ["platform_admin", "consultant"].includes(T.me.role);
  function linkLabel(l) {
    if (l.kind === "request") return EV.KIND.request;
    if (l.kind === "action") { const a = T.actions.find((x) => x.id === l.ref); return "Action " + (a ? (a.ref.startsWith("X-") ? a.title.slice(0, 40) : a.ref) : ""); }
    return (EV.KIND[l.kind] || l.kind) + " " + l.ref;
  }
  function renderEvidence() {
    $("#sec-evidence").hidden = !T.evidenceOn;
    if (!T.evidenceOn) return;
    $("#ev-note").textContent = `${T.evidence.length} file${T.evidence.length === 1 ? "" : "s"} for this organisation, encrypted on the server. Upload from an action above, or from the workbench's information requests and law areas.`;
    $("#ev-rows").innerHTML = T.evidence.map((f) => `<tr><td><a href="/api/evidence/${f.id}/download">${esc(f.filename)}</a><br><span class="sub">${EV.size(f.size)}</span></td>
      <td>${f.links.map((l) => `<span class="flag">${esc(linkLabel(l))}</span>`).join("") || '<span class="sub">Not linked</span>'}</td>
      <td>${fmtDate(f.uploadedAt)}<br><span class="sub">${esc(f.uploadedBy || "")}</span></td>
      <td>${isStaff() ? `<input type="date" data-exp="${f.id}" value="${f.expiresOn || ""}" aria-label="Valid until" style="min-width:130px">` : fmtDate(f.expiresOn) || '<span class="sub">No date</span>'}${f.expired ? '<span class="flag crit">Expired</span>' : ""}</td>
      <td>${EV.mayDelete(T.me, f) ? `<button class="btn sm" data-del="${f.id}" type="button">Delete</button>` : ""}</td></tr>`).join("") || '<tr><td colspan="5">No evidence uploaded yet.</td></tr>';
  }
  $("#ev-rows").addEventListener("change", async (e) => {
    const el = e.target; if (!el.dataset.exp) return;
    try { await api("PATCH", "/api/evidence/" + el.dataset.exp, { expiresOn: el.value || null }); toast("Saved"); } catch (err) { toast(err.message); }
    await refresh();
  });
  $("#ev-rows").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-del]"); if (!b) return;
    if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = "Confirm delete"; return; }
    try { await EV.remove(b.dataset.del); toast("Deleted"); await refresh(); } catch (err) { toast(err.message); }
  });

  $("#b-add").onclick = () => { $("#f-add").hidden = !$("#f-add").hidden; if (!$("#f-add").hidden) $("#add-title").focus(); };
  $("#f-add").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api("POST", "/api/actions", { orgId: T.org, title: $("#add-title").value.trim(), priority: $("#add-pri").value, dueDate: $("#add-due").value || null });
      $("#f-add").reset(); $("#f-add").hidden = true; toast("Action added"); await refresh();
    } catch (err) { toast(err.message); }
  };

  load().catch((e) => { $("main").insertAdjacentHTML("afterbegin", `<div class="msg err">${esc(e.message)}</div>`); });
})();
