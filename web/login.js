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
    if (!res.ok) throw new Error(data.message || "Something went wrong.");
    return data;
  }
  function changeMode() { $("#f-login").hidden = true; $("#f-change").hidden = false; $("#cur").focus(); }
  if (params.get("change")) changeMode();

  $("#f-login").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const r = await post("/api/auth/login", { email: $("#email").value.trim(), password: $("#password").value });
      if (r.mustChangePassword) { $("#cur").value = $("#password").value; changeMode(); show("Signed in. Choose your own password to continue.", true); }
      else location.href = next;
    } catch (err) { show(err.message); }
  });

  $("#f-change").addEventListener("submit", async (e) => {
    e.preventDefault();
    if ($("#new1").value !== $("#new2").value) return show("The new passwords do not match.");
    try { await post("/api/auth/password", { current: $("#cur").value, next: $("#new1").value }); location.href = next; }
    catch (err) { show(err.message); }
  });
})();
