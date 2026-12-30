(function () {
  "use strict";
  const root = document.documentElement;
  const toggle = document.getElementById("theme-toggle");
  const topbar = document.getElementById("topbar");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  function syncTheme() {
    const light = root.dataset.theme === "light";
    const label = light ? "Aktifkan mode gelap" : "Aktifkan mode terang";
    toggle.setAttribute("aria-label", label);
    toggle.setAttribute("title", label);
    document.querySelector('meta[name="theme-color"]').setAttribute("content", light ? "#ffffff" : "#000000");
  }
  toggle.addEventListener("click", function () {
    root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    try { localStorage.setItem("pustaka-portal-theme", root.dataset.theme); } catch (e) {}
    syncTheme();
  });
  window.addEventListener("storage", function (e) {
    if (e.key === "pustaka-portal-theme") {
      root.dataset.theme = e.newValue === "light" ? "light" : "dark";
      syncTheme();
    }
  });
  syncTheme();

  const form = document.getElementById("quick-search");
  const input = document.getElementById("quick-query");
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    const query = input.value.trim();
    const author = e.submitter && e.submitter.value === "penulis";
    const url = new URL(author ? "https://charlesskidd.github.io/baihe-gacha/penulis.html" : "https://charlesskidd.github.io/baihe-gacha/jelajah.html");
    if (!author && query) url.searchParams.set("mode", "cari");
    if (query) url.searchParams.set("q", query);
    window.location.assign(url.href);
  });

  document.querySelectorAll(".row").forEach(function (row) {
    const track = row.querySelector(".carousel");
    const buttons = row.querySelectorAll(".arrow");
    function update() {
      buttons[0].disabled = track.scrollLeft <= 2;
      buttons[1].disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
    }
    buttons.forEach(function (button) {
      button.addEventListener("click", function () {
        const card = track.querySelector(".card");
        const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
        const step = card.getBoundingClientRect().width + gap;
        const count = Math.max(1, Math.floor(track.clientWidth / step) - (track.clientWidth > 700 ? 1 : 0));
        track.scrollBy({ left: Number(button.dataset.dir) * step * count, behavior: reduced.matches ? "auto" : "smooth" });
      });
    });
    track.addEventListener("scroll", update, { passive: true });
    track.addEventListener("keydown", function (e) {
      if (e.target !== track) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        buttons[e.key === "ArrowRight" ? 1 : 0].click();
      }
    });
    window.addEventListener("resize", update);
    update();
  });

  function fitDescriptions() {
    document.querySelectorAll(".desc").forEach(function (el) {
      el.style.fontSize = "";
      el.style.letterSpacing = "";
      let size = parseFloat(getComputedStyle(el).fontSize);
      while (el.scrollWidth > el.clientWidth && size > 10) {
        size = Math.max(10, size - 0.25);
        el.style.fontSize = size + "px";
      }
      let spacing = 0;
      while (el.scrollWidth > el.clientWidth && spacing > -0.6) {
        spacing -= 0.1;
        el.style.letterSpacing = spacing + "px";
      }
    });
  }
  fitDescriptions();
  window.addEventListener("resize", fitDescriptions);
  if (document.fonts) document.fonts.ready.then(fitDescriptions);

  const links = Array.from(document.querySelectorAll("nav a"));
  function updateNav() {
    topbar.classList.toggle("scrolled", window.scrollY > 12);
    let active = "";
    document.querySelectorAll(".row").forEach(function (section) {
      if (section.getBoundingClientRect().top <= topbar.offsetHeight + 100) active = "#" + section.id;
    });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) active = "#arsip";
    links.forEach(function (link) {
      const on = link.getAttribute("href") === active;
      link.classList.toggle("active", on);
      if (on) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }
  window.addEventListener("scroll", updateNav, { passive: true });
  updateNav();
})();
