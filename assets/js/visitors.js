(() => {
  "use strict";
  const figure = document.querySelector(".visitor-map");
  const endpoint = document.currentScript.dataset.endpoint;
  const sessionKey = "yt-signal.visited";
  const root = document.documentElement;
  let cells = [];

  // Natural Earth I forward projection from d3-geo. See assets/licenses/d3-geo.txt.
  function project(lon, lat) {
    const l = lon * Math.PI / 180, p = lat * Math.PI / 180;
    const p2 = p * p, p4 = p2 * p2;
    const x = l * (.8707 - .131979 * p2 + p4 * (-.013791 + p4 * (.003971 * p2 - .001529 * p4)));
    const y = p * (1.007226 + p2 * (.015085 + p4 * (-.044475 + .028874 * p2 - .005916 * p4)));
    return [540 + 191 * x, 280 - 191 * y];
  }

  function draw() {
    const canvas = figure.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 1080, 565);
    ctx.fillStyle = getComputedStyle(figure).getPropertyValue("--red").trim();
    const size = Math.min(4, Math.max(2.8, 1500 / canvas.clientWidth));
    for (const {lon, lat, visits} of cells) {
      const [x, y] = project(lon, lat);
      // Deterministic spacing around a coarse cell. Compress large totals to limit overdraw.
      const n = Math.min(85, visits <= 10 ? visits : Math.round(10 + 7 * Math.log(visits / 10)));
      ctx.globalAlpha = .88;
      for (let i = 0; i < n; i++) {
        const a = i * 2.399963 + lon * .17 + lat * .41;
        const r = Math.sqrt(i) * 4.7;
        ctx.beginPath();
        ctx.arc(x + r * Math.cos(a), y + r * Math.sin(a), size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function render(rows) {
    if (!figure) return;
    cells = rows.filter(c => c && Number.isFinite(c.lon) && Math.abs(c.lon) <= 180 &&
      Number.isFinite(c.lat) && Math.abs(c.lat) <= 90 && Number.isSafeInteger(c.visits) && c.visits > 0);
    // The map compresses dense clusters, so count the recorded visits before drawing.
    const total = cells.reduce((sum, cell) => sum + cell.visits, 0);
    if (rows.length !== cells.length || !Number.isSafeInteger(total)) return;
    const counter = figure.querySelector(".visit-total");
    if (counter) {
      counter.querySelector("strong").textContent = total.toLocaleString("en-US");
      counter.querySelector(".en").textContent = total === 1 ? "visit" : "visits";
      counter.hidden = false;
    }
    figure.dataset.state = cells.length ? "available" : "empty";
    draw();
    new MutationObserver(draw).observe(root, {attributes:true, attributeFilter:["data-theme"]});
    new ResizeObserver(draw).observe(figure);
  }

  async function load() {
    const offline = () => { if (figure) figure.dataset.state = "offline"; };
    if (!endpoint || !/^https?:$/.test(location.protocol)) return offline();
    let record = !navigator.globalPrivacyControl && navigator.doNotTrack !== "1";
    try { if (sessionStorage.getItem(sessionKey)) record = false; }
    catch { record = false; }
    if (!record && !figure) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      const response = await fetch(endpoint, {
        method: record ? "POST" : "GET", credentials: "omit", referrerPolicy: "strict-origin",
        cache: "no-store", signal: controller.signal
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!Array.isArray(data.cells)) throw new Error();
      if (record) sessionStorage.setItem(sessionKey, "1");
      render(data.cells);
    } catch { offline(); }
    finally { clearTimeout(timer); }
  }

  if (document.visibilityState === "visible") load();
  else {
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", onVisible);
      load();
    };
    document.addEventListener("visibilitychange", onVisible);
  }
})();
