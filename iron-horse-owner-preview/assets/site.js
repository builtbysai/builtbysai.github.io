/* Public pages: today, the week, membership status, notices.
   Times are always the club's (America/New_York), not the visitor's.
   Nothing here is an official open/closed signal.

   Test switches (append to any page URL):
     ?weather=live|fixture|fail|stale     ?schedule=fixture|fail|stale|empty
     ?review=1  shows the items the club needs to confirm                   */
(function () {
  "use strict";
  var C = window.IHClub;
  var TZ = C.place.tz;
  var params = new URLSearchParams(location.search);
  var STORE = "ih-owner-review-public-v2";
  var WCACHE = "ih-weather-cache-v1";

  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var demo = load(STORE, {});
  var membership = Object.assign({}, C.membership, demo.membership || {});
  var notices = C.notices.concat(demo.notices || []);

  // ---- time ----
  function fmt(date, opts) { return new Intl.DateTimeFormat("en-US", Object.assign({ timeZone: TZ }, opts)).format(date); }
  function ymd(date) { var p = fmt(date, { year: "numeric", month: "2-digit", day: "2-digit" }).split("/"); return p[2] + "-" + p[0] + "-" + p[1]; }
  function time(date) { return fmt(date, { hour: "numeric", minute: "2-digit" }); }
  function utcDay(dstr, opts) { return new Intl.DateTimeFormat("en-US", Object.assign({ timeZone: "UTC" }, opts)).format(new Date(dstr + "T12:00:00Z")); }
  function addDays(dstr, n) { var d = new Date(dstr + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function hour(s) { var p = s.split(":"), h = +p[0]; return { t: (h % 12 || 12) + (p[1] === "00" ? "" : ":" + p[1]), ap: h < 12 ? "AM" : "PM" }; }
  function span(a, b) { var x = hour(a), y = hour(b); return x.ap === y.ap ? x.t + "–" + y.t + " " + y.ap : x.t + " " + x.ap + "–" + y.t + " " + y.ap; }
  function ago(iso) {
    var mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return mins + " min ago";
    var h = Math.round(mins / 60);
    return h < 48 ? h + " hr ago" : Math.round(h / 24) + " days ago";
  }
  function sunsetFor(dstr) { var p = dstr.split("-"); return window.IHSun.sunset(+p[0], +p[1], +p[2], C.place.lat, C.place.lon); }
  function stopFor(dstr, wx) {
    var i = wx && wx.data ? wx.data.daily.time.indexOf(dstr) : -1;
    var ss = i >= 0 && wx.data.daily.sunset[i] ? new Date(wx.data.daily.sunset[i] + ":00" + offsetFor(dstr)) : sunsetFor(dstr);
    return new Date(ss.getTime() - 30 * 60000);
  }
  var TODAY = ymd(new Date());

  // ---- nav ----
  function nav() {
    var btn = $(".menu-toggle"), menu = $("#site-menu");
    if (btn && menu) {
      btn.addEventListener("click", function () {
        var open = btn.getAttribute("aria-expanded") === "true";
        btn.setAttribute("aria-expanded", String(!open));
        menu.classList.toggle("open", !open);
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && btn.getAttribute("aria-expanded") === "true") {
          btn.setAttribute("aria-expanded", "false"); menu.classList.remove("open"); btn.focus();
        }
      });
    }
    var here = location.pathname.split("/").pop() || "index.html";
    $$("#site-menu a").forEach(function (a) { if (a.getAttribute("href") === here) a.setAttribute("aria-current", "page"); });
  }

  // ---- weather icons (simple line drawings) ----
  var CLOUD_HI = '<path d="M7 15h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 8.1 3.5 3.5 0 0 0 7 15z"/>';
  var ICONS = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    part: '<circle cx="8" cy="8" r="3"/><path d="M8 1.5V3M1.5 8H3M3.4 3.4l1 1M12.6 3.4l-1 1"/><path d="M9 19h8a3.5 3.5 0 0 0 .5-6.96A5 5 0 0 0 8.1 13 3 3 0 0 0 9 19z"/>',
    cloud: '<path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 11.1 3.5 3.5 0 0 0 7 18z"/>',
    rain: CLOUD_HI + '<path d="M9 18l-1 3M13 18l-1 3M17 18l-1 3"/>',
    snow: CLOUD_HI + '<path d="M9 19h.01M13 21h.01M17 19h.01M11 19h.01M15 21h.01"/>',
    storm: CLOUD_HI + '<path d="M13 15l-2 4h3l-2 4"/>'
  };
  var WMO = { 0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Cloudy", 45: "Fog", 48: "Fog", 51: "Drizzle", 53: "Drizzle", 55: "Drizzle", 56: "Freezing drizzle", 57: "Freezing drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain", 67: "Freezing rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow", 80: "Showers", 81: "Showers", 82: "Heavy showers", 85: "Snow showers", 86: "Snow showers", 95: "Storms", 96: "Storms", 99: "Storms" };
  function iconFor(code) {
    var k = code <= 1 ? "sun" : code === 2 ? "part" : code <= 48 ? "cloud" : code >= 95 ? "storm" : (code >= 71 && code <= 77) || code >= 85 ? "snow" : "rain";
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[k] + '</svg>';
  }

  // ---- membership (one source) ----
  var TONE = { accepting: "ok", waitlist: "warn", paused: "stop" };
  function renderMembership() {
    var mark = '<span class="st st-' + (TONE[membership.state] || "warn") + '">' + esc(membership.label) + '</span>';
    $$('[data-membership="long"]').forEach(function (el) {
      el.innerHTML = '<p class="status">' + mark + (membership.nextStep ? '<span>' + esc(membership.nextStep) + '</span>' : '') + '</p>';
    });
    var j = $("[data-join]");
    if (j) j.innerHTML = '<h2 id="h-join">Membership</h2>' + mark +
      (membership.nextStep ? '<p>' + esc(membership.nextStep) + '</p>' : '') +
      '<a class="btn" href="membership.html">' + (membership.state === "accepting" ? "How to join" : "Details") + '</a>';
  }

  // ---- notices ----
  function renderNotices() {
    var el = $("[data-notices]"); if (!el) return;
    var list = notices.filter(function (n) { return !n.date || n.date >= TODAY; })
      .sort(function (a, b) { return (a.date || "9") < (b.date || "9") ? -1 : 1; });
    if (!list.length) { el.innerHTML = '<p class="dim">Nothing posted.</p>'; return; }
    el.innerHTML = '<ul class="notices">' + list.map(function (n) {
      var d = n.date ? '<small>' + esc(utcDay(n.date, { weekday: "short" })) + '</small>' + esc(utcDay(n.date, { month: "short", day: "numeric" })) : '<small>Standing</small>Rule';
      return '<li class="notice notice-' + esc(n.kind) + '"><p class="n-date">' + d + '</p><div><p class="n-title">' + esc(n.title) + (n.demo ? ' <span class="tag">Demo</span>' : '') + '</p>' +
        (n.body ? '<p class="n-body">' + esc(n.body) + '</p>' : '') + '</div></li>';
    }).join("") + '</ul>';
  }

  // ---- schedule (fixture adapter) ----
  function loadSchedule() {
    var mode = params.get("schedule") || "fixture";
    return new Promise(function (resolve) {
      setTimeout(function () {
        if (mode === "fail") return resolve({ state: "error" });
        var F = window.IHScheduleFixture;
        var fetchedAt = mode === "stale" ? new Date(Date.now() - 3 * 86400000).toISOString() : new Date().toISOString();
        var items = [];
        if (mode !== "empty") {
          F.shifts.forEach(function (s) { items.push({ date: addDays(TODAY, s.dayOffset), start: s.start, end: s.end, kind: "shift" }); });
          F.closures.forEach(function (c) { items.push({ date: c.date, title: c.title, kind: "closure" }); });
        }
        resolve({ state: "ok", fixture: true, items: items, fetchedAt: fetchedAt });
      }, 120);
    });
  }
  function isStale(res) { return res.state === "ok" && (Date.now() - new Date(res.fetchedAt).getTime()) > 36 * 3600000; }
  function dayInfo(res, d) {
    if (res.state !== "ok") return { cls: "", mark: '<span class="st st-warn">Unknown</span>' };
    var items = res.items.filter(function (i) { return i.date === d; });
    var cl = items.filter(function (i) { return i.kind === "closure"; })[0];
    var sh = items.filter(function (i) { return i.kind === "shift"; });
    if (cl) {
      var why = String(cl.title || "").replace(/^Range closed:\s*/, "");
      return { cls: "is-closed", closed: true, mark: '<span class="st st-stop">Closed' + (why ? ", " + esc(why) : "") + '</span>' };
    }
    if (sh.length) { var t = sh.map(function (s) { return span(s.start, s.end); }).join(", "); return { cls: "has-rso", times: t, mark: '<span class="st st-ok">' + esc(t) + '</span>' }; }
    return { cls: "no-rso", mark: '<span class="st st-none">No RSO listed</span>' };
  }
  function scheduleAlert(res) {
    var cal = '<a href="' + C.official.calendar + '">club calendar</a>';
    if (res.state === "error") return '<p class="alert alert-stop" role="status">Schedule unavailable. Check the ' + cal + ' and assume no RSO.</p>';
    if (isStale(res)) return '<p class="alert" role="status">Schedule last updated ' + esc(ago(res.fetchedAt)) + '. Check the ' + cal + ' before you drive out.</p>';
    if (!res.items.length) return '<p class="alert" role="status">No shifts listed yet. That means no RSO, not an open range.</p>';
    return "";
  }
  function wxCell(wx, d) {
    var wi = wx && wx.data ? wx.data.daily.time.indexOf(d) : -1;
    if (wi < 0) return "";
    var code = wx.data.daily.weather_code[wi];
    return '<span class="wx" title="' + esc(WMO[code] || "") + '">' + iconFor(code) + Math.round(wx.data.daily.temperature_2m_max[wi]) + '°<span class="sr-only"> ' + esc(WMO[code] || "") + '</span></span>';
  }
  // A timetable of `days` days from `from`. A real table; CSS folds it to two-line rows on a phone.
  function timetable(res, wx, from, days, caption, hideCaption) {
    var rows = [], withWx = !!(wx && wx.data);
    for (var i = 0; i < days; i++) {
      var d = addDays(from, i), info = dayInfo(res, d);
      rows.push('<tr class="' + info.cls + (d === TODAY ? " is-today" : "") + '"' + (d === TODAY ? ' aria-current="date"' : '') + '>' +
        '<td class="d"><b>' + esc(utcDay(d, { weekday: "short" })) + '</b> <span>' + esc(utcDay(d, { month: "short", day: "numeric" })) + '</span></td>' +
        '<td class="rso">' + info.mark + '</td>' +
        '<td class="end">' + (info.closed ? "" : esc(time(stopFor(d, wx)))) + '</td>' +
        (withWx ? '<td class="fc">' + wxCell(wx, d) + '</td>' : '') + '</tr>');
    }
    return '<table class="tt"><caption' + (hideCaption ? ' class="sr-only"' : '') + '>' + esc(caption) + '</caption>' +
      '<thead><tr><th scope="col">Day</th><th scope="col">RSO on duty</th><th scope="col">Shooting ends</th>' + (withWx ? '<th scope="col">Forecast high</th>' : '') + '</tr></thead>' +
      '<tbody>' + rows.join("") + '</tbody></table>';
  }
  function rangeLabel(from, days) {
    var to = addDays(from, days - 1);
    var a = utcDay(from, { month: "short", day: "numeric" });
    var b = utcDay(from, { month: "short" }) === utcDay(to, { month: "short" }) ? utcDay(to, { day: "numeric" }) : utcDay(to, { month: "short", day: "numeric" });
    return a + "–" + b;
  }
  function key(res) {
    return '<p class="key"><span class="st st-ok">RSO on duty</span><span class="st st-none">No RSO listed</span><span class="st st-stop">Closed</span>' +
      (res.fixture ? '<span class="tag">Sample schedule</span>' : '') + '</p>';
  }

  // ---- weather (Open-Meteo, the source the club's own widget uses) ----
  function weatherUrl() {
    return "https://api.open-meteo.com/v1/forecast?latitude=" + C.place.lat + "&longitude=" + C.place.lon +
      "&current=temperature_2m,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunset" +
      "&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=" + encodeURIComponent(TZ) + "&forecast_days=7";
  }
  function fixtureWeather(fetchedAt) {
    var daily = { time: [], weather_code: [], temperature_2m_max: [], temperature_2m_min: [], precipitation_probability_max: [], sunset: [] };
    var codes = [3, 2, 61, 1, 0, 3, 2];
    for (var i = 0; i < 7; i++) {
      daily.time.push(addDays(TODAY, i)); daily.weather_code.push(codes[i]);
      daily.temperature_2m_max.push(44 + i); daily.temperature_2m_min.push(31 + i);
      daily.precipitation_probability_max.push([10, 5, 70, 10, 0, 15, 20][i]); daily.sunset.push(null);
    }
    return { fixture: true, fetchedAt: fetchedAt, data: { current: { temperature_2m: 41, wind_speed_10m: 6, weather_code: 3 }, daily: daily } };
  }
  function fetchWithTimeout(url, ms) {
    return new Promise(function (resolve, reject) {
      var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); reject(new Error("timed out")); }, ms);
      fetch(url, ctrl ? { signal: ctrl.signal } : {}).then(function (r) {
        clearTimeout(timer);
        if (!r.ok) return reject(new Error("HTTP " + r.status));
        return r.json().then(resolve, reject);
      }, function (e) { clearTimeout(timer); reject(e); });
    });
  }
  function loadWeather() {
    var mode = params.get("weather") || "live";
    var cache = load(WCACHE, null);
    if (mode === "fixture") return Promise.resolve(Object.assign({ state: "ok" }, fixtureWeather(new Date().toISOString())));
    if (mode === "fail") return Promise.resolve({ state: "error" });
    if (mode === "stale") return Promise.resolve(Object.assign({ state: "stale" }, fixtureWeather(new Date(Date.now() - 9 * 3600000).toISOString())));
    return fetchWithTimeout(weatherUrl(), 8000).then(function (data) {
      var res = { state: "ok", fetchedAt: new Date().toISOString(), data: data };
      save(WCACHE, { fetchedAt: res.fetchedAt, data: data });
      return res;
    }, function () {
      if (cache && cache.data && cache.data.daily && cache.data.daily.time[cache.data.daily.time.length - 1] >= TODAY)
        return { state: "stale", fetchedAt: cache.fetchedAt, data: cache.data };
      return { state: "error" };
    });
  }
  // Offset string for a local date in the club's zone, e.g. "-05:00".
  function offsetFor(dstr) {
    var probe = new Date(dstr + "T17:00:00Z");
    var local = new Date(probe.toLocaleString("en-US", { timeZone: TZ }));
    var utc = new Date(probe.toLocaleString("en-US", { timeZone: "UTC" }));
    var mins = Math.round((local - utc) / 60000);
    var sign = mins < 0 ? "-" : "+"; mins = Math.abs(mins);
    return sign + String(Math.floor(mins / 60)).padStart(2, "0") + ":" + String(mins % 60).padStart(2, "0");
  }

  // ---- today panel ----
  function renderStop(wx) {
    var el = $("[data-stop-time]"); if (!el) return;
    el.innerHTML = esc(time(stopFor(TODAY, wx))) + '<small>30 minutes before sunset</small>';
    var dt = $("[data-today-date]");
    if (dt) dt.textContent = utcDay(TODAY, { weekday: "long", month: "long", day: "numeric" });
  }
  function renderToday(res, wx) {
    renderStop(wx && wx.data ? wx : null);
    var r = $("[data-today-rso]");
    if (r) {
      var info = dayInfo(res, TODAY);
      r.innerHTML = res.state !== "ok" ? '<span class="st st-warn">Schedule unavailable</span><small>Check the club calendar and assume no RSO.</small>'
        : info.closed ? info.mark + '<small>No shooting today.</small>'
        : info.times ? info.mark + '<small>Members only.</small>'
        : info.mark + '<small>No shooting without an RSO.</small>';
      if (info.closed) { var st = $("[data-stop-time]"); if (st) st.innerHTML = '<span class="dim">Closed today</span>'; }
    }
    var n = $("[data-wx-now]");
    if (n) {
      var cur = wx.data && wx.data.current;
      n.innerHTML = cur && wx.state === "ok"
        ? '<span class="wx">' + iconFor(cur.weather_code) + Math.round(cur.temperature_2m) + '° ' + esc(WMO[cur.weather_code] || "") + '</span><small>Wind ' + Math.round(cur.wind_speed_10m) + ' mph</small>'
        : wx.state === "stale" ? '<span class="dim">Forecast offline</span><small>Last saved ' + esc(ago(wx.fetchedAt)) + '. The stop time comes from the sunset table.</small>'
        : '<span class="dim">Forecast unavailable</span><small>The stop time comes from the sunset table.</small>';
    }
    var m = $("[data-feed-meta]");
    if (m) {
      var bits = [];
      if (res.fixture) bits.push("Sample schedule");
      if (isStale(res)) bits.push("Schedule updated " + ago(res.fetchedAt));
      if (wx.fixture) bits.push("Sample forecast");
      else if (wx.state === "ok") bits.push('Forecast from <a href="https://open-meteo.com/">Open-Meteo</a>, ' + esc(ago(wx.fetchedAt)));
      m.innerHTML = bits.join(" · ");
    }
  }

  // ---- owner review notes (opt-in) ----
  function renderReview() {
    var on = params.get("review") === "1";
    document.documentElement.classList.toggle("review-on", on);
    var el = $("[data-review]"); if (!el || !on) return;
    var ids = (el.getAttribute("data-review") || "").split(",").filter(Boolean);
    var items = C.review.filter(function (r) { return !ids.length || ids.indexOf(r.id) >= 0; });
    el.innerHTML = '<details class="review" open><summary>For the club to confirm (' + items.length + ')</summary><ul>' +
      items.map(function (r) { return '<li><strong>' + esc(r.where) + ':</strong> ' + esc(r.text) + '</li>'; }).join("") + '</ul></details>';
  }

  nav(); renderMembership(); renderNotices(); renderReview(); renderStop(null);
  var week = $("[data-week]"), cal = $("[data-schedule]");
  if (week || $("[data-today-rso]")) {
    Promise.all([loadSchedule(), loadWeather()]).then(function (r) {
      renderToday(r[0], r[1]);
      if (week) week.innerHTML = scheduleAlert(r[0]) + timetable(r[0], r[1], TODAY, 7, "Next seven days", true) + key(r[0]);
    });
  }
  if (cal) loadSchedule().then(function (res) {
    var n = +(cal.getAttribute("data-days") || 21), out = [];
    for (var i = 0; i < n; i += 7) {
      var len = Math.min(7, n - i), from = addDays(TODAY, i);
      out.push(timetable(res, null, from, len, (i === 0 ? "This week, " : "") + rangeLabel(from, len)));
    }
    cal.innerHTML = scheduleAlert(res) + '<div class="tables">' + out.join("") + '</div>' + key(res);
  });

  window.IHSite = { loadWeather: loadWeather, loadSchedule: loadSchedule, offsetFor: offsetFor, span: span, TODAY: TODAY };
})();
