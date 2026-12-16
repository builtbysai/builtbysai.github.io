/* Application intake: the steps the club's own form and Membership page
   describe, as a record that only moves forward when its step is done.
   Records "seen" and "who / when", never ID numbers, scans or check numbers.
   Pure functions; window.IHIntake in the browser, module.exports in Node. */
(function (root) {
  "use strict";

  var STEPS = [
    { id: "received", label: "Application received by email" },
    { id: "checking", label: "Membership chair checks the paperwork" },
    { id: "board_review", label: "Board reviews" },
    { id: "approved", label: "Approved. Orientation to schedule" },
    { id: "active", label: "Orientation done. Member" }
  ];
  var CLOSED = { declined: "Not approved. Payment refunded if taken.", withdrawn: "Closed: withdrawn or a duplicate." };

  // What the club's application and rule sheet ask for. "Seen" only.
  var CHECKLIST = [
    { id: "applicationSigned", label: "Signed application" },
    { id: "waiverSigned", label: "Signed release and waiver" },
    { id: "nraProofSeen", label: "NRA membership proof seen" },
    { id: "firearmsIdSeen", label: "NJ Firearms ID (or accepted equivalent) seen" },
    { id: "govIdSeen", label: "Driver's license or government ID seen" }
  ];

  function stepIndex(status) {
    for (var i = 0; i < STEPS.length; i++) if (STEPS[i].id === status) return i;
    return -1;
  }

  function checklistDone(r) {
    return CHECKLIST.every(function (c) { return r.checklist && r.checklist[c.id] === true; });
  }

  function missing(r) {
    return CHECKLIST.filter(function (c) { return !(r.checklist && r.checklist[c.id]); }).map(function (c) { return c.label; });
  }

  // Every combination of facts that cannot all be true at once.
  function contradictions(r, ctx) {
    var out = [];
    var i = stepIndex(r.status);
    var o = r.orientation || {};
    if (i >= stepIndex("board_review") && !checklistDone(r)) out.push("Sent to the board with paperwork missing: " + missing(r).join(", ") + ".");
    if (i >= stepIndex("approved") && !(r.decision && r.decision.result === "approved")) out.push("Marked approved but no board decision is recorded.");
    if (r.status === "active" && !o.attended) out.push("Marked as a member but orientation is not recorded as attended.");
    if (r.status === "active" && !o.originalsVerified) out.push("Marked as a member but original documents were not checked at orientation.");
    if (r.status === "active" && !o.paymentRecorded) out.push("Marked as a member but no payment is recorded.");
    if (r.badgeIssued && !o.attended) out.push("Badge recorded as issued before orientation.");
    if (r.status === "declined" && o.paymentRecorded && !r.refundRecorded) out.push("Not approved, but payment was taken and no refund is recorded.");
    if (r.decision && r.decision.result === "declined" && i >= stepIndex("approved")) out.push("Board decision says not approved, but the record moved past review.");
    if (ctx && ctx.membershipStatus === "paused" && r.status === "received") out.push("Membership is marked not accepting applications, but a new application was logged as received.");
    if (ctx && ctx.records && !CLOSED[r.status]) {
      var e = String(r.email || "").trim().toLowerCase();
      var dupes = ctx.records.filter(function (x) { return x.id !== r.id && String(x.email || "").trim().toLowerCase() === e && !CLOSED[x.status]; });
      if (e && dupes.length) out.push("Another open application uses the same email (" + dupes.map(function (d) { return d.id; }).join(", ") + ").");
    }
    return out;
  }

  // Guarded moves. Returns {ok, record, error}. Never mutates the input.
  function advance(r, action, by, at) {
    var n = JSON.parse(JSON.stringify(r));
    n.history = n.history || [];
    function fail(msg) { return { ok: false, record: r, error: msg }; }
    function done(note) { n.history.push({ at: at, by: by, action: action, note: note }); return { ok: true, record: n }; }

    switch (action) {
      case "start_check":
        if (n.status !== "received") return fail("Only a newly received application can be checked.");
        n.status = "checking"; return done("Paperwork check started.");
      case "send_to_board":
        if (n.status !== "checking") return fail("Check the paperwork first.");
        if (!checklistDone(n)) return fail("Missing: " + missing(n).join(", ") + ".");
        n.status = "board_review"; return done("Sent to the board.");
      case "approve":
        if (n.status !== "board_review") return fail("Only the board can approve, after review.");
        n.decision = { result: "approved", by: by, at: at };
        n.status = "approved"; return done("Approved by the board.");
      case "decline":
        if (n.status !== "board_review") return fail("A decision is made at board review.");
        n.decision = { result: "declined", by: by, at: at };
        n.status = "declined"; return done("Not approved.");
      case "schedule_orientation":
        if (n.status !== "approved") return fail("Orientation is scheduled after approval.");
        n.orientation = n.orientation || {};
        n.orientation.date = at; return done("Orientation scheduled. Applicant told to bring originals and a check or cash.");
      case "complete_orientation":
        if (n.status !== "approved") return fail("Orientation comes after approval.");
        if (!(n.orientation && n.orientation.date)) return fail("Schedule the orientation first.");
        if (!(n.orientation.originalsVerified && n.orientation.paymentRecorded)) return fail("Record that originals were checked and payment was taken (on paper) first.");
        n.orientation.attended = true;
        n.status = "active"; return done("Orientation attended. Now a member.");
      case "withdraw":
        if (CLOSED[n.status] || n.status === "active") return fail("This application is already closed.");
        n.status = "withdrawn"; return done("Closed as withdrawn or a duplicate.");
      default:
        return fail("Unknown step.");
    }
  }

  var api = { STEPS: STEPS, CLOSED: CLOSED, CHECKLIST: CHECKLIST, advance: advance, contradictions: contradictions, missing: missing, stepIndex: stepIndex };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.IHIntake = api;
})(this);
