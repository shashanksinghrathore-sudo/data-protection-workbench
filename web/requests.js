/* Evidence requests: what has been asked of the client, what has arrived, and the consultant's review. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const EV = window.DPWEvidence;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const T = { me: null, orgs: [], org: null, list: [], people: [], files: [], open: null };
  const params = new URLSearchParams(location.search);
  const LOG = { requested: "Requested", submit: "Sent for review", return: "Sent back", accept: "Accepted", cancel: "Cancelled", reminded: "Reminder" };

  async function api(method, url, body) {
    const res = await fetch(url, { method, credentials: "same-origin", headers: Object.assign({ "X-DPW": "1" }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({}));
    const here = encodeURIComponent(location.pathname + location.search);
    const gate = res.status === 401 ? "next=" : { password_change_required: "change=1&next=", terms_required: "terms=1&next=", mfa_setup_required: "mfa=1&next=" }[res.status === 403 && data.error];
    if (gate) { location.href = "/login.html?" + gate + here; throw new Error(data.message || "Sign in first."); }
    if (!res.ok) throw new Error(data.message || "Request failed.");
    return data;
  }
  let tt;
  function toast(t) { const el = $("#toast"); el.textContent = t; el.hidden = false; clearTimeout(tt); tt = setTimeout(() => (el.hidden = true), 4500); }
  const fmt = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
  const fmtTime = (d) => new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
  const inDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const staff = () => ["platform_admin", "consultant"].includes(T.me.role);
  const manager = () => staff() || T.me.role === "client_admin";
  // The client's turn: asked of this person, or of nobody in particular. intellect&'s turn: waiting for review.
  const mine = (q) => (staff() ? q.status === "submitted" : q.status === "requested" && (!q.assigneeUserId || q.assigneeUserId === T.me.id));
  const waiting = () => T.list.filter((q) => q.status === "requested");

  async function load() {
    const me = await api("GET", "/api/auth/me");
    T.me = me.user; T.evidenceOn = me.evidence;
    T.orgs = (await api("GET", "/api/orgs")).orgs;
    T.org = params.get("org") || (T.me.org && T.me.org.id) || sessionStorage.getItem("dpw.org") || (T.orgs[0] && T.orgs[0].id);
    if (!T.orgs.some((o) => o.id === T.org)) T.org = T.orgs[0] && T.orgs[0].id;
    if (!T.org) { $("main").innerHTML = '<div class="card"><p>You do not have access to any organisation yet. Ask an administrator. <a href="/">Back to the workbench</a></p></div>'; return; }
    $("#org-wrap").hidden = !staff() || T.orgs.length < 2;
    $("#org").innerHTML = T.orgs.map((o) => `<option value="${o.id}" ${o.id === T.org ? "selected" : ""}>${esc(o.name)}</option>`).join("");
    $("#org").onchange = () => { sessionStorage.setItem("dpw.org", $("#org").value); location.href = "/requests.html?org=" + $("#org").value; };
    $("#to-tracker").href = "/tracker.html?org=" + T.org;
    $("#mgr").hidden = !manager();
    $("#intro").textContent = staff() ? "Documents asked of the client. Files count as evidence once you accept them." : "Documents your consultant needs. Open a request, attach the file and send it. If you do not have it, say so in the note.";
    if (!staff()) $("#flt-status").value = "mine";
    await refresh();
    if (!staff() && !T.list.some(mine)) { $("#flt-status").value = "open"; renderRows(); }
    if (params.get("r") && T.list.some((q) => q.id === params.get("r"))) openDetail(params.get("r"));
  }

  async function refresh() {
    const org = T.orgs.find((o) => o.id === T.org);
    $("#who").textContent = `${org ? org.name : ""} · ${T.me.email}`;
    const r = await api("GET", "/api/evidence-requests?org=" + T.org);
    T.list = r.requests; T.people = r.people;
    T.files = T.evidenceOn ? await EV.list(T.org) : [];
    renderTiles(); renderRows(); renderExpiry();
    if (T.open) await openDetail(T.open);
  }

  function renderTiles() {
    const n = (f) => T.list.filter(f).length, late = n((q) => q.overdue);
    const tile = (v, label, warn) => `<div class="tile ${warn && v ? "warn" : ""}"><b>${v}</b><span>${label}</span></div>`;
    $("#tiles").innerHTML = tile(n((q) => q.status === "requested"), "waiting for the client") + tile(late, "overdue", true) + tile(n((q) => q.status === "submitted"), "waiting for review") +
      tile(n((q) => q.status === "accepted"), "accepted") + tile(T.files.filter((f) => f.expired).length, "files expired", true);
    $("#b-remind").disabled = $("#b-copy").disabled = !waiting().length;
  }

  const stat = (q) => ({ requested: q.returned ? '<span class="flag crit">Sent back: needs changes</span>' : '<span class="flag">Requested</span>', submitted: '<span class="flag ok">Waiting for review</span>', accepted: '<span class="flag ok">Accepted</span>', cancelled: '<span class="flag">Cancelled</span>' }[q.status]
    + (q.overdue ? '<span class="flag crit">Overdue</span>' : "") + (q.status === "requested" && q.remindedAt ? `<span class="flag">Reminder ${fmt(q.remindedAt)}</span>` : ""));
  function renderRows() {
    const st = $("#flt-status").value, s = $("#flt-q").value.trim().toLowerCase();
    const rows = T.list.filter((q) => (st === "open" ? ["requested", "submitted"].includes(q.status) : st === "mine" ? mine(q) : st === "overdue" ? q.overdue : !st || q.status === st) && (!s || (q.title + " " + q.details).toLowerCase().includes(s)));
    $("#rows").innerHTML = rows.map((q) => `<tr class="${T.open === q.id ? "sel" : ""}"><td style="min-width:240px"><button class="at" data-open="${q.id}" type="button">${esc(q.title)}</button></td>
      <td>${esc(q.assignee || "Anyone at the client")}</td><td style="white-space:nowrap">${fmt(q.dueDate) || '<span class="sub">No date</span>'}</td><td>${stat(q)}</td><td>${q.files.length || ""}</td></tr>`).join("") ||
      `<tr><td colspan="5">${T.list.length ? "Nothing matches this filter." : manager() ? "No requests yet. Create one here, or in the workbench from step 1.2, 2.1 or 2.3." : "Nothing has been requested yet."}</td></tr>`;
  }

  function renderExpiry() {
    const soon = inDays(30), l = T.files.filter((f) => f.expiresOn && f.expiresOn <= soon).sort((a, b) => (a.expiresOn < b.expiresOn ? -1 : 1));
    $("#sec-exp").hidden = !l.length;
    $("#exp-rows").innerHTML = l.map((f) => {
      const units = f.links.filter((k) => ["area", "req", "inst", "dm", "ai", "rfi"].includes(k.kind));
      return `<tr><td><a href="/api/evidence/${f.id}/download">${esc(f.filename)}</a></td><td>${fmt(f.expiresOn)} ${f.expired ? '<span class="flag crit">Expired</span>' : ""}</td><td>${manager() && units.length ? `<button class="btn sm" type="button" data-renew="${f.id}">Request a new version</button>` : ""}</td></tr>`;
    }).join("");
  }

  async function openDetail(id, scroll) {
    let r;
    try { r = await api("GET", "/api/evidence-requests/" + id); } catch (e) { toast(e.message); return; }
    T.open = id;
    const q = r.request, d = $("#detail"), open = ["requested", "submitted"].includes(q.status), reviewing = q.status === "submitted" && staff();
    const back = q.returned && r.updates.find((u) => u.action === "return");
    d.hidden = false;
    d.innerHTML = `<div class="top" style="margin-bottom:6px"><div>${stat(q)}<h2 style="margin:4px 0 0">${esc(q.title)}</h2></div><button class="link" id="d-close" type="button">Close</button></div>
      ${back ? `<div class="msg err"><b>Sent back:</b> ${esc(back.note)}</div>` : ""}
      <div class="grid2" style="margin-top:12px"><div>
        ${q.details ? `<p style="margin:0 0 12px;white-space:pre-line">${esc(q.details)}</p>` : ""}
        ${manager() && open ? `<div class="row"><div><label for="d-who">Asked of</label><select id="d-who">${whoOptions(q.assigneeUserId)}</select></div><div><label for="d-due">Due</label><input id="d-due" type="date" value="${q.dueDate || ""}"></div></div>` : `<p class="sub">Asked of ${esc(q.assignee || "anyone at the client")}${q.dueDate ? ", due " + fmt(q.dueDate) : ""}.</p>`}
        <h3 style="font-size:13px;margin:14px 0 4px">Files</h3>
        <ul class="log">${q.files.map((f) => `<li>${reviewing ? `<label class="check"><input type="checkbox" data-file="${f.id}" ${f.isNew ? "checked" : ""}><span>` : ""}<a href="/api/evidence/${f.id}/download">${esc(f.filename)}</a> <small>${EV.size(f.size)} · ${esc(f.uploadedBy || "")} · ${fmt(f.uploadedAt)}${!f.isNew ? " · sent before it was returned" : ""}${f.expiresOn ? " · expires " + fmt(f.expiresOn) : ""}</small>${reviewing ? "</span></label>" : ""}</li>`).join("") || '<li class="sub">No files yet.</li>'}</ul>
        ${reviewing ? `<div class="row"><div><label for="d-exp">Valid until</label><input id="d-exp" type="date" value="${inDays(365)}" min="${inDays(0)}"></div></div><p class="sub" style="margin-top:4px">After this day the file stops counting. Clear it if the document does not go out of date.</p>
          <label for="d-note">Note</label><textarea id="d-note" rows="2" maxlength="2000" placeholder="What you checked, or what needs to change"></textarea>
          <div class="row" style="margin-top:8px;gap:8px"><div style="flex:0 0 auto"><button class="btn sm primary" id="d-accept" type="button" ${q.files.length ? "" : "disabled"}>Accept as evidence</button></div><div style="flex:0 0 auto"><button class="btn sm" id="d-return" type="button">Send back</button></div></div>` : ""}
        ${open && !reviewing ? `${T.evidenceOn ? `<label for="d-file">Attach files (up to 25 MB each)</label><input type="file" id="d-file" multiple accept="${EV.ACCEPT}">` : '<p class="sub">File storage is not set up on this deployment. Answer in the note.</p>'}
          <label for="d-note">Note</label><textarea id="d-note" rows="2" maxlength="2000" placeholder="Anything the reviewer should know, or why there is no document"></textarea>
          <button class="btn sm primary" style="margin-top:8px" id="d-submit" type="button">${q.status === "submitted" ? "Send more" : "Send for review"}</button>` : ""}
        ${manager() && open ? '<p style="margin:14px 0 0"><button class="link" id="d-cancel" type="button">Cancel this request</button></p>' : ""}
      </div><div><h3 style="font-size:13px;margin:0 0 4px">History</h3><ul class="log">${r.updates.map((u) => `<li><small>${fmtTime(u.at)} · ${esc(u.email || "system")}</small><br><b>${LOG[u.action] || esc(u.action)}.</b> ${esc(u.note)}</li>`).join("")}</ul></div></div>`;
    renderRows();
    const act = async (btn, fn, done) => { btn.disabled = true; try { await fn(); toast(done); await refresh(); } catch (e) { toast(e.message); btn.disabled = false; } };
    const step = (name, body) => api("POST", `/api/evidence-requests/${id}/${name}`, body);
    const on = (s, ev, fn) => { const el = $(s); if (el) el.addEventListener(ev, () => fn(el)); };
    const text = () => $("#d-note").value.trim();
    on("#d-close", "click", () => { T.open = null; d.hidden = true; renderRows(); });
    on("#d-who", "change", (el) => act(el, () => api("PATCH", "/api/evidence-requests/" + id, { assigneeUserId: el.value || null }), "Saved"));
    on("#d-due", "change", (el) => act(el, () => api("PATCH", "/api/evidence-requests/" + id, { dueDate: el.value || null }), "Saved"));
    on("#d-cancel", "click", (el) => { if (!el.dataset.armed) { el.dataset.armed = 1; el.textContent = "Confirm: cancel this request"; return; } act(el, () => step("cancel", {}), "Request cancelled"); });
    on("#d-submit", "click", (el) => {
      const files = $("#d-file") ? [...$("#d-file").files] : [];
      if (!files.length && !text() && !q.files.some((f) => f.isNew)) { toast("Attach a file, or write a note saying why there is none."); return; }
      act(el, async () => {
        // If one upload fails nothing is sent for review; the files already uploaded stay on the request.
        for (const f of files) await EV.upload(f, { org: T.org, assessment: q.assessmentId, links: [{ kind: "request", ref: id }] }).catch(async (e) => { await refresh(); throw new Error(`${f.name}: ${e.message}`); });
        await step("submit", { note: text() });
      }, "Sent for review");
    });
    on("#d-accept", "click", (el) => {
      const fileIds = [...d.querySelectorAll("[data-file]:checked")].map((x) => x.dataset.file);
      if (!fileIds.length) { toast("Tick the files you accept."); return; }
      act(el, () => step("accept", { fileIds, expiresOn: $("#d-exp").value || null, note: text() }), q.kind ? "Accepted. The files now support the requirement." : "Accepted");
    });
    on("#d-return", "click", (el) => { if (text().length < 3) { toast("Say what needs to change."); $("#d-note").focus(); return; } act(el, () => step("return", { note: text() }), "Sent back to the client"); });
    if (scroll) { d.scrollIntoView({ block: "start" }); d.focus({ preventScroll: true }); }
  }

  const whoOptions = (cur) => `<option value="">Anyone at the client</option>${T.people.map((u) => `<option value="${u.id}" ${u.id === cur ? "selected" : ""}>${esc(u.name || u.email)}</option>`).join("")}`;
  async function create(items, dueDate, who, done) {
    try { const r = await api("POST", "/api/evidence-requests", { orgId: T.org, items, dueDate: dueDate || null, assigneeUserId: who || null }); toast(r.created ? done : "Already requested: see the open requests."); await refresh(); return true; }
    catch (e) { toast(e.message); return false; }
  }
  $("#b-add").onclick = () => { const f = $("#f-add"); f.hidden = !f.hidden; if (!f.hidden) { $("#add-who").innerHTML = whoOptions(); $("#add-due").value = inDays(14); $("#add-title").focus(); } };
  $("#f-add").onsubmit = async (e) => { e.preventDefault(); if (await create([{ title: $("#add-title").value.trim() }], $("#add-due").value, $("#add-who").value, "Requested")) { $("#f-add").reset(); $("#f-add").hidden = true; } };
  $("#b-remind").onclick = async () => {
    try { const r = await api("POST", "/api/evidence-requests/remind", { orgId: T.org, ids: waiting().slice(0, 500).map((q) => q.id) }); toast(`Reminder shown in the app for ${r.reminded} request${r.reminded === 1 ? "" : "s"}. No email is sent.`); await refresh(); }
    catch (e) { toast(e.message); }
  };
  function reminderText() {
    return ["Hello,", "", "These documents are still outstanding for your data protection assessment:", "",
      ...waiting().map((q) => `- ${q.title}${q.assignee ? ` (${q.assignee})` : ""}${q.dueDate ? `, ${q.overdue ? "was due" : "due"} ${fmt(q.dueDate)}` : ""}`), "",
      "Please sign in to send them:", location.origin + "/requests.html", "", "If you do not have a document, say so in the request and we will agree the next step."].join("\n");
  }
  $("#b-copy").onclick = async () => {
    try { await navigator.clipboard.writeText(reminderText()); toast("Copied. Paste it into an email."); }
    catch { toast("Your browser blocked copying. Allow clipboard access and try again."); }
  };
  $("#rows").addEventListener("click", (e) => { const b = e.target.closest("[data-open]"); if (b) openDetail(b.dataset.open, true); });
  $("#exp-rows").addEventListener("click", (e) => {
    const b = e.target.closest("[data-renew]"), f = b && T.files.find((x) => x.id === b.dataset.renew); if (!f) return;
    create(f.links.filter((k) => ["area", "req", "inst", "dm", "ai", "rfi"].includes(k.kind)).map((k) => ({ title: ("Current version of " + f.filename).slice(0, 300), details: `The last version ${f.expired ? "expired" : "expires"} on ${fmt(f.expiresOn)}. It supports: ${EV.KIND[k.kind]} ${k.ref}.`, kind: k.kind, ref: k.ref })), inDays(14), null, "New version requested");
  });
  $("#flt-status").addEventListener("change", renderRows);
  $("#flt-q").addEventListener("input", renderRows);

  load().catch((e) => { $("main").insertAdjacentHTML("afterbegin", `<div class="msg err">${esc(e.message)}</div>`); });
})();
