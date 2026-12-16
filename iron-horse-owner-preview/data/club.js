/* Club facts used by the public pages. Each fact names where it came from and
   when it was checked. Items marked confirm:true conflict somewhere on the
   club's own site and need the owner's word before going live. */
window.IHClub = {
  checked: "2026-12-15",
  name: "Iron Horse Gun & Archery Club",
  founded: 1947,
  place: { label: "Sicklerville, NJ", lat: 39.717, lon: -74.969, tz: "America/New_York", note: "Town-level coordinates, same place name the club's weather box uses." },
  address: { physical: "2685 Garwood Rd, Sicklerville, NJ 08081", physicalNote: "Physical address. No mail.", mail: "PO Box 340, Blackwood, NJ 08012" },
  email: "IronHorseGunClub@gmail.com",
  official: {
    home: "https://ironhorsegunclub.com/",
    membership: "https://ironhorsegunclub.com/membership-1",
    forms: "https://ironhorsegunclub.com/range-rules-%26-etiquette-1",
    calendar: "https://ironhorsegunclub.com/calendar",
    about: "https://ironhorsegunclub.com/about-us-1",
    nra: "https://membership.nra.org/recruiters/join/XI042384",
    facebook: "https://www.facebook.com/groups/1567274403518234/"
  },

  /* One authoritative membership status. Every page reads this object; the
     office demo can change it and every page follows. */
  membership: {
    state: "accepting",            // accepting | waitlist | paused
    label: "Accepting applications",
    nextStep: "Apply by email. Orientation and the waiver are in person.",
    source: "Club Membership page",
    sourceUrl: "https://ironhorsegunclub.com/membership-1",
    asOf: "2026-12-15",
    ownerConfirmed: false
  },

  hours: [
    { days: "Monday to Saturday", time: "9:00 AM to 30 minutes before sunset" },
    { days: "Sunday", time: "1:00 PM to 30 minutes before sunset" }
  ],
  closedDays: "Easter, Thanksgiving, Christmas and Timber Creek High School graduation day",
  hoursSource: "Club rule sheet 2026-2027 (v2)",

  dues: [
    { item: "Application fee (new members)", amount: "$25" },
    { item: "Annual membership, per member", amount: "$225" },
    { item: "Family membership, same address", amount: "$325" },
    { item: "New members joining after July 4", amount: "$100 off" },
    { item: "Renewal for first responders, military and veterans", amount: "$25 off" }
  ],
  duesSource: "Club rule sheet 2026-2027 (v2). Membership year January 1 to December 31.",

  /* Notices copied from the club's own pages for this demo. Office demo can add more. */
  notices: [
    { id: "n-xmas", date: "2026-12-25", kind: "closure", title: "Range closed for Christmas", body: "Christmas is one of the club's listed closed days.", source: "Club rule sheet and the club's Google calendar", required: true },
    { id: "n-sunset", date: null, kind: "rule", title: "Shooting ends 30 minutes before sunset", body: "Sunset is early this time of year. Each day's stop time is in the schedule.", source: "Club home page weather box and rule sheet", required: true }
  ],

  /* Conflicts found on the club's own site. Shown in review mode only. */
  review: [
    { id: "r-access", where: "Published access rules", text: "The public pages and rule sheet disagree. Confirm the current policy with the board before publishing." },
    { id: "r-dues", where: "Dues", text: "The site's search description says yearly membership starts at $200. The rule sheet says $225 per member. This demo shows $225." },
    { id: "r-years", where: "History", text: "The home page says \"Proudly serving for 75 years\". About Us says founded in 1947, which makes 79 years. This demo says \"since 1947\"." },
    { id: "r-waitlist", where: "Membership status", text: "A \"Membership Wait List\" page was in the site menu in a September 2026 copy and now returns Page Not Found. The Membership page invites applications. This demo shows one status, set by the club." },
    { id: "r-forms", where: "Forms", text: "The Membership page and the Range Rules page each link their own uploaded copy of the same rule sheet and application. Two copies can drift. This demo links one place for each form." },
    { id: "r-gate", where: "Gate", text: "The application's office section lists \"Gate Card issued\". The rule sheet describes individual gate lock codes assigned by the Lead RSO. Which one is current is for the club to say. The demo does not record either." }
  ]
};
