/* RSO schedule FIXTURE. Not the club's calendar.
   Shaped like what the club's public Google calendar showed on Dec 15, 2026
   (shift times and a holiday closure), with volunteers' names removed.
   Dates are relative to today so the demo never looks stale by accident.
   Real use: the club's own calendar, read through a small server-side
   relay (see docs/HANDOFF.md). */
window.IHScheduleFixture = {
  source: "Sample schedule (fixture). Not the club's calendar.",
  shifts: [
    { dayOffset: 0, start: "12:00", end: "16:00", title: "RSO on duty" },
    { dayOffset: 1, start: "09:00", end: "12:00", title: "RSO on duty" },
    { dayOffset: 2, start: "13:00", end: "16:00", title: "RSO on duty" },
    { dayOffset: 5, start: "13:00", end: "16:00", title: "RSO on duty" },
    { dayOffset: 12, start: "13:00", end: "16:00", title: "RSO on duty" },
    { dayOffset: 15, start: "09:00", end: "12:00", title: "RSO on duty" }
  ],
  closures: [
    { date: "2026-12-25", title: "Range closed: Christmas" },
    { date: "2027-03-28", title: "Range closed: Easter" }
  ]
};
