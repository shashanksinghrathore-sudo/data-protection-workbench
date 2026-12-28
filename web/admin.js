(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ROLE = { platform_admin: "Platform admin (intellect&)", consultant: "Consultant (intellect&)", client_admin: "Client admin", client_user: "Client user" };
  const MANAGES = { platform_admin: ["client_user", "client_admin", "consultant", "platform_admin"], consultant: ["client_user", "client_admin"], client_admin: ["client_user", "client_admin"] };
  const S = { me: null, region: "", orgs: [], users: [] };

  async function api(method, url, body) {
    const res = await fetch(url, { method, credentials: "same-origin", headers: Object.assign({ "X-DPW": "1" }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) { location.href = "/login.html?next=/admin.html"; throw new Error("Sign in first."); }
    if (res.status === 403 && data.error === "password_change_required") { location.href = "/login.html?change=1"; throw new Error(data.message); }
    if (res.status === 403 && data.error === "terms_required") { location.href = "/login.html?terms=1&next=" + encodeURIComponent(location.pathname + location.search); throw new Error(data.message); }
    if (res.status === 403 && data.error === "mfa_setup_required") { location.href = "/login.html?mfa=1&next=" + encodeURIComponent(location.pathname + location.search); throw new Error(data.message); }
    if (!res.ok) throw new Error(data.message || "Request failed.");
    return data;
  }
  const orgName = (id) => (S.orgs.find((o) => o.id === id) || {}).name || "";
  function msg(text, ok, html) { const m = $("#user-msg"); m.hidden = false; m.className = "msg " + (ok ? "ok" : "err"); if (html) m.innerHTML = text; else m.textContent = text; }

  async function load() {
    const me = await api("GET", "/api/auth/me");
    S.me = me.user; S.region = me.region;
    if (!MANAGES[S.me.role]) { document.querySelector("main").innerHTML = '<div class="card"><p>You do not have administration rights. <a href="/">Back to the workbench</a></p></div>'; return; }
    $("#who").textContent = `${S.me.email} · ${ROLE[S.me.role]} · data region ${S.region}`;
    S.orgs = (await api("GET", "/api/orgs")).orgs;
    S.users = (await api("GET", "/api/users")).users;
    render();
  }

  function render() {
    const pa = S.me.role === "platform_admin";
    // Organisations
    $("#f-org").hidden = !pa;
    $("#org-region").value = S.region;
    $("#orgs-note").textContent = pa
      ? `This deployment stores data in ${S.region} only. Clients whose data must stay in another country need that country's deployment.`
      : "Organisations you have access to.";
    const consultants = S.users.filter((u) => u.role === "consultant");
    $("#orgs").innerHTML = S.orgs.map((o) => `<tr><td><b>${esc(o.name)}</b>${pa && consultants.length ? `<br><span class="sub">Consultants: ${consultants.map((c) => `<label style="display:inline;font-weight:400"><input type="checkbox" style="width:auto" data-assign="${o.id}" data-user="${c.id}" ${c.assignedOrgs.includes(o.id) ? "checked" : ""}> ${esc(c.name || c.email)}</label>`).join(" ")}</span>` : ""}</td>
      <td>${esc(o.dataRegion)}</td><td>${pa ? `<label style="display:inline;font-weight:400"><input type="checkbox" style="width:auto" data-ai="${o.id}" ${o.aiEnabled ? "checked" : ""}> Allowed</label>` : (o.aiEnabled ? "Allowed" : "Off")}${o.aiEnabled && o.aiAuthorisation ? `<br><span class="sub">Authorisation: ${esc(o.aiAuthorisation)}${o.aiAuthorisedAt ? ", " + new Date(o.aiAuthorisedAt).toLocaleDateString("en-GB", { dateStyle: "medium" }) : ""}</span>` : ""}</td>
      <td>${pa || S.me.role === "client_admin" ? `<a class="btn sm" href="/api/orgs/${o.id}/export" download>Export data</a>` : ""}${pa ? ` <button class="btn sm" type="button" data-delorg="${o.id}">Delete…</button>` : ""}</td></tr>`).join("") || '<tr><td colspan="4">No organisations yet.</td></tr>';
    // User form
    $("#u-role").innerHTML = MANAGES[S.me.role].map((r) => `<option value="${r}">${esc(ROLE[r])}</option>`).join("");
    $("#u-org").innerHTML = S.orgs.map((o) => `<option value="${o.id}">${esc(o.name)}</option>`).join("");
    syncOrgField();
    $("#users").innerHTML = S.users.map((u) => {
      const mine = u.id === S.me.id;
      const can = !mine && MANAGES[S.me.role].includes(u.role);
      return `<tr><td><b>${esc(u.name || u.email)}</b><br><span class="sub">${esc(u.email)}</span>${u.disabled ? ' <span class="tag">Disabled</span>' : ""}${u.mfa ? ' <span class="tag">Two-step on</span>' : ""}${u.canApprove ? ' <span class="tag">Library reviewer</span>' : ""}${u.mustChangePassword ? ' <span class="tag">Temporary password</span>' : ""}</td>
        <td>${esc(ROLE[u.role])}</td><td>${esc(u.orgId ? orgName(u.orgId) : u.role === "consultant" ? u.assignedOrgs.map(orgName).join(", ") || "None assigned" : "All")}</td>
        <td>${u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "Never"}</td>
        <td>${pa && ["platform_admin", "consultant"].includes(u.role) ? `<button class="btn sm" data-reviewer="${u.id}" data-v="${u.canApprove ? "0" : "1"}" type="button">${u.canApprove ? "Remove as reviewer" : "Make library reviewer"}</button> ` : ""}${can && u.mfa ? `<button class="btn sm" data-remfa="${u.id}" type="button">Reset two-step</button> ` : ""}${can ? `<button class="btn sm" data-reset="${u.id}" type="button">Reset password</button> <button class="btn sm" data-disable="${u.id}" data-v="${u.disabled ? "0" : "1"}" type="button">${u.disabled ? "Enable" : "Disable"}</button> <button class="btn sm" data-erase="${u.id}" type="button">Erase</button>` : ""}</td></tr>`;
    }).join("");
    $("#a-org").innerHTML = (pa ? '<option value="">All organisations</option>' : "") + S.orgs.map((o) => `<option value="${o.id}">${esc(o.name)}</option>`).join("");
  }
  function syncOrgField() { const staff = ["platform_admin", "consultant"].includes($("#u-role").value); $("#u-org-wrap").hidden = staff || S.me.role === "client_admin"; }

  $("#u-role").addEventListener("change", syncOrgField);
  $("#f-org").addEventListener("submit", async (e) => {
    e.preventDefault();
    try { await api("POST", "/api/orgs", { name: $("#org-name").value.trim(), dataRegion: S.region }); $("#org-name").value = ""; await load(); }
    catch (err) { alert(err.message); }
  });
  $("#f-user").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const role = $("#u-role").value;
      const r = await api("POST", "/api/users", { email: $("#u-email").value.trim(), name: $("#u-name").value.trim(), role, orgId: ["platform_admin", "consultant"].includes(role) ? null : ($("#u-org").value || null) });
      msg(`Account created for ${esc(r.user.email)}. Temporary password (shown once): <code>${esc(r.temporaryPassword)}</code>`, true, true);
      $("#u-email").value = ""; $("#u-name").value = "";
      S.users = (await api("GET", "/api/users")).users; render();
    } catch (err) { msg(err.message); }
  });
  document.addEventListener("change", async (e) => {
    const t = e.target;
    try {
      if (t.dataset.ai) {
        // AI reading sends document text outside the deployment: record the client's written authorisation.
        let aiAuthorisation;
        if (t.checked) {
          aiAuthorisation = prompt("AI reading sends document text to the AI provider, outside this deployment's country. Enter the reference of the client's written authorisation (for example the signed letter or contract clause):", "");
          if (!aiAuthorisation || aiAuthorisation.trim().length < 3) { t.checked = false; return; }
        }
        await api("PATCH", "/api/orgs/" + t.dataset.ai, t.checked ? { aiEnabled: true, aiAuthorisation: aiAuthorisation.trim() } : { aiEnabled: false });
        S.orgs = (await api("GET", "/api/orgs")).orgs; render();
      }
      if (t.dataset.assign) { await api(t.checked ? "PUT" : "DELETE", `/api/orgs/${t.dataset.assign}/consultants/${t.dataset.user}`); S.users = (await api("GET", "/api/users")).users; render(); }
    } catch (err) { alert(err.message); t.checked = !t.checked; }
  });
  document.addEventListener("click", async (e) => {
    const t = e.target;
    try {
      if (t.dataset.reset) {
        if (!t.dataset.armed) { t.dataset.armed = 1; t.textContent = "Confirm reset"; return; }
        const r = await api("PATCH", "/api/users/" + t.dataset.reset, { resetPassword: true });
        msg(`Password reset for ${esc(r.user.email)}. Temporary password (shown once): <code>${esc(r.temporaryPassword)}</code>`, true, true);
        S.users = (await api("GET", "/api/users")).users; render();
      }
      if (t.dataset.reviewer) { await api("PATCH", "/api/users/" + t.dataset.reviewer, { canApprove: t.dataset.v === "1" }); S.users = (await api("GET", "/api/users")).users; render(); }
      if (t.dataset.remfa) {
        if (!t.dataset.armed) { t.dataset.armed = 1; t.textContent = "Confirm: check who is asking first"; return; }
        await api("PATCH", "/api/users/" + t.dataset.remfa, { resetMfa: true }); msg("Two-step sign-in reset. The person signs in with their password and sets it up again.", true);
        S.users = (await api("GET", "/api/users")).users; render();
      }
      if (t.id === "b-law") {
        const r = await api("GET", "/api/law-changes");
        $("#law").innerHTML = r.assessments.map((a) => `<tr><td><b>${esc(a.orgName)}</b></td><td><a href="/?a=${a.id}#sT-watch">${esc(a.name)}</a></td><td>${a.changes ? `<b>${a.changes}</b> to review<br><span class="sub">${a.items.slice(0, 5).map((i) => esc(i.name + " (" + i.type + ")")).join("; ")}${a.changes > 5 ? "; …" : ""}</span>` : "None"}</td></tr>`).join("") || '<tr><td colspan="3">No assessments yet.</td></tr>';
      }
      if (t.dataset.erase) {
        if (!t.dataset.armed) { t.dataset.armed = 1; t.textContent = S.users.find((x) => x.id === t.dataset.erase)?.canApprove ? "Confirm erase (their library approvals lapse)" : "Confirm erase"; return; }
        const u = S.users.find((x) => x.id === t.dataset.erase);
        await api("DELETE", "/api/users/" + t.dataset.erase);
        msg(`Account erased: the name and email of ${esc(u ? u.email : "the user")} are removed and the account can no longer sign in. Its anonymised activity stays in the audit trail.`, true, true);
        S.users = (await api("GET", "/api/users")).users; render();
      }
      if (t.dataset.delorg) {
        const o = S.orgs.find((x) => x.id === t.dataset.delorg);
        const typed = prompt(`This permanently deletes ${o.name}: its users, assessments, evidence files and remediation records. Export the data first if the client wants it returned.\n\nType the organisation's name to confirm:`, "");
        if (typed === null) return;
        const r = await api("DELETE", "/api/orgs/" + o.id, { confirm: typed });
        const c = r.certificate;
        msg(`Deleted ${esc(o.name)} on ${esc(new Date(c.deletedAt).toLocaleString("en-GB"))}: ${c.users} users, ${c.assessments} assessments, ${c.evidenceFiles} evidence files, ${c.evidenceRequests} evidence requests, ${c.remediationActions} remediation actions. <a href="data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(c, null, 1))}" download="deletion_certificate.json">Download the deletion certificate</a>`, true, true);
        S.orgs = (await api("GET", "/api/orgs")).orgs; S.users = (await api("GET", "/api/users")).users; render();
      }
      if (t.dataset.disable) { await api("PATCH", "/api/users/" + t.dataset.disable, { disabled: t.dataset.v === "1" }); S.users = (await api("GET", "/api/users")).users; render(); }
      if (t.id === "b-audit") {
        const org = $("#a-org").value;
        const r = await api("GET", "/api/audit" + (org ? "?org=" + org : ""));
        $("#audit").innerHTML = r.entries.map((a) => `<tr><td>${new Date(a.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</td><td>${esc(a.email || "")}</td><td>${esc(a.action.replace(/_/g, " "))}</td><td class="sub">${esc(Object.keys(a.detail || {}).length ? JSON.stringify(a.detail) : "")}</td></tr>`).join("") || '<tr><td colspan="4">Nothing recorded yet.</td></tr>';
      }
    } catch (err) { msg(err.message); }
  });
  load().catch((err) => { if (!/Sign in/.test(err.message)) document.querySelector("main").insertAdjacentHTML("afterbegin", `<div class="msg err">${esc(err.message)}</div>`); });
})();
