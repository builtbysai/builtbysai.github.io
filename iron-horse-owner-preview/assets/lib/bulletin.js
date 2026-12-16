/* Bulletin engine: audience selection, de-duplication, exclusions, simulated
   delivery and safe retries. Pure functions, no network. Works in the browser
   (window.IHBulletin) and in Node tests (module.exports).

   Nothing here sends email. "Delivery" is simulated so the club can see how
   a real provider's results would be handled before choosing one. */
(function (root) {
  "use strict";

  var REASONS = {
    lapsed: "Membership lapsed. Not a current member.",
    pending: "Application still in review. Not yet a member.",
    optedOut: "Opted out of optional updates.",
    paperOptional: "Prefers paper. Optional updates go by email only (owner to confirm).",
    bouncedOptional: "Email address bounced before. Optional updates are skipped until it is corrected.",
    noEmailOptional: "No email on file. Optional updates are email only.",
    duplicate: "Same email as another person on this send. Gets one copy."
  };

  function normEmail(e) {
    return String(e || "").trim().toLowerCase();
  }

  function validEmail(e) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  }

  /* contacts: [{id,name,email,emailStatus:'ok'|'bounced'|'none',channel:'email'|'paper'|'both',
                 optional:true|false, memberStatus:'active'|'lapsed'|'pending', mail:true|false}]
     lists:    [{id,name,source,members:[contactId]}]
     bulletin: {id, kind:'required'|'optional', listIds:[...]} */
  function buildAudience(bulletin, contacts, lists) {
    var byId = {};
    contacts.forEach(function (c) { byId[c.id] = c; });

    // 1. Union of the chosen lists, remembering every list a person came from.
    var picked = {}; // contactId -> [list names]
    var rawCount = 0;
    bulletin.listIds.forEach(function (lid) {
      var list = lists.filter(function (l) { return l.id === lid; })[0];
      if (!list) return;
      list.members.forEach(function (cid) {
        rawCount++;
        if (!byId[cid]) return;
        (picked[cid] = picked[cid] || []).push(list.name);
      });
    });

    var email = {};   // normalized email -> recipient
    var paper = [];
    var excluded = [];
    var order = [];

    Object.keys(picked).sort().forEach(function (cid) {
      var c = byId[cid];
      var via = picked[cid];
      var required = bulletin.kind === "required";

      if (c.memberStatus === "lapsed") return excluded.push({ contactId: cid, name: c.name, reason: REASONS.lapsed, via: via });
      if (c.memberStatus === "pending") return excluded.push({ contactId: cid, name: c.name, reason: REASONS.pending, via: via });
      if (!required && c.optional === false) return excluded.push({ contactId: cid, name: c.name, reason: REASONS.optedOut, via: via });

      var e = normEmail(c.email);
      var hasWorkingEmail = c.emailStatus === "ok" && validEmail(e);
      var wantsEmail = c.channel === "email" || c.channel === "both";
      var wantsPaper = c.channel === "paper" || c.channel === "both";

      if (!required) {
        if (c.channel === "paper") return excluded.push({ contactId: cid, name: c.name, reason: REASONS.paperOptional, via: via });
        if (c.emailStatus === "bounced") return excluded.push({ contactId: cid, name: c.name, reason: REASONS.bouncedOptional, via: via });
        if (!hasWorkingEmail) return excluded.push({ contactId: cid, name: c.name, reason: REASONS.noEmailOptional, via: via });
      }

      var goesByEmail = hasWorkingEmail && wantsEmail;
      var goesByPaper = required && (wantsPaper || !hasWorkingEmail);

      if (goesByEmail) {
        if (email[e]) {
          email[e].contactIds.push(cid);
          email[e].names.push(c.name);
          via.forEach(function (v) { if (email[e].via.indexOf(v) < 0) email[e].via.push(v); });
          excluded.push({ contactId: cid, name: c.name, reason: REASONS.duplicate + " (" + e + ")", via: via, merged: true });
        } else {
          email[e] = { key: bulletin.id + ":" + e, email: e, contactIds: [cid], names: [c.name], via: via.slice() };
          order.push(e);
        }
      }
      if (goesByPaper) {
        var why = !hasWorkingEmail
          ? (c.emailStatus === "bounced" ? "Email bounced, so a required notice goes on paper." : "No email on file, so a required notice goes on paper.")
          : "Asked for paper copies.";
        paper.push({ contactId: cid, name: c.name, why: why, via: via });
      }
    });

    var emailList = order.map(function (e) { return email[e]; });
    return {
      bulletinId: bulletin.id,
      kind: bulletin.kind,
      listEntries: rawCount,
      people: Object.keys(picked).length,
      email: emailList,
      paper: paper,
      excluded: excluded,
      counts: {
        listEntries: rawCount,
        uniquePeople: Object.keys(picked).length,
        emailRecipients: emailList.length,
        paperRecipients: paper.length,
        excluded: excluded.filter(function (x) { return !x.merged; }).length,
        merged: excluded.filter(function (x) { return x.merged; }).length
      }
    };
  }

  /* Deterministic stand-in for a mail provider. Addresses containing
     "bounce" fail permanently, "slow" defers on the first attempt only.
     Everything else is accepted. */
  function simulateProvider(email, attempt) {
    if (email.indexOf("bounce") >= 0) return { status: "bounced", detail: "Simulated: mailbox does not exist (permanent)." };
    if (email.indexOf("slow") >= 0 && attempt === 1) return { status: "deferred", detail: "Simulated: receiving server asked to try later (temporary)." };
    return { status: "delivered", detail: "Simulated: accepted by receiving server." };
  }

  /* outbox: {key -> {key,email,status,attempts,log:[]}} shared across sends.
     A key that is already delivered or bounced is never attempted again. */
  function send(audience, outbox, provider, now) {
    provider = provider || simulateProvider;
    var result = { attempted: [], skipped: [] };
    audience.email.forEach(function (r) {
      var rec = outbox[r.key];
      if (rec && (rec.status === "delivered" || rec.status === "bounced")) {
        result.skipped.push({ key: r.key, email: r.email, why: rec.status === "delivered" ? "Already delivered. Not sent again." : "Bounced permanently. Not retried." });
        return;
      }
      if (rec && rec.status === "sending") {
        result.skipped.push({ key: r.key, email: r.email, why: "A send is already in progress for this address." });
        return;
      }
      rec = rec || { key: r.key, email: r.email, status: "queued", attempts: 0, log: [] };
      outbox[r.key] = rec;
      rec.status = "sending";
      rec.attempts += 1;
      var out = provider(r.email, rec.attempts);
      rec.status = out.status;
      rec.log.push({ at: now || new Date().toISOString(), attempt: rec.attempts, status: out.status, detail: out.detail });
      result.attempted.push({ key: r.key, email: r.email, status: out.status });
    });
    return result;
  }

  function summarize(audience, outbox) {
    var s = { delivered: 0, deferred: 0, bounced: 0, notSent: 0, totalAttempts: 0 };
    audience.email.forEach(function (r) {
      var rec = outbox[r.key];
      if (!rec) { s.notSent++; return; }
      s.totalAttempts += rec.attempts;
      if (s[rec.status] !== undefined) s[rec.status]++;
    });
    return s;
  }

  var api = { buildAudience: buildAudience, send: send, summarize: summarize, simulateProvider: simulateProvider, normEmail: normEmail, REASONS: REASONS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.IHBulletin = api;
})(this);
