(function () {
  "use strict";
  const form = document.getElementById("quick-search");
  const input = document.getElementById("quick-query");
  const panel = document.getElementById("cross-results");
  if (!form || !input || !panel) return;

  const FILES = {"novel": "data/search-novel-fc4fd5236c.json", "penulis": "data/search-penulis-ce6a17f94e.json", "lainnya": "data/search-lainnya-f907ad77db.json"};
  const BASE = "https://charlesskidd.github.io/";
  const GROUPS = [
    ["novel", "Novel"],
    ["penulis", "Penulis"],
    ["esai", "Esai"],
    ["buku", "Buku"],
    ["teknikal", "Analisis Teknikal"]
  ];
  const data = {};
  let loading = null, failed = false;
  let rawAuthors = null, rawNovels = null;
  let timer = 0, opened = false, active = -1, pendingEnter = false;
  let results = [], lastQuery = "";
  const enc = encodeURIComponent;

  function fold(s) {
    return String(s == null ? "" : s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }
  function norm(s) {
    return fold(s).replace(/[\s_·・,;:!?()\[\]{}"“”‘’「」『』【】《》、。，！？：；/—–-]+/g, " ").trim();
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function decodePath(s) {
    try { return decodeURIComponent(s); } catch (_) { return s; }
  }
  function compact(s) { return s.replace(/\s+/g, ""); }

  function entry(title, sub, href, extra, extraSub) {
    const t = norm(title), a = norm(extraSub == null ? sub : extraSub), x = norm(extra);
    return { title, sub, href, t, a, x, all: t + " " + a + " " + x };
  }

  function prepareNovels() {
    if (!rawAuthors || !rawNovels || data.novel) return;
    const chars = Array.from(rawNovels.d.c), reads = rawNovels.d.p.split("|");
    const dict = new Map(chars.map((c, i) => [c, reads[i] || ""]));
    data.novel = rawNovels.n.map(function (r) {
      const id = r[0][0] === "@" ? "52:" + r[0].slice(1) : r[0][0] === "#" ? "jj:" + r[0].slice(1) : r[0];
      const author = rawAuthors[r[3]] || ["", ""];
      const orig = r[2] || "";
      let zh = orig, py = "";
      if (orig.includes(" · ")) {
        const at = orig.lastIndexOf(" · ");
        zh = orig.slice(0, at);
        py = orig.slice(at + 3);
      } else if (/[\u3400-\u9fff\uf900-\ufaff]/u.test(orig)) {
        py = orig.replace(/[\u3400-\u9fff\uf900-\ufaff\u{20000}-\u{3ffff}]+/gu, function (m) {
          return Array.from(m).map(c => dict.get(c) || c).join(" ");
        });
      }
      const source = id.startsWith("jj:") ? "JJWXC" : "52shuku";
      const e = entry(r[1], author[0] + " · " + source,
        BASE + "baihe-gacha/jelajah.html?mode=cari&q=" + enc(id),
        zh + " " + py, author[0] + " " + (author[1] || ""));
      e.id = id.toLowerCase();
      if (id.startsWith("jj:")) {
        e.path = "jj:" + id.slice(3);
      } else if (r[4]) {
        const p = r[4].startsWith("/") ? r[4] : "/gl/" + r[4] + ".html";
        e.path = decodePath(p).toLowerCase();
      }
      e.orig = norm(zh);
      e.py = norm(py);
      return e;
    });
    novelIndex();
  }

  let ids = new Map(), paths = new Map();
  function novelIndex() {
    ids = new Map(); paths = new Map();
    data.novel.forEach(function (n) {
      ids.set(n.id, n);
      if (n.path) {
        if (!paths.has(n.path)) paths.set(n.path, []);
        paths.get(n.path).push(n);
      }
    });
  }

  async function get(name) {
    const response = await fetch(FILES[name]);
    if (!response.ok) throw new Error("HTTP " + response.status);
    return response.json();
  }

  function load() {
    if (loading) return loading;
    failed = false;
    const tasks = [];
    if (!rawAuthors) tasks.push(get("penulis").then(function (a) {
      rawAuthors = a;
      data.penulis = a.map(function (r) {
        const key = r[1] || r[0];
        return entry(r[0], Number(r[2] || 0).toLocaleString("id-ID") + " novel · Atlas Penulis",
          BASE + "baihe-gacha/penulis.html?q=" + enc(key) + "&exact=1", r[1] || "", "");
      });
      prepareNovels();
    }));
    if (!rawNovels) tasks.push(get("novel").then(function (n) {
      rawNovels = n;
      prepareNovels();
    }));
    if (!data.esai) tasks.push(get("lainnya").then(function (d) {
      ["esai", "buku"].forEach(function (k) {
        data[k] = d[k].map(r => entry(r[1], r[2] || "", BASE + "esai-scroll/#" + enc(r[0]), r[3] || ""));
      });
      data.teknikal = d.teknikal.map(r => entry(r[1], r[2], r[0], r[3] || "", ""));
    }));
    loading = Promise.allSettled(tasks.map(p => p.then(function () {
      if (opened && input.value.trim().length >= 2) run();
    }))).then(function (settled) {
      failed = settled.some(s => s.status === "rejected");
      loading = failed ? null : loading;
      complete = !failed;
      if (opened && input.value.trim().length >= 2) {
        run();
        if (pendingEnter) {
          pendingEnter = false;
          openFirst();
        }
      }
    });
    busy = true;
    const current = loading;
    current.then(() => { busy = false; });
    return loading;
  }
  let complete = false, busy = false;

  function parseLink(raw) {
    const q = raw.trim();
    const lower = q.toLowerCase();
    if (/^(52|jj):.+/.test(lower)) {
      return { kind: "id", id: lower };
    }
    if (/^\d{4,10}$/.test(q) && ids.has("jj:" + q)) return { kind: "id", id: "jj:" + q };
    if (ids.has("52:" + lower)) return { kind: "id", id: "52:" + lower };

    const looks = /^(https?:\/\/|www\.)/i.test(q) ||
      /^(?:[a-z0-9-]+\.)?(?:52shuku\.net|jjwxc\.net|charlesskidd\.github\.io)(?:\/|$)/i.test(q);
    if (!looks) return null;
    let u;
    try { u = new URL(/^https?:\/\//i.test(q) ? q : "https://" + q); }
    catch (_) { return { kind: "unknown" }; }
    const host = u.hostname.toLowerCase();
    if (host === "jjwxc.net" || host.endsWith(".jjwxc.net")) {
      const m = u.pathname.match(/\/book2?\/(\d+)/i) || u.pathname.match(/\/(\d+)(?:\.html)?\/?$/);
      const id = u.searchParams.get("novelid") || (m && m[1]);
      return id ? { kind: "id", id: "jj:" + id } : { kind: "unknown" };
    }
    if (host === "52shuku.net" || host.endsWith(".52shuku.net")) {
      return { kind: "path", path: decodePath(u.pathname + u.search).toLowerCase() };
    }
    if (host === "charlesskidd.github.io") {
      const parts = u.pathname.split("/").filter(Boolean);
      const section = parts[0] || "";
      let hash = decodePath(u.hash.slice(1));
      if (section === "esai-scroll" && hash) return { kind: "url", href: BASE + "esai-scroll/#" + enc(hash) };
      if (section === "teknikal-scroll" && hash.startsWith("kartu=")) return { kind: "url", href: BASE + "teknikal-scroll/#kartu=" + hash.slice(6) };
      if (section === "analisis-teknikal") {
        const path = parts.slice(1).join("/");
        return { kind: "url", href: BASE + "analisis-teknikal/" + (path === "index.html" ? "" : path) };
      }
      if (section === "baihe-gacha") {
        const id = u.searchParams.get("q") || u.searchParams.get("id") || "";
        if (u.pathname.endsWith("/penulis.html") && id) return { kind: "author", id: id };
        if (/^(52|jj):/.test(id)) return { kind: "id", id: id.toLowerCase() };
      }
    }
    return { kind: "unknown" };
  }

  function wordMatch(text, q) {
    return (" " + text + " ").includes(" " + q + " ");
  }
  function prefixWord(text, q) {
    return (" " + text).includes(" " + q);
  }

  function boundaryPrefix(text, term) {
    let at = text.indexOf(term);
    while (at !== -1) {
      if (at === 0 || !/[\p{L}\p{N}]/u.test(text[at - 1])) return true;
      at = text.indexOf(term, at + 1);
    }
    return false;
  }

  function score(e, q, terms, key) {
    // Joined pinyin lets users type e.g. "juege" for "Jué Gē".
    let joined = false;
    if (!terms.every(t => t.length <= 3 && /^[a-z0-9]+$/.test(t)
        ? boundaryPrefix(e.all, t)
        : e.all.includes(t))) {
      if (terms.length === 1 && q.length >= 4 && (key === "novel" || key === "penulis")) {
        const candidate = key === "novel" ? compact(e.py || "") : compact(e.t);
        if (candidate.includes(q)) joined = true;
      }
      if (!joined) return 0;
    }
    if (e.t === q || e.orig === q || e.py === q) return 120;
    if (e.t.startsWith(q + " ") || e.t.startsWith(q)) return wordMatch(e.t, q) || e.t.startsWith(q) && prefixWord(e.t, q) ? 100 : 75;
    if (key === "penulis" && e.t === q) return 120;
    if (e.a === q) return 95;
    if (wordMatch(e.t, q)) return 90;
    if (e.a && wordMatch(e.a, q)) return 82;
    if (e.a && e.a.startsWith(q)) return 78;
    if (terms.every(t => e.t.includes(t))) return e.t.includes(q) && !prefixWord(e.t, q) ? 40 : 65;
    if ((e.orig && e.orig.includes(q)) || (e.py && prefixWord(e.py, q))) return 70;
    if (e.a && terms.every(t => e.a.includes(t))) return prefixWord(e.a, q) ? 68 : 38;
    if (terms.every(t => (e.t + " " + e.a).includes(t))) return 55;
    if (wordMatch(e.x, q)) return 45;
    if (prefixWord(e.x, q)) return 35;
    return joined ? 45 : 20;
  }

  function search(raw) {
    const q = norm(raw);
    const terms = q.split(/\s+/).filter(Boolean);
    const link = parseLink(raw);
    const groups = [];
    if (!q && !link) return groups;

    GROUPS.forEach(function (g, order) {
      const key = g[0], list = data[key];
      if (!list) return;
      let hits = [];
      if (link) {
        if (key === "novel") {
          if (link.kind === "id" && ids.has(link.id)) hits = [ids.get(link.id)];
          if (link.kind === "path") hits = paths.get(link.path) || [];
        }
        if (!hits.length && link.kind === "url") hits = list.filter(e => e.href === link.href);
        if (key === "penulis" && link.kind === "author") {
          hits = list.filter((e, i) => rawAuthors[i][1] === link.id || e.title === link.id);
        }
        if (hits.length) groups.push({ key, label: g[1], hits: hits.map(e => ({ e, s: 200 })), order });
        return;
      }

      // Slight preference for educational technical pages over incidental indicator mentions.
      list.forEach(function (e, i) {
        let s = score(e, q, terms, key);
        if (!s) return;
        if (key === "teknikal" && e.href.includes("/teknikal-scroll/#kartu=s-")) s -= 8;
        hits.push({ e, s, i });
      });
      if (hits.length) {
        hits.sort((a, b) => b.s - a.s || (a.i - b.i));
        groups.push({ key, label: g[1], hits, order });
      }
    });

    // Put the strongest matching group first so Enter opens the most relevant item.
    groups.sort(function (a, b) {
      const diff = b.hits[0].s - a.hits[0].s;
if (diff !== 0) return diff;
      return a.order - b.order;
    });
    return groups;
  }

  function allLinks(key, raw, link) {
    const q = enc(raw.trim());
    if (key === "novel") return [[BASE + "baihe-gacha/jelajah.html?mode=cari&q=" + q, "Lihat semua"]];
    if (key === "penulis") return [[BASE + "baihe-gacha/penulis.html?q=" + q, "Lihat semua"]];
    if (key === "esai" || key === "buku") {
      return [[BASE + "esai-scroll/?q=" + q + "&jenis=" + key, "Lihat semua"]];
    }
    return [
      [BASE + "analisis-teknikal/", "Lihat semua"],
      [BASE + "teknikal-scroll/?q=" + q, "Teknikal Scroll"]
    ];
  }

  function show(on) {
    opened = on;
    panel.hidden = !on;
    input.setAttribute("aria-expanded", on ? "true" : "false");
    document.querySelector(".hero").classList.toggle("search-open", on);
    if (!on) input.removeAttribute("aria-activedescendant");
  }

  function close() {
    clearTimeout(timer);
    pendingEnter = false;
    show(false);
    active = -1;
  }

  function setActive(index) {
    const links = Array.from(panel.querySelectorAll(".cross-hit"));
    active = index;
    links.forEach(function (a, i) {
      a.classList.toggle("active", i === active);
      a.setAttribute("aria-selected", i === active ? "true" : "false");
    });
    if (active >= 0 && links[active]) {
      input.setAttribute("aria-activedescendant", links[active].id);
      links[active].scrollIntoView({ block: "nearest" });
    } else input.removeAttribute("aria-activedescendant");
  }

  function run() {
    clearTimeout(timer);
    const raw = input.value.trim();
    if (raw.length < 2) {
      results = [];
      show(false);
      panel.replaceChildren();
      return;
    }
    const previous = active >= 0 && panel.querySelector(".cross-hit.active");
    const previousHref = previous && lastQuery === raw ? previous.href : "";
    results = search(raw);
    lastQuery = raw;
    const frag = document.createDocumentFragment();

    const top = el("div", "cross-top");
    top.append(el("span", "", complete ? "Hasil pencarian di semua situs" : failed ? "Sebagian data gagal dimuat" : "Memuat data pencarian…"));
    const x = el("button", "cross-close", "Tutup");
    x.type = "button";
    x.setAttribute("aria-label", "Tutup hasil pencarian");
    x.addEventListener("click", close);
    top.append(x);
    frag.append(top);

    let index = 0;
    const link = parseLink(raw);
    results.forEach(function (g) {
      const section = el("section", "cross-group");
      section.dataset.group = g.key;
      const head = el("div", "cross-group-head");
      const h = el("h3", "", g.label);
      h.append(el("span", "cross-count", g.hits.length.toLocaleString("id-ID")));
      head.append(h);
      const right = el("div", "cross-all");
      // Forwarding a pasted link is only useful when the destination supports that link.
      let target = raw;
      if (link && g.key === "novel") target = g.hits[0].e.id;
      if (link && g.key === "esai" || link && g.key === "buku") target = g.hits[0].e.title;
      allLinks(g.key, target, link).forEach(function (pair) {
        const a = el("a", "", pair[1]);
        a.href = pair[0];
        a.setAttribute("aria-label", pair[1] + " — " + g.label);
        right.append(a);
      });
      head.append(right);
      section.append(head);

      const limit = g.expanded ? g.hits.length : 5;
      g.hits.slice(0, Math.min(limit, 100)).forEach(function (hit) {
        const a = el("a", "cross-hit");
        a.id = "cross-hit-" + index++;
        a.href = hit.e.href;
        a.setAttribute("role", "option");
        a.setAttribute("aria-selected", "false");
        a.append(el("span", "cross-title", hit.e.title));
        if (hit.e.sub) a.append(el("span", "cross-sub", hit.e.sub));
        section.append(a);
      });
      frag.append(section);
    });

    if (!results.length && complete) {
      frag.append(el("p", "cross-empty", "Tidak ada hasil untuk “" + raw + "”. Coba kata kunci lain."));
    }
    if (failed) {
      const retry = el("button", "cross-retry", "Coba muat lagi");
      retry.type = "button";
      retry.addEventListener("click", function () { load(); run(); });
      frag.append(retry);
    }
    panel.replaceChildren(frag);
    panel.setAttribute("aria-busy", complete || failed ? "false" : "true");
    show(true);
    active = -1;
    if (previousHref) {
      const links = Array.from(panel.querySelectorAll(".cross-hit"));
      const found = links.findIndex(a => a.href === previousHref);
      if (found >= 0) setActive(found);
    } else input.removeAttribute("aria-activedescendant");
  }

  function openFirst() {
    const links = Array.from(panel.querySelectorAll(".cross-hit"));
    const chosen = links[active >= 0 ? active : 0];
    if (chosen) {
      window.location.assign(chosen.href);
    }
  }

  function submit() {
    const raw = input.value.trim();
    if (raw.length < 2) {
      if (raw.length === 1) {
        show(true);
        panel.replaceChildren(el("p", "cross-empty", "Ketik minimal 2 karakter untuk mencari."));
      }
      return;
    }
    load();
    if (!complete && !failed) {
      pendingEnter = true;
      run();
      return;
    }
    if (lastQuery !== raw || !opened) {
      run();
    }
    openFirst();
  }

  input.addEventListener("focus", function () {
    load();
    if (input.value.trim().length >= 2) run();
  });
  input.addEventListener("click", function () {
    load();
    if (!opened && input.value.trim().length >= 2) run();
  });
  input.addEventListener("input", function (e) {
    if (e.isComposing) return;
    load();
    clearTimeout(timer);
    pendingEnter = false;
    active = -1;
    if (input.value.trim().length < 2) {
      results = [];
      lastQuery = "";
      panel.replaceChildren();
      show(false);
      return;
    }
    timer = setTimeout(run, 180);
  });
  input.addEventListener("compositionend", function () {
    clearTimeout(timer);
    timer = setTimeout(run, 180);
  });
  input.addEventListener("keydown", function (e) {
    if (e.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Enter") {
      e.preventDefault();
      submit();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!opened && input.value.trim().length >= 2) run();
      const count = panel.querySelectorAll(".cross-hit").length;
      if (!count) return;
      e.preventDefault();
      let next = active + (e.key === "ArrowDown" ? 1 : -1);
      if (next < 0) next = count - 1;
      if (next >= count) next = 0;
      setActive(next);
    }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && opened) {
      e.preventDefault();
      close();
      input.focus({ preventScroll: true });
      close();
    }
  });
  document.addEventListener("pointerdown", function (e) {
    if (!form.contains(e.target) && !panel.contains(e.target)) close();
  });
  document.addEventListener("focusin", function (e) {
    if (opened && !form.contains(e.target) && !panel.contains(e.target)) close();
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    submit();
  });
  window.addEventListener("pageshow", function () {
    if (document.activeElement !== input) close();
  });
})();
