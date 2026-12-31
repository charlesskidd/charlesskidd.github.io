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
      const group = node("div", "daily-group");
      group.append(card);
      const actions = node("div", "daily-links");
      function addLink(label, href, primary) {
        const a = node("a", "daily-link" + (primary ? " daily-link-primary" : ""), label);
        a.href = href;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        actions.append(a);
      }
      addLink("Buka Tautan ↗", card.href, true);
      const copy = node("button", "daily-link daily-copy", "Salin Tautan");
      copy.type = "button";
      copy.addEventListener("click", async function () {
        let ok = false;
        try {
          await navigator.clipboard.writeText(card.href);
          ok = true;
        } catch (_) {
          const ta = document.createElement("textarea");
          ta.value = card.href;
          ta.setAttribute("readonly", "");
          ta.style.cssText = "position:fixed;opacity:0;top:0;left:0";
          document.body.appendChild(ta);
          ta.select();
          try { ok = document.execCommand("copy"); } catch (_) {}
          ta.remove();
        }
        let t = document.getElementById("daily-toast");
        if (!t) {
          t = node("div", "daily-toast", "");
          t.id = "daily-toast";
          t.setAttribute("role", "status");
          document.body.appendChild(t);
        }
        t.textContent = ok ? "Tautan disalin" : "Gagal menyalin tautan";
        t.hidden = false;
        clearTimeout(t._timer);
        t._timer = setTimeout(function () { t.hidden = true; }, 2000);
      });
      actions.append(copy);
      if (i === 2) {
        const parts = String(id).split(":");
        if (parts.length > 1 && (parts[0] === "jj" || parts[0] === "52")) {
          addLink("Cari Kembaran ↗", "https://charlesskidd.github.io/baihe-gacha/kembaran.html?id=" + parts[0] + ":" + encodeURIComponent(parts.slice(1).join(":")), false);
        } else if (summary) {
          addLink("Cari Kembaran ↗", "https://charlesskidd.github.io/baihe-gacha/kembaran.html?custom=" + encodeURIComponent(summary), false);
        }
        if (author && !/^(tidak tercatat|unknown|anonim|-|—)$/i.test(String(author).trim())) {
          const m = String(author).match(/[（(]([^()（）]*[\u3400-\u9fff][^()（）]*)[)）]/);
          const q = m ? m[1].replace(/\s+/g, "") : String(author).trim();
          addLink("Atlas Penulis ↗", "https://charlesskidd.github.io/baihe-gacha/penulis.html?q=" + encodeURIComponent(q) + "&exact=1", false);
        }
      }
      group.append(actions);
      fragment.append(group);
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
