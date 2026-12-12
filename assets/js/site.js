(() => {
  "use strict";
  const root = document.documentElement;
  const $ = (query, scope = document) => scope.querySelector(query);
  const all = (query, scope = document) => Array.from(scope.querySelectorAll(query));
  const decide = (en, zh) => root.dataset.lang === "zh" ? zh : en;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const topbar = $(".topbar");
  const toast = $("#toast");
  const search = $("#search");
  const query = $("#search-query");
  const matches = $("#matches");
  const theme = $("#theme-toggle");
  const back = $(".back-top");
  const progress = $(".read-progress");
  const contents = $(".contents details");
  const sectionLinks = all("[data-section]");
  const sections = sectionLinks.map(a => document.getElementById(a.dataset.section));
  const compact = matchMedia("(max-width: 900px)");
  const mobile = matchMedia("(max-width: 760px)");
  const inFile = location.protocol === "file:";
  let current = -1;
  let toastTimer;

  function remember(key, value) {
    try { localStorage.setItem("yt-signal." + key, value); } catch {}
  }

  function translateControls() {
    for (const link of all("a[data-href-zh]")) {
      if (!link.dataset.hrefEn) link.dataset.hrefEn = link.getAttribute("href");
      link.setAttribute("href", decide(link.dataset.hrefEn, link.dataset.hrefZh));
    }
    for (const control of all("[data-aria-zh]")) {
      if (!control.dataset.ariaEn) control.dataset.ariaEn = control.getAttribute("aria-label");
      control.setAttribute("aria-label", decide(control.dataset.ariaEn, control.dataset.ariaZh));
    }
    query.placeholder = query.getAttribute("aria-label");
  }
  translateControls();
  theme.setAttribute("aria-pressed", String(root.dataset.theme === "dark"));
  $("kbd", topbar).textContent = /Mac|iPad|iPhone/.test(navigator.platform) ? "⌘ K" : "Ctrl K";
  theme.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    theme.setAttribute("aria-pressed", String(next === "dark"));
    remember("theme", next);
  });

  // Keep the reader at the same section when translated paragraphs reflow.
  $("#lang-toggle").addEventListener("click", () => {
    const ref = all(".reading > section, .fact, .paper-entry, .project, .paper-page .body-copy")
      .find(item => !item.hidden && item.getBoundingClientRect().bottom > topbar.offsetHeight);
    const before = ref?.getBoundingClientRect().top;
    const keepPosition = ref && scrollY > topbar.offsetHeight;
    if (keepPosition) root.style.overflowAnchor = "none";
    const next = root.dataset.lang === "en" ? "zh" : "en";
    root.dataset.lang = next;
    root.lang = next === "en" ? "en" : "zh-CN";
    remember("lang", next);
    translateControls();
    updateCounts();
    if (keepPosition) {
      const restore = () => {
        const delta = ref.getBoundingClientRect().top - before;
        if (Math.abs(delta) >= 1) scrollTo({top: scrollY + delta, behavior: "instant"});
      };
      restore();
      requestAnimationFrame(() => {
        restore();
        root.style.removeProperty("overflow-anchor");
      });
    }
    scheduleRead();
  });

  const clock = $(".shanghai-time");
  if (clock) {
    const format = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Shanghai", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
    });
    function updateTime() {
      const now = new Date();
      clock.dateTime = now.toISOString();
      clock.textContent = format.format(now);
    }
    updateTime();
    setInterval(updateTime, 1000);
  }

  function showMessage(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
  }

  function openDialog(dialog) {
    if (dialog.open) return;
    dialog.showModal();
    if (dialog === search) {
      query.value = "";
      showResults();
      query.focus({ preventScroll: true });
    }
  }
  for (const button of all("[data-dialog]")) {
    button.addEventListener("click", () => openDialog(document.getElementById(button.dataset.dialog)));
  }
  for (const dialog of all("dialog")) {
    dialog.addEventListener("click", event => {
      if (event.target === dialog || event.target.closest("[data-close]")) dialog.close();
    });
  }

  async function copyText(text, button) {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        return;
      }
    } catch { /* Try the selection path when clipboard permissions are restricted. */ }
    const field = document.createElement("textarea");
    field.className = "sr-only";
    field.readOnly = true;
    field.value = text;
    (button.closest("dialog") || document.body).append(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    button.focus({ preventScroll: true });
    if (!copied) throw new Error("Clipboard unavailable");
  }

  all("[data-copy]").forEach(button => {
    let timer;
    button.addEventListener("click", async () => {
      try {
        await copyText(button.dataset.copy, button);
        button.classList.add("success");
        button.setAttribute("aria-live", "polite");
        clearTimeout(timer);
        timer = setTimeout(() => button.classList.remove("success"), 1700);
      } catch {
        const message = decide("Select and copy the text", "请选中并复制文字");
        const source = $(".reference-text, .mail-link", button.closest(".reference-box, .contact-sheet"));
        if (source) {
          const range = document.createRange();
          range.selectNodeContents(source);
          getSelection().removeAllRanges();
          getSelection().addRange(range);
        }
        if (button.closest("dialog")) button.closest("dialog").append(toast);
        showMessage(message);
      }
    });
  });

  // Select by the section crossing the upper reading line, including the last short section.
  let scheduled = false;
  function updateReading() {
    scheduled = false;
    const y = Math.max(0, window.scrollY);
    const limit = document.documentElement.scrollHeight - innerHeight;
    topbar.classList.toggle("scrolled", y > 8);
    back.hidden = y < 550;
    progress.style.transform = "scaleX(" + (limit > 0 ? Math.min(1, y / limit) : 0) + ")";
    if (!sections.length) return;
    let active = 0;
    const last = $(".reading").children.length - 1;
    const readingLine = topbar.offsetHeight + Math.min(innerHeight * .19, 150);
    sections.forEach((section, index) => {
      if (index <= last && section.getBoundingClientRect().top <= readingLine) active = index;
    });
    if (limit > 0 && limit - y < 5) active = last;
    if (current === active) return;
    if (current >= 0) sectionLinks[current].removeAttribute("aria-current");
    const selected = sectionLinks[active];
    selected.setAttribute("aria-current", "location");
    current = active;
    const rail = selected.parentElement;
    if (!compact.matches && contents.open && rail.scrollHeight > rail.clientHeight) {
      rail.scrollTop = selected.offsetTop - rail.clientHeight / 2 + selected.offsetHeight / 2;
    }
  }
  function scheduleRead() {
    if (!scheduled) requestAnimationFrame(updateReading);
    scheduled = true;
  }
  addEventListener("scroll", scheduleRead, { passive: true });
  addEventListener("resize", scheduleRead);
  addEventListener("pageshow", scheduleRead);
  new ResizeObserver(scheduleRead).observe(document.body);
  if (contents) {
    const map = $("#visitors");
    const positionMap = () => {
      const container = mobile.matches ? $(".reading") : $(".hero-grid");
      if (map.parentElement !== container) container.append(map);
      scheduleRead();
    };
    positionMap();
    mobile.addEventListener("change", positionMap);
    const arrange = () => { contents.open = !compact.matches; };
    arrange();
    compact.addEventListener("change", arrange);
    contents.addEventListener("click", (event) => {
      if (compact.matches && event.target.closest("a")) contents.open = false;
    });
  }
  back.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: motion.matches ? "instant" : "smooth" });
    $(".brand").focus({ preventScroll: true });
    history.replaceState(null, "", location.pathname + location.search);
  });
  scheduleRead();

  // Single search index for sections, projects and papers. Results are real local links.
  const labels = {
    page: ["Page", "页面"], section: ["Section", "栏目"], paper: ["Paper", "论文"],
    topic: ["Topic", "研究方向"], project: ["Project", "项目"]
  };
  const normalize = text => text.normalize("NFKC").toLowerCase().replace(/[\s_\-–—‐]+/g, " ").trim();
  const index = (window.siteIndex || []).map(item => ({
    ...item, names: normalize(item.en + " " + item.zh), terms: normalize(item.words)
  }));
  const searchPath = url => {
    const [path, anchor] = url.split("#");
    if (document.body.dataset.route === path && anchor) return "#" + anchor;
    const href = document.body.dataset.prefix + path.slice(1).replace(/\/$/, "");
    const file = inFile ? (href && !href.endsWith("/") ? "/" : "") + "index.html" : "/";
    const page = path === "/" ? (document.body.dataset.prefix || "./") + (inFile ? "index.html" : "") : href + file;
    return page + (anchor ? "#" + anchor : "");
  };
  let selectedIndex = 0;
  function selectResult(position, scroll = true) {
    const items = Array.from(matches.children);
    if (!items.length) {
      query.removeAttribute("aria-activedescendant");
      return;
    }
    selectedIndex = (position + items.length) % items.length;
    items.forEach((item, i) => item.setAttribute("aria-selected", String(i === selectedIndex)));
    const active = items[selectedIndex];
    query.setAttribute("aria-activedescendant", active.id);
    if (scroll) active.scrollIntoView({ block: "nearest", behavior: "instant" });
  }
  function showResults() {
    const value = normalize(query.value);
    const words = value.split(" ");
    const results = value ? index.filter(item => words.every(word =>
      item.names.includes(word) || item.terms.includes(word)
    )).sort((a, b) => {
      const score = item => item.names.startsWith(value) ? 3 : item.names.includes(value) ? 2 :
        words.every(word => item.names.includes(word)) ? 1 : 0;
      return score(b) - score(a);
    }) : index.filter(item => item.kind === "page" || item.kind === "section");
    matches.replaceChildren();
    results.forEach((item, i) => {
      const a = document.createElement("a");
      a.setAttribute("role", "option");
      a.href = searchPath(item.url);
      a.id = "result-" + i;
      a.tabIndex = -1;
      const label = document.createElement("span");
      label.textContent = decide(item.en, item.zh);
      const type = document.createElement("small");
      type.textContent = decide(...labels[item.kind]);
      a.append(label, type);
      a.addEventListener("pointermove", () => selectResult(i, false));
      a.addEventListener("click", () => search.close());
      matches.append(a);
    });
    $(".search-empty").hidden = results.length > 0;
    matches.scrollTop = 0;
    selectResult(0, false);
  }
  query.addEventListener("input", showResults);
  query.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    if (["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      selectResult(selectedIndex + (event.key === "ArrowDown" ? 1 : -1));
    }
    if (event.key === "Enter") matches.children[selectedIndex]?.click();
  });
  document.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" && !event.isComposing) {
      event.preventDefault();
      if (!$("dialog[open]")) openDialog(search);
      else if (search.open) search.close();
    }
  });

  const groupFilters = all(".filters button");
  const groups = all(".paper-group");
  function updateCounts() {
    all("[data-count]").forEach(counter => {
      const n = all(".paper-entry:not([hidden])", counter.closest(".paper-group")).length;
      counter.textContent = n;
      $(".en", counter.parentElement).textContent = n === 1 ? "work" : "works";
    });
  }

  function useFilter(filter) {
    groupFilters.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.filter === filter)));
    for (const group of groups) {
      const include = filter === "all" || filter === "first" || group.dataset.group === filter;
      for (const entry of all(".paper-entry", group)) {
        entry.hidden = !include || (filter === "first" && entry.dataset.first !== "yes");
      }
      group.hidden = !$(".paper-entry:not([hidden])", group);
    }
    updateCounts();
    all(".project").forEach(item => { item.hidden = filter !== "all" && filter !== item.dataset.role; });
  }
  groupFilters.forEach(button => button.addEventListener("click", () => {
    useFilter(button.dataset.filter);
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  }));
  function showAnchor() {
    if (!location.hash || !groupFilters.length) return;
    let section;
    try { section = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch { return; }
    if (section?.hidden) {
      useFilter("all");
      section.scrollIntoView();
    }
  }
  window.addEventListener("hashchange", showAnchor);
  updateCounts();

  const figure = $("[data-image]");
  if (figure) {
    const dialog = $("#figure");
    const zoom = $(".zoom", dialog);
    const viewport = $(".zoom-area", dialog);
    const image = $("img", zoom);
    figure.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      image.src = figure.href;
      zoom.setAttribute("aria-pressed", "false");
      openDialog(dialog);
      viewport.scrollTo(0, 0);
    });
    zoom.addEventListener("click", event => {
      const before = image.getBoundingClientRect();
      const expand = zoom.getAttribute("aria-pressed") === "false";
      const x = event.detail ? (event.clientX - before.left) / before.width : .5;
      const y = event.detail ? (event.clientY - before.top) / before.height : .5;
      zoom.setAttribute("aria-pressed", String(expand));
      if (expand) {
        viewport.scrollTo(image.offsetWidth * x - viewport.clientWidth / 2, image.offsetHeight * y - viewport.clientHeight / 2);
      } else viewport.scrollTo(0, 0);
    });
  }

  // Deployed links keep the short public URLs. Downloaded pages also work directly via file://.
  if (!inFile) {
    for (const a of all('a[href*="index.html"]')) {
      if (a.origin === location.origin) a.setAttribute("href", a.getAttribute("href").replace(/(^|\/)index\.html(?=#|$)/, "$1") || "./");
    }
  }
})();
