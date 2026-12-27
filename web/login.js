(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  // Only same-site paths are accepted as a destination after sign-in.
  const next = /^\/(?![\/\\])/.test(params.get("next") || "") ? params.get("next") : "/";

  function show(text, ok) { const m = $("#msg"); m.hidden = false; m.className = "msg " + (ok ? "ok" : "err"); m.textContent = text; }
  async function post(url, body) {
    const res = await fetch(url, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-DPW": "1" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(data.message || "Something went wrong."); e.code = data.error; throw e; }
    return data;
  }
  const FORMS = ["#f-login", "#f-change", "#f-terms", "#f-code", "#f-mfa"];
  function only(id) { FORMS.forEach((f) => ($(f).hidden = f !== id)); $("#sso-wrap").hidden = id !== "#f-login" || !sso; $("#msg").hidden = true; }
  let sso = null, ticket = "";
  function changeMode() { only("#f-change"); $("#cur").focus(); }
  function mfaMode(me) {
    only("#f-mfa");
    const on = me.user && me.user.mfa;
    $("#f-mfa1").hidden = on; $("#f-mfaoff").hidden = !on;
    $("#mfa-skip").hidden = !!me.mfaSetupRequired;
    if (me.mfaSetupRequired) $("#mfa-why").textContent = "Your account must use two-step sign-in. You need an authenticator app, such as Microsoft or Google Authenticator.";
    if (!me.mfaAvailable) { $("#f-mfa1").hidden = true; show("Two-step sign-in is not set up on this deployment."); }
  }
  let termsVersion = "";
  // After sign-in (and any password change), ask for acceptance of the current terms if needed.
  async function continueOrTerms() {
    const res = await fetch("/api/auth/me", { credentials: "same-origin" });
    const me = await res.json().catch(() => ({}));
    if (res.status === 401) return only("#f-login");
    if (me.user && me.user.mustChangePassword) return changeMode();
    if (me.mfaSetupRequired) return mfaMode(me);
    if (res.ok && me.termsAccepted === false) {
      termsVersion = me.termsVersion; $("#t-ver").textContent = me.termsVersion;
      return only("#f-terms");
    }
    location.href = next;
  }
  const SSO_MSG = { failed: "Single sign-on did not finish. Try again.", unavailable: "Single sign-on is not answering. Try again shortly.", no_account: "You signed in, but there is no Workbench account for you. Ask your administrator to create one with the same email address." };
  fetch("/api/auth/options").then((r) => r.json()).then((o) => { sso = o.sso; if (sso) { $("#b-sso").textContent = "Sign in with " + sso; $("#b-sso").href = "/api/auth/sso/start?next=" + encodeURIComponent(next); $("#sso-wrap").hidden = $("#f-login").hidden; } }).catch(() => {});
  if (params.get("sso")) show(SSO_MSG[params.get("sso")] || SSO_MSG.failed);
  if (params.get("mfa")) fetch("/api/auth/me", { credentials: "same-origin" }).then(async (r) => (r.ok ? mfaMode(await r.json()) : only("#f-login")));
  else if (params.get("change")) changeMode();
  else if (params.get("terms")) continueOrTerms();

  $("#f-login").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const r = await post("/api/auth/login", { email: $("#email").value.trim(), password: $("#password").value });
      if (r.mfaRequired) { ticket = r.ticket; only("#f-code"); $("#code").value = ""; $("#code").focus(); return; }
      if (r.mustChangePassword) { $("#cur").value = $("#password").value; changeMode(); show("Signed in. Choose your own password to continue.", true); }
      else await continueOrTerms();
    } catch (err) { show(err.message); }
  });

  $("#f-code").addEventListener("submit", async (e) => {
    e.preventDefault();
    try { await post("/api/auth/mfa", { ticket, code: $("#code").value }); await continueOrTerms(); }
    catch (err) { if (err.code === "ticket_expired") only("#f-login"); show(err.message); $("#code").select(); }
  });
  $("#f-mfa1").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const r = await post("/api/auth/mfa/setup", { password: $("#mfa-pw").value });
      $("#mfa-pw").value = ""; $("#msg").hidden = true;
      const q = qrcode(0, "M"); q.addData(r.uri); q.make(); $("#qr").innerHTML = q.createSvgTag({ cellSize: 5, margin: 10 });
      $("#mfa-key").textContent = r.secret.replace(/(.{4})(?=.)/g, "$1 ");
      $("#f-mfa1").hidden = true; $("#f-mfa2").hidden = false; $("#mfa-code").focus();
    } catch (err) { show(err.message); }
  });
  $("#f-mfa2").addEventListener("submit", async (e) => {
    e.preventDefault();
    try { const r = await post("/api/auth/mfa/enable", { code: $("#mfa-code").value }); $("#mfa-codes").textContent = r.recoveryCodes.join("\n"); $("#f-mfa2").hidden = true; $("#mfa-done").hidden = false; $("#msg").hidden = true; }
    catch (err) { show(err.message); }
  });
  $("#mfa-next").addEventListener("click", () => continueOrTerms());
  $("#f-mfaoff").addEventListener("submit", async (e) => {
    e.preventDefault();
    try { await post("/api/auth/mfa/disable", { password: $("#off-pw").value, code: $("#off-code").value }); location.href = "/"; }
    catch (err) { show(err.message); }
  });

  $("#f-change").addEventListener("submit", async (e) => {
    e.preventDefault();
    if ($("#new1").value !== $("#new2").value) return show("The new passwords do not match.");
    try { await post("/api/auth/password", { current: $("#cur").value, next: $("#new1").value }); await continueOrTerms(); }
    catch (err) { show(err.message); }
  });

  $("#f-terms").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!$("#t-ok").checked) return show("Tick the box to accept the terms of use.");
    try { await post("/api/auth/terms", { version: termsVersion, accept: true }); location.href = next; }
    catch (err) { show(err.message); }
  });
})();
