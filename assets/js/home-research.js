(function () {
  const feed = document.querySelector('.news-feed');
  if (feed) {
    const controls = feed.querySelector('.news-years');
    const buttons = controls.querySelectorAll('button');
    const rows = feed.querySelectorAll('.news-item');
    const archive = feed.querySelector('.news-more');
    const months = document.createElement('div');
    months.className = 'news-months';
    months.hidden = true;
    controls.after(months);

    function showMonths(year) {
      months.replaceChildren();
      months.hidden = year === 'recent';
      if (months.hidden) return;
      const datedRows = Array.from(rows, function (row) {
        return { row: row, date: row.querySelector('time').dateTime };
      });
      const yearRows = datedRows.filter(function (entry) { return entry.date.startsWith(year + '-'); });
      for (let month = 1; month <= 12; month++) {
        const number = String(month).padStart(2, '0');
        const prefix = year + '-' + number;
        const count = yearRows.filter(function (entry) { return entry.date.startsWith(prefix); }).length;
        const tick = document.createElement('button');
        tick.type = 'button';
        tick.textContent = number;
        tick.disabled = count === 0;
        tick.style.setProperty('--level', Math.min(5, count));
        tick.setAttribute('aria-label', prefix + ' (' + count + ')');
        tick.setAttribute('aria-pressed', 'false');
        tick.addEventListener('click', function () {
          const active = tick.getAttribute('aria-pressed') === 'false';
          months.querySelectorAll('button').forEach(function (item) {
            item.setAttribute('aria-pressed', String(active && item === tick));
          });
          yearRows.forEach(function (entry) { entry.row.hidden = active && !entry.date.startsWith(prefix); });
        });
        months.append(tick);
      }
    }

    let wasOpen = false;
    controls.hidden = false;
    controls.addEventListener('click', function (event) {
      const button = event.target.closest('button');
      if (!button || button.getAttribute('aria-pressed') === 'true') return;
      const recent = button.dataset.year === 'recent';
      if (archive) {
        if (!feed.classList.contains('by-year')) wasOpen = archive.open;
        archive.open = recent ? wasOpen : true;
      }
      feed.classList.toggle('by-year', !recent);
      showMonths(button.dataset.year);
      buttons.forEach(function (item) {
        item.setAttribute('aria-pressed', String(item === button));
      });
      rows.forEach(function (row) {
        const date = row.querySelector('time').dateTime;
        row.hidden = !recent && !date.startsWith(button.dataset.year + '-');
      });
    });
  }

  const viewer = document.querySelector('.figure-viewer');
  if (!viewer || typeof viewer.showModal !== 'function') return;
  const image = viewer.querySelector('img');
  const caption = viewer.querySelector('figcaption');
  document.querySelectorAll('.figure-zoom').forEach(function (button) {
    button.hidden = false;
    button.addEventListener('click', function () {
      const card = button.closest('.widget-card');
      const title = card.querySelector('.widget-card__title').textContent.trim();
      image.src = card.querySelector('.pub-figure img').src;
      image.alt = title;
      caption.textContent = title;
      viewer.showModal();
    });
  });
  viewer.addEventListener('click', function (event) {
    if (event.target !== viewer) return;
    const bounds = viewer.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) viewer.close();
  });
})();
