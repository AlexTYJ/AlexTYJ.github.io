(() => {
  "use strict";
  const figure = document.querySelector(".visitor-map");
  const endpoint = document.currentScript.dataset.endpoint;
  if (!endpoint || !/^https?:$/.test(location.protocol)) return;
  const sessionKey = "yt-signal.visited";
  const cacheKey = "yt-signal.map:" + endpoint;
  const stamp = figure && figure.querySelector(".snapshot time");
  let pending = false;
  let lastAttempt = 0;

  // Natural Earth I forward projection from d3-geo. See assets/licenses/d3-geo.txt.
  function project(lon, lat) {
    const l = lon * Math.PI / 180, p = lat * Math.PI / 180;
    const p2 = p * p, p4 = p2 * p2;
    const x = l * (.8707 - .131979 * p2 + p4 * (-.013791 + p4 * (.003971 * p2 - .001529 * p4)));
    const y = p * (1.007226 + p2 * (.015085 + p4 * (-.044475 + .028874 * p2 - .005916 * p4)));
    return [540 + 191 * x, 280 - 191 * y];
  }

  function dots(cells) {
    // Round caps keep the dots legible at every zoom level without a canvas.
    const path = [];
    for (const {lon, lat, visits} of cells) {
      const [x, y] = project(lon, lat);
      const n = Math.min(85, visits <= 10 ? visits : Math.round(10 + 7 * Math.log(visits / 10)));
      for (let i = 0; i < n; i++) {
        const a = i * 2.399963 + lon * .17 + lat * .41;
        const r = Math.sqrt(i) * 4.7;
        path.push("M" + (x + r * Math.cos(a)).toFixed(2) + "," + (y + r * Math.sin(a)).toFixed(2) + "h.01");
      }
    }
    return path.join("");
  }

  function valid(cells) {
    return Array.isArray(cells) && cells.every(c => c &&
      Number.isInteger(c.lon) && Math.abs(c.lon) <= 180 &&
      Number.isInteger(c.lat) && Math.abs(c.lat) <= 90 &&
      Number.isSafeInteger(c.visits) && c.visits > 0) &&
      Number.isSafeInteger(cells.reduce((n, c) => n + c.visits, 0));
  }

  function render(cells, at, cached) {
    if (!figure) return;
    const total = cells.reduce((n, c) => n + c.visits, 0);
    const counter = figure.querySelector(".visit-total");
    const iso = new Date(at).toISOString();
    stamp.dateTime = iso;
    stamp.textContent = iso.slice(0, 10);
    stamp.title = iso.slice(0, 16).replace("T", " ") + " UTC";
    figure.querySelector(".visit-points").setAttribute("d", dots(cells));
    counter.querySelector("strong").textContent = total.toLocaleString("en-US");
    counter.querySelector(".en").textContent = total === 1 ? "visit" : "visits";
    counter.hidden = false;
    figure.dataset.state = cached ? "snapshot" : cells.length ? "available" : "empty";
  }

  // A previous read in this tab can be fresher than the HTML on GitHub Pages.
  if (stamp) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(cacheKey));
      if (saved && saved.at > (Date.parse(stamp.dateTime) || 0) && saved.at <= Date.now() &&
          valid(saved.cells)) render(saved.cells, saved.at, true);
    } catch { /* Storage is optional. The HTML already contains a dated map. */ }
  }

  function shouldRecord() {
    if (navigator.globalPrivacyControl || navigator.doNotTrack === "1") return false;
    try {
      if (sessionStorage.getItem(sessionKey)) return false;
      // A lost response can still mean a successful write. Never retry a POST.
      sessionStorage.setItem(sessionKey, "1");
      return true;
    } catch { return false; }
  }

  async function request(method) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      const response = await fetch(endpoint, {
        method, credentials: "omit", referrerPolicy: "strict-origin",
        cache: "no-store", signal: controller.signal
      });
      if (!response.ok) return null;
      const {cells} = await response.json();
      return valid(cells) ? cells : null;
    } catch { return null; }
    finally { clearTimeout(timer); }
  }

  async function load() {
    if (pending || document.visibilityState !== "visible" || navigator.onLine === false) return;
    const record = !lastAttempt && shouldRecord();
    if (!record && !figure) return;
    pending = true;
    lastAttempt = Date.now();
    if (figure && figure.dataset.state === "offline") figure.dataset.state = "loading";
    try {
      let cells = record ? await request("POST") : null;
      if (!cells && figure) cells = await request("GET");
      if (cells) {
        const at = Date.now();
        render(cells, at, false);
        try { sessionStorage.setItem(cacheKey, JSON.stringify({at, cells})); } catch {}
      } else if (figure) {
        figure.dataset.state = stamp.dateTime ? "snapshot" : "offline";
      }
    } finally { pending = false; }
  }

  // Refresh after a network change or returning from another tab, without polling.
  function resume() {
    if (!lastAttempt || (figure && Date.now() - lastAttempt > 5000)) load();
  }
  document.addEventListener("visibilitychange", resume);
  addEventListener("focus", resume);
  addEventListener("pageshow", event => { if (event.persisted) resume(); });
  addEventListener("online", load);
  load();
})();
