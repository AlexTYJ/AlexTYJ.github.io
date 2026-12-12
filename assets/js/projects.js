// The snapshot stays visible until every response for an aggregate has succeeded.
(() => {
  const projects = Array.from(document.querySelectorAll("[data-repo]"));
  const items = Array.from(document.querySelectorAll("[data-hf]"));
  const format = new Intl.NumberFormat("en-US");

  async function getJson(url) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 7500);
    try {
      const response = await fetch(url, { signal: abort.signal, credentials: "omit" });
      if (!response.ok) throw new Error(String(response.status));
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function metric(value) {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error("Missing metric");
    return value;
  }

  async function github(project) {
    const data = await getJson("https://api.github.com/repos/" + project.dataset.repo);
    const stars = metric(data.stargazers_count);
    const forks = metric(data.forks_count);
    const starText = project.querySelector("[data-stars]");
    const forkText = project.querySelector("[data-forks]");
    starText.textContent = format.format(stars);
    forkText.textContent = format.format(forks);
    starText.parentElement.setAttribute("aria-label", format.format(stars) + " GitHub stars");
    forkText.parentElement.setAttribute("aria-label", format.format(forks) + " GitHub forks");
    return stars;
  }

  async function hub(item) {
    const data = await getJson("https://huggingface.co/api/" + item.dataset.hf);
    return metric(data.downloads);
  }

  async function loadTotal(selector, promises) {
    const counter = document.querySelector(selector);
    try {
      const counts = await Promise.all(promises);
      counter.textContent = format.format(counts.reduce((total, value) => total + value, 0));
      counter.dataset.source = "live";
    } catch {
      counter.dataset.source = "snapshot";
    }
    const live = counter.dataset.source === "live";
    const label = document.createElement("small");
    label.className = "source";
    label.innerHTML = live ? '<span class="en">Live</span><span class="zh">实时</span>' :
      '<span class="en">Snapshot</span><span class="zh">快照</span>';
    counter.after(label);
  }

  loadTotal("#total-stars", projects.map(github));
  loadTotal("#total-downloads", items.map(hub));
})();
