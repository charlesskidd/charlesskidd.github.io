(function () {
  "use strict";
  const grid = document.getElementById("daily-cards");
  if (!grid) return;
  const dateEl = document.getElementById("daily-date");
  const DAY = 86400000;
  const types = [
    { key: "esai", label: "Esai", action: "Baca esai" },
    { key: "buku", label: "Buku", action: "Baca buku" },
    { key: "novel", label: "Novel GL", action: "Baca novel" }
  ];
  let data = null;
  let shown = "";

  function node(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }

  function today() {
    return new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  }

  function render() {
    if (!data) return;
    const day = today();
    if (day === shown) return;
    const current = Date.parse(day + "T00:00:00Z");
    const start = Date.parse(data.start + "T00:00:00Z");
    const index = Math.round((current - start) / DAY);
    const count = data.days.length;
    const picks = data.days[((index % count) + count) % count];
    const fragment = document.createDocumentFragment();

    picks.forEach(function (item, i) {
      const type = types[i];
      const id = item[0], title = item[1], author = item[2], summary = item[3];
      const card = node("a", "daily-card daily-" + type.key);
      card.dataset.type = type.key;
      card.dataset.id = id;
      card.href = i < 2
        ? "https://charlesskidd.github.io/esai-scroll/#" + encodeURIComponent(id)
        : "https://charlesskidd.github.io/baihe-gacha/jelajah.html?mode=cari&q=" + encodeURIComponent(id);

      const cover = node("div", "daily-cover");
      cover.setAttribute("aria-hidden", "true");
      cover.append(node("span", "daily-cover-top", type.label), node("span", "daily-cover-title", title), node("span", "daily-cover-bottom", "PUSTAKA"));
      if (item[4]) {
        const img = node("img");
        img.alt = "";
        img.loading = "lazy";
        img.referrerPolicy = "no-referrer";
        img.addEventListener("error", function () { img.remove(); });
        img.src = item[4];
        cover.append(img);
      }

      const body = node("div", "daily-body");
      body.append(
        node("span", "daily-kind", type.label),
        node("h3", "daily-title", title),
        node("p", "daily-author", author),
        node("p", "daily-summary", summary),
        node("span", "daily-action", type.action + " →")
      );
      card.append(cover, body);
      fragment.append(card);
    });
    grid.replaceChildren(fragment);
    grid.setAttribute("aria-busy", "false");
    dateEl.dateTime = day;
    dateEl.textContent = new Intl.DateTimeFormat("id-ID", {
      weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC"
    }).format(new Date(current));
    shown = day;
  }

  async function load() {
    try {
      const response = await fetch("data/daily-picks.json?v=1");
      if (!response.ok) throw new Error("HTTP " + response.status);
      data = await response.json();
      if (!data || !Array.isArray(data.days) || !data.days.length) throw new Error("Data tidak valid");
      render();
    } catch (err) {
      grid.setAttribute("aria-busy", "false");
      const message = node("p", "daily-status", "Pilihan hari ini belum dapat dimuat. ");
      const retry = node("button", "daily-retry", "Coba lagi");
      retry.type = "button";
      retry.addEventListener("click", load);
      message.append(retry);
      grid.replaceChildren(message);
      console.error(err);
    }
  }

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) render();
  });
  window.addEventListener("pageshow", render);
  setInterval(render, 60000);
  load();
})();
