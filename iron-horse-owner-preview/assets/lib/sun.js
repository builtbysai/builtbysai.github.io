/* Sunset for a date and place, NOAA's simplified solar equations.
   Used only as a fallback when the forecast feed is down, so a visitor still
   sees the "stop shooting" time. Accurate to about a minute; labeled as
   calculated wherever it is shown. */
(function (root) {
  "use strict";
  var rad = Math.PI / 180;

  // Returns a Date (UTC instant) for sunset on the local calendar day y-m-d.
  function sunset(y, m, d, lat, lon) {
    var date = Date.UTC(y, m - 1, d, 12);
    var start = Date.UTC(y, 0, 1);
    var doy = Math.floor((date - start) / 86400000) + 1;
    var g = 2 * Math.PI / 365 * (doy - 1);
    var eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    var decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    var ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl)) - Math.tan(lat * rad) * Math.tan(decl)) / rad;
    var minutesUTC = 720 - 4 * (lon - ha) - eqt;
    return new Date(Date.UTC(y, m - 1, d) + minutesUTC * 60000);
  }

  var api = { sunset: sunset };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.IHSun = api;
})(this);
