(function () {
  "use strict";
  const config = window.IHReviewBackend;
  const status = document.getElementById("fixture-state");
  const scriptURL = new URL("office.js", document.currentScript.src);
  const activate = (message) => {
    status.textContent = message;
    const script = Object.assign(document.createElement("script"), {src: scriptURL.href});
    script.onerror = () => { status.textContent = "The demo could not start. Please reload."; };
    document.body.appendChild(script);
  };
  const local = () => activate("Using the included sample records. Changes stay in this browser; no messages are sent.");
  if (!config || !config.url || !config.key) { local(); return; }
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 3300);
  fetch(config.url + "/rest/v1/owner_demo_fixture?slug=eq.owner-review&select=payload", {
    headers: { apikey: config.key, Accept: "application/json" }, signal: abort.signal, cache: "no-store"
  }).then(async response => {
    if (!response.ok) throw Error("Fixture unavailable");
    const result = await response.json();
    const row = result.length === 1 && result[0].payload;
    if (!row || !["applications","contacts","lists"].every(k => Array.isArray(row[k]) && row[k].length)) throw Error("Invalid fixture");
    if (![...row.applications,...row.contacts].every(r => !r.email || /@example\.(com|net|org)$/i.test(r.email.trim()))) throw Error("Non-sample address");
    ["applications","contacts","lists"].forEach(k => { window.IHOfficeFixtures[k] = row[k]; });
    activate("Sample records loaded from Supabase. Changes stay in this browser; no messages are sent.");
  }).catch(local).finally(() => clearTimeout(timer));
})();
