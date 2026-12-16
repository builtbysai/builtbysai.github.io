/* FICTIONAL office records for the demo. Every name is invented and every
   address uses the reserved example.org / example.com / example.net domains,
   which cannot receive mail. No real member data belongs in this file. */
window.IHOfficeFixtures = {
  applications: [
    { id: "A-101", name: "Jordan Example", email: "jordan.example@example.org", received: "2026-12-14", status: "received", checklist: {}, orientation: {}, history: [{ at: "2026-12-14T15:02:00-05:00", by: "Club inbox", action: "received", note: "Email with application PDF attached. Logged by the membership chair." }] },
    { id: "A-102", name: "Casey Sample", email: "casey.sample@example.net", received: "2026-12-02", status: "board_review", checklist: { applicationSigned: true, waiverSigned: true, nraProofSeen: true, firearmsIdSeen: true, govIdSeen: true }, orientation: {}, history: [{ at: "2026-12-02T10:00:00-05:00", by: "Club inbox", action: "received" }, { at: "2026-12-05T19:30:00-05:00", by: "Membership chair", action: "send_to_board", note: "Sent to the board." }] },
    { id: "A-103", name: "Riley Placeholder", email: "riley.placeholder@example.com", received: "2026-10-20", status: "active", badgeIssued: true, checklist: { applicationSigned: true, waiverSigned: true, nraProofSeen: true, firearmsIdSeen: true, govIdSeen: true }, decision: { result: "approved", by: "Board", at: "2026-10-28" }, orientation: { date: "2026-11-07", attended: false, originalsVerified: false, paymentRecorded: true }, history: [{ at: "2026-11-07T12:00:00-05:00", by: "Spreadsheet import", action: "import", note: "Imported from an old spreadsheet row with mixed-up columns." }] },
    { id: "A-104", name: "Jordan Example", email: " Jordan.Example@Example.org", received: "2026-12-14", status: "received", checklist: {}, orientation: {}, history: [{ at: "2026-12-14T21:41:00-05:00", by: "Club inbox", action: "received", note: "Second email from the same person, sent again because they hadn't heard back." }] }
  ],

  contacts: [
    { id: "c01", name: "Avery Example", email: "avery@example.org", emailStatus: "ok", channel: "email", optional: true, memberStatus: "active" },
    { id: "c02", name: "Blake Example", email: "blake@example.org", emailStatus: "ok", channel: "both", optional: true, memberStatus: "active" },
    { id: "c03", name: "Casey Family", email: "family.example@example.com", emailStatus: "ok", channel: "email", optional: true, memberStatus: "active" },
    { id: "c04", name: "Drew Family", email: " Family.Example@example.com", emailStatus: "ok", channel: "email", optional: true, memberStatus: "active" },
    { id: "c05", name: "Emery Example", email: "", emailStatus: "none", channel: "paper", optional: true, memberStatus: "active" },
    { id: "c06", name: "Finley Example", email: "finley.slow@example.net", emailStatus: "ok", channel: "email", optional: false, memberStatus: "active" },
    { id: "c07", name: "Gray Example", email: "gray@example.org", emailStatus: "bounced", channel: "email", optional: true, memberStatus: "active" },
    { id: "c08", name: "Harper Example", email: "harper.bounce@example.com", emailStatus: "ok", channel: "email", optional: true, memberStatus: "active" },
    { id: "c09", name: "Indy Example", email: "indy@example.org", emailStatus: "ok", channel: "paper", optional: true, memberStatus: "active" },
    { id: "c10", name: "Jules Example", email: "jules@example.org", emailStatus: "ok", channel: "email", optional: true, memberStatus: "lapsed" },
    { id: "c11", name: "Kai Example", email: "kai@example.net", emailStatus: "ok", channel: "email", optional: true, memberStatus: "pending" },
    { id: "c12", name: "Lane Example", email: "lane.slow@example.org", emailStatus: "ok", channel: "email", optional: true, memberStatus: "active" },
    { id: "c13", name: "Avery Example (second record)", email: "AVERY@example.org ", emailStatus: "ok", channel: "email", optional: true, memberStatus: "active" }
  ],

  lists: [
    { id: "L1", name: "Members 2026", source: "Contact group in the club mailbox (assumed; to confirm)", members: ["c01", "c02", "c03", "c04", "c05", "c06", "c07", "c08", "c09", "c10", "c11"] },
    { id: "L2", name: "RSO volunteers", source: "RSO sign-up sheet", members: ["c01", "c06", "c12", "c13"] },
    { id: "L3", name: "Family memberships", source: "Membership chair's spreadsheet", members: ["c03", "c04"] },
    { id: "L4", name: "2027 renewals not yet paid", source: "Membership chair's spreadsheet", members: ["c02", "c05", "c08", "c10"] }
  ],

  roles: {
    chair: { label: "Membership chair", can: ["applications.edit", "contacts.view", "status.edit", "bulletins.view", "audit.view"] },
    secretary: { label: "Secretary (bulletins)", can: ["applications.view", "contacts.view", "bulletins.edit", "notices.edit", "audit.view"] },
    board: { label: "Board member", can: ["applications.view", "applications.decide", "contacts.view", "bulletins.view", "audit.view"] },
    member: { label: "Member (no office access)", can: [] }
  }
};
