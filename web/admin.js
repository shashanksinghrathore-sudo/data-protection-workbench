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
      <td>${esc(o.dataRegion)}</td><td>${pa ? `<label style="display:inline;font-weight:400"><input type="checkbox" style="width:auto" data-ai="${o.id}" ${o.aiEnabled ? "checked" : ""}> Allowed</label>` : (o.aiEnabled ? "Allowed" : "Off")}</td><td></td></tr>`).join("") || '<tr><td colspan="4">No organisations yet.</td></tr>';
    // User form
    $("#u-role").innerHTML = MANAGES[S.me.role].map((r) => `<option value="${r}">${esc(ROLE[r])}</option>`).join("");
    $("#u-org").innerHTML = S.orgs.map((o) => `<option value="${o.id}">${esc(o.name)}</option>`).join("");
    syncOrgField();
    $("#users").innerHTML = S.users.map((u) => {
      const mine = u.id === S.me.id;
      const can = !mine && MANAGES[S.me.role].includes(u.role);
      return `<tr><td><b>${esc(u.name || u.email)}</b><br><span class="sub">${esc(u.email)}</span>${u.disabled ? ' <span class="tag">Disabled</span>' : ""}${u.mustChangePassword ? ' <span class="tag">Temporary password</span>' : ""}</td>
        <td>${esc(ROLE[u.role])}</td><td>${esc(u.orgId ? orgName(u.orgId) : u.role === "consultant" ? u.assignedOrgs.map(orgName).join(", ") || "None assigned" : "All")}</td>
        <td>${u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "Never"}</td>
        <td>${can ? `<button class="btn sm" data-reset="${u.id}" type="button">Reset password</button> <button class="btn sm" data-disable="${u.id}" data-v="${u.disabled ? "0" : "1"}" type="button">${u.disabled ? "Enable" : "Disable"}</button>` : ""}</td></tr>`;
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
      if (t.dataset.ai) { await api("PATCH", "/api/orgs/" + t.dataset.ai, { aiEnabled: t.checked }); }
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
