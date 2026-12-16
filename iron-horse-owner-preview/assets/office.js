/* Club office demo. Fictional records in this browser's storage only.
   Uses the same intake and bulletin logic the tests cover. */
(function () {
  "use strict";
  var F = window.IHOfficeFixtures, I = window.IHIntake, B = window.IHBulletin, C = window.IHClub;
  var KEY = "ih-owner-review-office-v2", PUB = "ih-owner-review-public-v2";
  function $(s, el) { return (el || document).querySelector(s); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function nowIso() { return new Date().toISOString(); }
  function when(iso) { return new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso)); }

  var S = load(KEY, null) || { applications: clone(F.applications), contacts: clone(F.contacts), lists: clone(F.lists), outbox: {}, audit: [], role: "chair", sel: "A-101", bulletin: null };
  function persist() { save(KEY, S); }
  function role() { return F.roles[S.role]; }
  function can(p) { return role().can.indexOf(p) >= 0; }
  function audit(action, detail) { S.audit.unshift({ at: nowIso(), by: role().label, action: action, detail: detail }); persist(); }

  // ---------- tabs (keyboard: arrows, Home, End) ----------
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  function selectTab(t, focus) {
    tabs.forEach(function (x) {
      var on = x === t;
      x.setAttribute("aria-selected", String(on)); x.tabIndex = on ? 0 : -1;
      document.getElementById(x.getAttribute("aria-controls")).hidden = !on;
    });
    if (focus) t.focus();
    location.hash = t.id.slice(2);
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { selectTab(t); });
    t.addEventListener("keydown", function (e) {
      var j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null;
      if (j === null) return;
      e.preventDefault(); selectTab(tabs[(j + tabs.length) % tabs.length], true);
    });
  });

  // ---------- role ----------
  var roleSel = $("#role");
  roleSel.value = S.role;
  roleSel.addEventListener("change", function () { S.role = roleSel.value; persist(); renderAll(); });

  // ---------- applications ----------
  function ctx() { return { records: S.applications, membershipStatus: (load(PUB, {}).membership || C.membership).state }; }
  function renderAppList() {
    $("#app-list").innerHTML = S.applications.map(function (a) {
      var n = I.contradictions(a, ctx()).length;
      var label = I.CLOSED[a.status] ? I.CLOSED[a.status] : (I.STEPS[I.stepIndex(a.status)] || {}).label;
      return '<li><button type="button" data-app="' + esc(a.id) + '"' + (a.id === S.sel ? ' aria-current="true"' : '') + '><strong>' + esc(a.id) + ' · ' + esc(a.name) + '</strong><small>' + esc(label) + '</small>' + (n ? '<small class="warn-count">' + n + ' problem' + (n > 1 ? "s" : "") + ' to fix</small>' : '') + '</button></li>';
    }).join("");
  }
  $("#app-list").addEventListener("click", function (e) {
    var b = e.target.closest("[data-app]"); if (!b) return;
    S.sel = b.getAttribute("data-app"); persist(); renderApps();
    var h = $("#app-detail h3"); if (h) h.focus();
  });

  var ACTIONS = {
    received: [["start_check", "Start paperwork check", "applications.edit"]],
    checking: [["send_to_board", "Send to the board", "applications.edit"]],
    board_review: [["approve", "Approve", "applications.decide"], ["decline", "Not approved", "applications.decide"]],
    approved: [["schedule_orientation", "Schedule orientation", "applications.edit"], ["complete_orientation", "Record orientation done", "applications.edit"]]
  };

  function renderAppDetail() {
    var a = S.applications.filter(function (x) { return x.id === S.sel; })[0];
    var el = $("#app-detail");
    if (!a) { el.innerHTML = ""; return; }
    var i = I.stepIndex(a.status);
    var track = I.STEPS.map(function (s, k) { return '<li class="' + (k < i ? "done" : k === i ? "now" : "") + '">' + esc(s.label) + '</li>'; }).join("");
    if (I.CLOSED[a.status]) track += '<li class="now">' + esc(I.CLOSED[a.status]) + '</li>';
    var problems = I.contradictions(a, ctx());
    var edit = can("applications.edit");
    var checklist = can("applications.edit") || can("applications.decide")
      ? '<fieldset><legend>Paperwork (record only that it was seen)</legend>' + I.CHECKLIST.map(function (c) {
          return '<label class="choice"><input type="checkbox" data-check="' + c.id + '"' + (a.checklist && a.checklist[c.id] ? " checked" : "") + (edit && a.status === "checking" ? "" : " disabled") + '> <span>' + esc(c.label) + '</span></label>';
        }).join("") + '</fieldset>'
      : '<p class="source">Paperwork: membership chair and board only.</p>';
    var o = a.orientation || {};
    var orient = a.status === "approved" || a.status === "active"
      ? '<fieldset><legend>Orientation (in person)</legend>' +
        '<p>' + (o.date ? "Scheduled: " + esc(o.date.slice(0, 10)) : "Not scheduled yet.") + '</p>' +
        '<label class="choice"><input type="checkbox" data-orient="originalsVerified"' + (o.originalsVerified ? " checked" : "") + (edit && a.status === "approved" ? "" : " disabled") + '> <span>Original application and documents checked <span class="paper">Paper</span></span></label>' +
        '<label class="choice"><input type="checkbox" data-orient="paymentRecorded"' + (o.paymentRecorded ? " checked" : "") + (edit && a.status === "approved" ? "" : " disabled") + '> <span>Dues paid by check or cash and recorded by the treasurer <span class="paper">Paper</span></span></label></fieldset>'
      : "";
    var buttons = (ACTIONS[a.status] || []).map(function (x) {
      var allowed = can(x[2]);
      return '<button class="btn' + (x[0] === "decline" ? " btn-quiet" : "") + '" type="button" data-act="' + x[0] + '"' + (allowed ? "" : ' disabled aria-disabled="true" title="Your role can\'t do this step"') + '>' + esc(x[1]) + '</button>';
    }).join("");
    var canWithdraw = !I.CLOSED[a.status] && a.status !== "active" && can("applications.edit");
    el.innerHTML =
      '<h3 tabindex="-1">' + esc(a.id) + ' · ' + esc(a.name) + '</h3>' +
      '<p class="source">' + esc(a.email.trim()) + ' · received ' + esc(a.received) + '</p>' +
      '<ol class="track" aria-label="Progress">' + track + '</ol>' +
      (problems.length ? '<div class="feed-note feed-error" role="status"><strong>These facts can\'t all be true:</strong><ul>' + problems.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join("") + '</ul>Fix the record before it moves on.</div>' : '') +
      checklist + orient +
      '<div class="actions">' + buttons + (canWithdraw ? '<button class="btn btn-quiet" type="button" data-act="withdraw">Close: withdrawn or duplicate</button>' : '') + '</div>' +
      '<p id="act-msg" role="alert" class="err"></p>' +
      '<h4>History</h4><ul>' + (a.history || []).slice().reverse().map(function (h) { return '<li>' + esc(when(h.at)) + ' · ' + esc(h.by) + ': ' + esc(h.note || h.action) + '</li>'; }).join("") + '</ul>';
  }

  $("#app-detail").addEventListener("change", function (e) {
    var a = S.applications.filter(function (x) { return x.id === S.sel; })[0];
    var c = e.target.getAttribute("data-check"), o = e.target.getAttribute("data-orient");
    if (c) { a.checklist[c] = e.target.checked; audit("Paperwork", a.id + ": " + c + " = " + (e.target.checked ? "seen" : "not seen")); }
    if (o) { a.orientation = a.orientation || {}; a.orientation[o] = e.target.checked; audit("Orientation", a.id + ": " + o + " = " + e.target.checked); }
    renderAppList();
    var probs = $("#app-detail .feed-error"); // refresh problems without losing focus
    var p = I.contradictions(a, ctx());
    if (probs && !p.length) probs.remove();
  });
  $("#app-detail").addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]"); if (!b || b.disabled) return;
    var idx = -1; S.applications.forEach(function (x, k) { if (x.id === S.sel) idx = k; });
    var res = I.advance(S.applications[idx], b.getAttribute("data-act"), role().label, nowIso());
    if (!res.ok) { $("#act-msg").textContent = res.error; return; }
    S.applications[idx] = res.record;
    audit("Application", S.sel + ": " + b.textContent);
    if (res.record.status === "active") {
      var r = res.record;
      if (!S.contacts.some(function (c) { return B.normEmail(c.email) === B.normEmail(r.email); })) {
        S.contacts.push({ id: "c-" + r.id, name: r.name, email: r.email.trim(), emailStatus: "ok", channel: "email", optional: true, memberStatus: "active" });
        S.lists[0].members.push("c-" + r.id);
        audit("Contact register", r.name + " added to Members 2026 with email preference.");
      }
    }
    persist(); renderApps();
    var h = $("#app-detail h3"); if (h) h.focus();
  });
  function renderApps() { renderAppList(); renderAppDetail(); }

  // ---------- bulletin ----------
  function renderListPicker() {
    // Keep what the secretary ticked; refresh the entry counts after a new member joins a list.
    var box = $("#b-lists"), had = box.querySelectorAll('input[name="list"]').length, on = {};
    box.querySelectorAll('input[name="list"]:checked').forEach(function (x) { on[x.value] = true; });
    box.innerHTML = S.lists.map(function (l, k) {
      var checked = had ? !!on[l.id] : true;
      return '<label class="choice"><input type="checkbox" name="list" value="' + l.id + '"' + (checked ? " checked" : "") + '> <span><strong>' + esc(l.name) + '</strong> ' + l.members.length + ' entries · ' + esc(l.source) + '</span></label>';
    }).join("");
  }
  function currentBulletin() {
    var kind = $('input[name="kind"]:checked').value;
    var ids = Array.prototype.slice.call(document.querySelectorAll('input[name="list"]:checked')).map(function (x) { return x.value; });
    var subj = $("#b-subject").value.trim();
    // Same subject, kind and lists = same bulletin, so a repeat click can't make a second send.
    var id = "B-" + hash(kind + "|" + subj + "|" + ids.join(","));
    return { id: id, kind: kind, listIds: ids, subject: subj, body: $("#b-body").value };
  }
  function listName(id) { var l = S.lists.filter(function (x) { return x.id === id; })[0]; return l ? l.name : id; }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) | 0; } return (h >>> 0).toString(36).toUpperCase(); }
  function stepper(n) { document.querySelectorAll(".stepper li").forEach(function (li) { li.classList.toggle("on", +li.getAttribute("data-s") === n); }); }

  $("#b-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var b = currentBulletin();
    if (!b.listIds.length) { $("#b-preview-out").innerHTML = '<p class="err" role="alert">Pick at least one list.</p>'; return; }
    var aud = B.buildAudience(b, S.contacts, S.lists);
    S.bulletin = { b: b, aud: aud }; persist();
    audit("Bulletin", "Previewed " + b.id + " (" + b.kind + ")");
    renderPreview(); stepper(2);
    $("#b-preview-out h3").focus();
  });

  function renderPreview() {
    if (!S.bulletin) { $("#b-preview-out").innerHTML = ""; $("#b-send-out").innerHTML = ""; return; }
    var b = S.bulletin.b, a = S.bulletin.aud, k = a.counts;
    var editable = can("bulletins.edit");
    $("#b-preview-out").innerHTML =
      '<h3 tabindex="-1">Recipient preview: ' + esc(b.subject) + '</h3>' +
      '<p class="source">' + (b.kind === "required" ? "Required member notice" : "Optional update") + ' · bulletin ' + esc(b.id) + '</p>' +
      '<div class="funnel"><div><b>' + k.listEntries + '</b><span>list entries</span></div><div><b>' + k.uniquePeople + '</b><span>contact records</span></div><div><b>' + k.emailRecipients + '</b><span>email copies</span></div><div><b>' + k.paperRecipients + '</b><span>paper copies</span></div></div>' +
      '<p>' + k.listEntries + ' list entries collapse to ' + k.uniquePeople + ' contact records. ' + k.merged + ' records share an address with another record and are merged. ' + k.excluded + ' ineligible records are left out, with reasons below.</p>' +
      '<h4>Email recipients (' + a.email.length + ')</h4><div class="table-wrap"><table><thead><tr><th scope="col">Address</th><th scope="col">People</th><th scope="col">On lists</th></tr></thead><tbody>' +
      a.email.map(function (r) { return '<tr><td>' + esc(r.email) + '</td><td>' + esc(r.names.join(", ")) + '</td><td>' + esc(r.via.map(listName).join(", ")) + '</td></tr>'; }).join("") + '</tbody></table></div>' +
      '<h4>Paper copies to mail (' + a.paper.length + ')</h4>' + (a.paper.length ? '<div class="table-wrap"><table><thead><tr><th scope="col">Member</th><th scope="col">Why paper</th></tr></thead><tbody>' + a.paper.map(function (p) { return '<tr><td>' + esc(p.name) + '</td><td>' + esc(p.why) + '</td></tr>'; }).join("") + '</tbody></table></div>' : '<p class="muted">None. Optional updates are email only.</p>') +
      '<h4>Left out or merged (' + a.excluded.length + ')</h4><div class="table-wrap"><table><thead><tr><th scope="col">Person</th><th scope="col">Reason</th></tr></thead><tbody>' + a.excluded.map(function (x) { return '<tr><td>' + esc(x.name) + '</td><td>' + esc(x.reason) + '</td></tr>'; }).join("") + '</tbody></table></div>' +
      '<div class="actions"><button class="btn btn-gold" type="button" id="b-send"' + (editable ? "" : " disabled") + '>Run delivery rehearsal for ' + a.email.length + ' addresses</button>' + (editable ? "" : '<span class="source">Only the secretary can send bulletins.</span>') + '</div>';
    renderSend();
  }

  var sending = false;
  $("#b-preview-out").addEventListener("click", function (e) {
    if (e.target.id !== "b-send" || sending || !can("bulletins.edit")) return;
    sending = true; e.target.disabled = true; // a double click is ignored
    var res = B.send(S.bulletin.aud, S.outbox, null, nowIso());
    S.lastRun = res;
    audit("Bulletin", S.bulletin.b.id + ": attempted " + res.attempted.length + ", skipped " + res.skipped.length);
    res.attempted.forEach(function (r) {
      if (r.status !== "bounced") return;
      S.contacts.forEach(function (c) { if (B.normEmail(c.email) === r.email) c.emailStatus = "bounced"; });
      audit("Contact register", r.email + " marked bounced. Required notices will go on paper until it's corrected.");
    });
    persist(); stepper(3); renderSend();
    setTimeout(function () { sending = false; e.target.disabled = false; }, 400);
    $("#b-send-out h3").focus();
  });

  function renderSend() {
    var el = $("#b-send-out");
    if (!S.bulletin) { el.innerHTML = ""; return; }
    var aud = S.bulletin.aud, sum = B.summarize(aud, S.outbox);
    if (sum.notSent === aud.email.length) { el.innerHTML = ""; return; }
    var rows = aud.email.map(function (r) {
      var rec = S.outbox[r.key]; if (!rec) return '<tr><td>' + esc(r.email) + '</td><td>Not sent</td><td>0</td><td></td></tr>';
      var last = rec.log[rec.log.length - 1];
      return '<tr><td>' + esc(r.email) + '</td><td class="st-' + rec.status + '">' + esc(rec.status) + '</td><td>' + rec.attempts + '</td><td>' + esc(last.detail) + '</td></tr>';
    }).join("");
    var run = S.lastRun || { attempted: [], skipped: [] };
    el.innerHTML = '<h3 tabindex="-1">Simulated delivery</h3>' +
      '<p class="feed-note feed-warn">Simulated. Nothing left this browser.</p>' +
      '<p><strong>' + sum.delivered + '</strong> delivered · <strong>' + sum.deferred + '</strong> waiting to retry · <strong>' + sum.bounced + '</strong> bounced · ' + sum.totalAttempts + ' attempts in all.</p>' +
      (run.skipped.length ? '<p>Last run skipped ' + run.skipped.length + ' address' + (run.skipped.length > 1 ? "es" : "") + ' that already had a final result, so nobody got a second copy.</p>' : '') +
      '<div class="table-wrap"><table><thead><tr><th scope="col">Address</th><th scope="col">Result</th><th scope="col">Attempts</th><th scope="col">Detail</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      (sum.deferred ? '<p>Press <strong>Run delivery rehearsal</strong> again to retry. Only the ' + sum.deferred + ' waiting address' + (sum.deferred > 1 ? "es are" : " is") + ' tried. Delivered and bounced addresses are skipped.</p>' : '<p>The rehearsal is complete. Running it again adds no delivery attempts.</p>') +
      (sum.bounced ? '<p>Bounced addresses are marked in the contact register. For required notices they move to the paper list until someone corrects them.</p>' : '');
  }

  // ---------- lists and audit ----------
  function renderLists() {
    var byId = {}; S.contacts.forEach(function (c) { byId[c.id] = c; });
    $("#lists-out").innerHTML = '<div class="table-wrap"><table><thead><tr><th scope="col">List</th><th scope="col">Kept in</th><th scope="col">Entries</th></tr></thead><tbody>' +
      S.lists.map(function (l) { return '<tr><th scope="row">' + esc(l.name) + '</th><td>' + esc(l.source) + '</td><td>' + l.members.map(function (id) { var c = byId[id]; return c ? esc(c.name) + (c.memberStatus !== "active" ? " (" + c.memberStatus + ")" : "") + (c.emailStatus === "bounced" ? " (bounced)" : "") : ""; }).join(", ") + '</td></tr>'; }).join("") + '</tbody></table></div>';
    $("#audit-out").innerHTML = S.audit.length ? '<div class="table-wrap"><table><thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">What</th></tr></thead><tbody>' + S.audit.slice(0, 40).map(function (x) { return '<tr><td class="nowrap">' + esc(when(x.at)) + '</td><td>' + esc(x.by) + '</td><td>' + esc(x.action) + ': ' + esc(x.detail) + '</td></tr>'; }).join("") + '</tbody></table></div>' : '<p class="muted">Nothing yet.</p>';
  }

  // ---------- settings ----------
  function renderSettings() {
    var pub = load(PUB, {});
    var m = Object.assign({}, C.membership, pub.membership || {});
    $("#s-state").value = m.state; $("#s-next").value = m.nextStep; $("#s-confirmed").checked = !!m.ownerConfirmed;
    var canStatus = can("status.edit"), canNotice = can("notices.edit");
    Array.prototype.forEach.call($("#s-form").elements, function (x) { x.disabled = !canStatus; });
    Array.prototype.forEach.call($("#n-form").elements, function (x) { x.disabled = !canNotice; });
  }
  var LABELS = { accepting: "Accepting applications", waitlist: "Wait list: applications are queued", paused: "Not accepting applications right now" };
  // Suggested next step for each status, so a status change can't leave the old instructions behind.
  var NEXT = {
    accepting: C.membership.nextStep,
    waitlist: "Email the club to join the wait list.",
    paused: "Check back for the next opening."
  };
  $("#s-state").addEventListener("change", function () {
    var cur = $("#s-next").value.trim(), isDefault = Object.keys(NEXT).some(function (k) { return NEXT[k] === cur; });
    if (!cur || isDefault) $("#s-next").value = NEXT[$("#s-state").value];
    else $("#s-saved").textContent = "Check the next step still matches this status.";
  });
  $("#s-form").addEventListener("submit", function (e) {
    e.preventDefault(); if (!can("status.edit")) return;
    var pub = load(PUB, {});
    pub.membership = { state: $("#s-state").value, label: LABELS[$("#s-state").value], nextStep: $("#s-next").value.trim(), source: "Club office (demo)", asOf: new Date().toISOString().slice(0, 10), ownerConfirmed: $("#s-confirmed").checked };
    save(PUB, pub); audit("Membership status", pub.membership.label);
    renderAll(); $("#s-saved").textContent = "Saved in this browser. The preview home and Membership pages now show " + pub.membership.label + ".";
  });
  $("#n-form").addEventListener("submit", function (e) {
    e.preventDefault(); if (!can("notices.edit")) return;
    var pub = load(PUB, {}); pub.notices = pub.notices || [];
    pub.notices.push({ id: "n-" + Date.now(), date: $("#n-date").value || null, kind: "notice", title: $("#n-title").value.trim(), body: $("#n-body").value.trim(), demo: true });
    save(PUB, pub); audit("Notice", $("#n-title").value.trim());
    e.target.reset(); renderAll();
  });
  $("#reset").addEventListener("click", function () {
    if (!confirm("Reset all demo records, lists, notices and status?")) return;
    localStorage.removeItem(KEY); localStorage.removeItem(PUB); location.reload();
  });

  function renderAll() {
    var none = S.role === "member";
    $("#no-access").hidden = !none; $("#office-app").hidden = none;
    renderListPicker(); renderApps(); renderPreview(); renderLists(); renderSettings();
  }

  renderAll();
  var start = tabs.filter(function (t) { return "#" + t.id.slice(2) === location.hash; })[0];
  if (start) selectTab(start);
  if (S.bulletin) stepper(S.outbox && Object.keys(S.outbox).length ? 3 : 2); else stepper(1);
})();
