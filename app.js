// IELTS Grammar Cards: cards in book order by lesson, search, show/hide backs, My cards (★), offline.
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem("gram." + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem("gram." + k, JSON.stringify(v)); } catch { toast("Couldn't save on this device"); } },
  };

  const D = window.GRAM;
  const cards = D.cards;
  const lessons = D.lessons;
  const byId = new Map(cards.map((c, i) => [c.id, i]));
  const book = $("book");
  const results = $("results");
  const qBox = $("q");

  // ---------- state ----------
  let showAll = store.get("backAll", false);
  let extra = store.get("extra", false);
  // Filter by the Phrases page (Settings): "yes" = only cards that have phrases there (ph), "no" = only cards that have none
  let phf = store.get("phf", "all");
  let textSize = store.get("size", 15);
  // Extras that are not on the paper cards. Both start off, so a card on the phone is as short as the printed one.
  let showMinh = store.get("minh", false);   // Minh's story lines + links to the stories
  let showLinks = store.get("links", false); // Phrases links + #tags
  let hideGaps = store.get("gaps", true);
  let index = window.GramSearch.createIndex(D, { stories: showMinh });
  let mine = store.get("mine", {}); // card id → { n: times wrong, first, last }
  const opened = new Set();
  const closed = new Set();
  const inBook = (c) => (extra || c.p === 1) && (phf === "all" || (phf === "yes") === !!c.ph);
  const isOpen = (i) => (showAll && !closed.has(i)) || opened.has(i);
  const today = () => new Date().toISOString().slice(0, 10);

  // ---------- card ----------
  function cardHtml(i, { open = isOpen(i), anchor = true, meta = "" } = {}) {
    const c = cards[i];
    const m = mine[c.id];
    return `<article class="card${open ? " open" : ""}${c.p ? "" : " np"}"${anchor ? ` id="${c.id}"` : ""} data-i="${i}">` +
      `<div class="ch"><a class="cid" href="#${c.id}" data-a="go">${c.id}</a><span class="typ">${esc(c.st)}</span>` +
      `<span class="stars" title="Importance">${"⭐".repeat(c.s)}</span><span class="tools">` +
      `<button type="button" data-a="star" class="${m ? "on" : ""}" title="I got this wrong (+1)" aria-label="I got this wrong"><svg class="ic" aria-hidden="true"><use href="#i-star"/></svg>${m ? m.n : ""}</button>` +
      `<button type="button" data-a="copy" title="Copy this card" aria-label="Copy card"><svg class="ic" aria-hidden="true"><use href="#i-copy"/></svg></button>` +
      `<button type="button" class="flip" data-a="flip" title="Show or hide the back" aria-label="Back of the card" aria-expanded="${open}"><svg class="ic" aria-hidden="true"><use href="#i-flip"/></svg></button></span></div>` +
      meta +
      `<div class="face" data-a="flip"><div class="front">${c.f}</div>${c.a ? `<div class="key"><span class="lbl">Key</span>${c.a}</div>` : ""}</div>` +
      `<div class="back"${open ? "" : " hidden"}></div></article>`;
  }
  // Lines from the Minh stories (web only, from _web/minh/*.md). Bold words are hidden until tapped when "gaps" is on.
  // x.n = sentence number(s) from stories.json: the link opens the story at that sentence and marks it (#W02-1?s=17).
  const STORY = "https://joyfulsteps.github.io/word-stories/#";
  const minhHtml = (c) => !showMinh || !c.m ? "" :
    `<div class="minh"><div class="mh"><span class="lbl">In Minh's story</span><span class="mhint">Tap a line to show the hidden words</span></div><ul>` +
    c.m.map((x) => `<li class="mx" data-a="mx"><span class="case">${x.k}</span><span class="ms">${x.s}</span><span class="src">` +
      (x.nw ? `<i>New sentence${x.id ? ", based on" : " (not in the stories)"}</i> ` : "") +
      (x.id ? `<a href="${STORY}${x.id}${x.n ? "?s=" + x.n : ""}" target="_blank" rel="noopener" data-a="ext" data-win="gram_story">${x.id}${x.t ? " · " + esc(x.t) : ""} ↗</a>` : "") +
      `</span></li>`).join("") + `</ul></div>`;
  // The phrases on the Phrases page that come from this card (ph, filled in at build time). A tap opens that phrase there.
  const PHRASES = "https://joyfulsteps.github.io/english-phrases/dict/#p=";
  const PH_SHOW = 6;
  const phrHtml = (c, all) => !showLinks || !c.ph ? "" :
    `<div class="phr"><span class="lbl">Trong Phrases</span>` +
    (all ? c.ph : c.ph.slice(0, PH_SHOW)).map(([id, p]) => `<a href="${PHRASES}${encodeURIComponent(id)}" target="_blank" rel="noopener" data-a="ext" data-win="ws_phrases">${esc(p)}</a>`).join(" · ") +
    (!all && c.ph.length > PH_SHOW ? ` <button type="button" class="phmore" data-a="phmore">+${c.ph.length - PH_SHOW} nữa</button>` : "") + `</div>`;
  const backHtml = (c, all) => c.b + minhHtml(c) + phrHtml(c, all) +
    (showLinks && c.tags.length ? `<div class="tags">${c.tags.map((t) => `<a href="#q=${encodeURIComponent(t)}">#${esc(t)}</a>`).join("")}</div>` : "");

  function fill(el) {
    const back = el.querySelector(".back");
    if (el.classList.contains("open") && !back.firstChild) back.innerHTML = backHtml(cards[+el.dataset.i]);
  }
  function mark(el, open) {
    el.classList.toggle("open", open);
    el.querySelector(".back").hidden = !open;
    el.querySelector(".flip").setAttribute("aria-expanded", String(open));
  }
  function setOpen(el, open) {
    mark(el, open);
    if (open) fill(el);
  }

  // Backs are filled only when a card comes near the screen, so "Back" on all 740 cards stays fast on a phone.
  const near = new Set();
  const io = new IntersectionObserver((list) => {
    for (const e of list) {
      if (e.isIntersecting) { near.add(e.target); fill(e.target); } else near.delete(e.target);
    }
  }, { rootMargin: "1500px 0px" });
  function observe(root) { root.querySelectorAll(".card").forEach((el) => io.observe(el)); }

  // ---------- book: one section per lesson ----------
  function renderBook() {
    io.disconnect();
    near.clear();
    const parts = lessons.map((l, li) => {
      const ids = [];
      cards.forEach((c, i) => { if (c.l === li && inBook(c)) ids.push(i); });
      return `<section class="lesson" id="${l.c}" data-l="${li}"><h2><span class="lc">${l.c}</span><span>${esc(l.t)}</span>` +
        `<span class="wk">Week ${l.w} · Lesson ${String(l.n).padStart(2, "0")} · ${ids.length} cards</span></h2>` +
        `<div class="grid">${ids.map((i) => cardHtml(i)).join("")}</div></section>`;
    });
    book.innerHTML = parts.join("");
    observe(book);
    if (!results.hidden) observe(results);
  }

  let currentLesson = 0;
  function trackLesson() {
    if (book.hidden) return;
    const top = document.querySelector("#bar").getBoundingClientRect().bottom + 30;
    let cur = 0;
    for (const s of book.children) { if (s.getBoundingClientRect().top <= top) cur = +s.dataset.l; else break; }
    if (cur !== currentLesson) { currentLesson = cur; showWhere(); }
  }
  function showWhere() { $("where").textContent = lessons[currentLesson].c; }
  let ticking = false;
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; trackLesson(); }); } }, { passive: true });

  // ---------- keep the place: the card at the top of the screen ----------
  // Saved in this history entry (so Back comes back here, not to the top of the lesson) and on the device
  // (so the app opens where you stopped). Restored by route() when the entry already has a place.
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  const headBottom = () => $("bar").getBoundingClientRect().bottom;
  function placeNow() {
    if (book.hidden) return { v: "results", y: Math.round(scrollY), shown };
    const top = headBottom();
    for (const s of book.children) {
      const r = s.getBoundingClientRect();
      if (r.bottom <= top) continue;
      for (const c of s.querySelectorAll(".card")) {
        const cr = c.getBoundingClientRect();
        if (cr.bottom > top + 4) return { v: "book", id: c.id, off: Math.round(cr.top - top) };
      }
      return { v: "book", id: s.id, off: Math.round(r.top - top) };
    }
    return { v: "book", id: null, off: 0 };
  }
  let restoring = false;
  let started = false;
  function savePlace() {
    if (restoring || !started) return;
    const p = placeNow();
    try { history.replaceState({ ...(history.state || {}), place: p }, ""); } catch { /* too many calls: next one */ }
    if (p.v === "book") store.set("place", p);
  }
  function putBack(p) {
    restoring = true;
    if (p.v === "book" && p.id) {
      const el = document.getElementById(p.id);
      if (el) {
        if (showAll) fillAround(el);
        redo = () => scrollTo(0, Math.max(0, el.getBoundingClientRect().top + scrollY - headBottom() - (p.off || 0)));
        redo();
      }
    } else scrollTo(0, p.y || 0);
    trackLesson();
    setTimeout(() => { restoring = false; }, 150);
  }
  // The first jump can land early: fonts that arrive later (emoji ⭐) change card heights.
  // Line the card up again once they are in, unless you have already moved the page yourself.
  let redo = null;
  let moved = false;
  ["touchstart", "wheel", "keydown", "mousedown"].forEach((t) => addEventListener(t, () => { moved = true; }, { passive: true, once: true }));
  const again = () => { if (redo && !moved) redo(); };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(again, 60));
  addEventListener("load", () => setTimeout(again, 60));
  let placeTimer = 0;
  addEventListener("scroll", () => { clearTimeout(placeTimer); placeTimer = setTimeout(savePlace, 200); }, { passive: true });
  addEventListener("pagehide", savePlace);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") savePlace(); });
  // A link inside the page makes a new history entry: write down the place first
  document.addEventListener("click", (ev) => { if (ev.target.closest && ev.target.closest('a[href^="#"]')) { clearTimeout(placeTimer); savePlace(); } }, true);

  function showBook() {
    results.hidden = true;
    results.innerHTML = "";
    book.hidden = false;
  }
  function showResults(html) {
    results.innerHTML = html;
    results.hidden = false;
    book.hidden = true;
    observe(results);
    scrollTo(0, 0);
  }
  function flash(el) { el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }
  // With every back shown, backs above the target fill in after the jump and push it down.
  // Fill the nearby ones first so the jump lands where it should.
  function fillAround(card) {
    const list = [...book.querySelectorAll(".card")];
    const at = card ? Math.max(0, list.indexOf(card)) : 0;
    for (let k = Math.max(0, at - 40); k < Math.min(list.length, at + 12); k++) fill(list[k]);
  }
  function land(target, card) {
    if (showAll) fillAround(card);
    redo = () => target.scrollIntoView({ block: "start" });
    redo();
  }

  function goCard(i) {
    const c = cards[i];
    opened.add(i);
    closed.delete(i);
    if (!inBook(c) && (extra || c.p === 1)) { setPhf("all"); toast("Đã bỏ lọc Phrases để mở thẻ này"); }
    if (!inBook(c)) {
      // C, D, G cards are not in the book unless turned on in Settings: show the card by itself.
      showResults(`<div class="rhead"><span class="grow">Not on paper (type ${c.t}). Turn on C, D, G cards in Settings to see it in the book.</span></div>` +
        `<div class="grid">${cardHtml(i, { open: true, anchor: false })}</div>`);
      return;
    }
    clearBox();
    showBook();
    const el = document.getElementById(c.id);
    setOpen(el, true);
    land(el, el);
    flash(el);
    currentLesson = c.l;
    showWhere();
  }
  function goLesson(li) {
    clearBox();
    showBook();
    const sec = document.getElementById(lessons[li].c);
    land(sec, sec.querySelector(".card"));
    currentLesson = li;
    showWhere();
  }

  // ---------- links inside the page: #W02B06-A-04, #W02B06, #q=…, #mine ----------
  function go(hash) {
    clearTimeout(placeTimer);
    savePlace();
    if (location.hash === "#" + hash) route();
    else location.hash = hash;
  }
  function route() {
    const h = decodeURIComponent(location.hash.slice(1));
    // Back, Forward or a reload: this entry already has a place, so go back to it instead of jumping again
    const back = history.state && history.state.place;
    if (back) {
      if (back.v === "book") { clearBox(); showBook(); putBack(back); return; }
      if (h.startsWith("q=")) { qBox.value = h.slice(2); runSearch(false, back.shown); putBack(back); return; }
      if (h === "mine") { clearBox(); showMine(); putBack(back); return; }
    }
    if (!h) {
      if (!qBox.value.trim()) {
        showBook();
        const p = !started && store.get("place", null);   // opening the app: where you stopped last time
        if (p) putBack(p);
      }
      return;
    }
    if (h.startsWith("q=")) { qBox.value = h.slice(2); runSearch(false); return; }
    if (h === "mine") { clearBox(); showMine(); return; }
    const id = h.toUpperCase();
    if (byId.has(id)) { goCard(byId.get(id)); return; }
    const li = lessons.findIndex((l) => l.c === id);
    if (li >= 0) { goLesson(li); return; }
    qBox.value = h;
    runSearch(false);
  }
  addEventListener("hashchange", route);

  // ---------- search ----------
  const PAGE = 80;
  let last = null;
  let typeOnly = null;
  let shown = PAGE;
  function clearBox() { qBox.value = ""; last = null; }
  function runSearch(updateHash, keepShown) {
    const q = qBox.value.trim();
    if (updateHash) history.replaceState(null, "", q ? "#q=" + encodeURIComponent(q) : location.pathname + location.search);
    if (!q) { last = null; showBook(); return; }
    last = { q, r: window.GramSearch.search(index, q) };
    typeOnly = null;
    shown = keepShown || PAGE;
    renderResults();
  }
  function renderResults() {
    const { q, r } = last;
    if (r.kind === "card") {
      const c = cards[r.card];
      showResults(`<div class="rhead"><span class="grow">Card <b>${c.id}</b> · ${esc(lessons[c.l].t)}</span>` +
        (inBook(c) ? `<a class="btn" href="#${c.id}">Open in book →</a>` : "") + `</div>` +
        `<div class="grid">${cardHtml(r.card, { open: true, anchor: false })}</div>`);
      return;
    }
    if (r.kind === "lesson") {
      const l = lessons[r.lesson];
      const ids = cards.map((c, i) => i).filter((i) => cards[i].l === r.lesson && inBook(cards[i]));
      showResults(`<div class="rhead"><span class="grow">Lesson <b>${l.c}</b> · ${esc(l.t)} · ${ids.length} cards</span><a class="btn" href="#${l.c}">Open in book →</a></div>` +
        `<div class="grid">${ids.map((i) => cardHtml(i, { anchor: false })).join("")}</div>`);
      return;
    }
    const all = r.hits.filter((h) => inBook(cards[h.i]));
    const types = [...new Set(all.map((h) => cards[h.i].t))].sort();
    const list = typeOnly ? all.filter((h) => cards[h.i].t === typeOnly) : all;
    let html = `<div class="rhead"><span class="grow">${list.length} card${list.length === 1 ? "" : "s"} for “${esc(q)}”</span>`;
    if (types.length > 1) {
      html += `<button type="button" data-a="type" data-t="" aria-pressed="${!typeOnly}">All</button>` +
        types.map((t) => `<button type="button" data-a="type" data-t="${t}" aria-pressed="${typeOnly === t}">${t}</button>`).join("");
    }
    html += `</div>`;
    if (r.lessons.length) {
      html += `<div class="lessonhits">${r.lessons.map((li) => `<a href="#${lessons[li].c}"><b>${lessons[li].c}</b>${esc(lessons[li].t)}</a>`).join("")}</div>`;
    }
    if (!list.length) {
      const hidden = r.hits.length - all.length;
      html += `<p class="nope">No card found.${hidden ? ` ${hidden} C, D, G card${hidden === 1 ? "" : "s"} match — turn them on in Settings.` : " Try fewer words, the English name (present perfect), or a card code like w2b6a4."}</p>`;
    }
    html += `<div class="grid">${list.slice(0, shown).map((h) => cardHtml(h.i, { anchor: false })).join("")}</div>`;
    if (list.length > shown) html += `<div class="rhead"><button type="button" data-a="more">Show ${Math.min(PAGE, list.length - shown)} more</button></div>`;
    showResults(html);
  }

  let timer = 0;
  qBox.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => runSearch(true), 140); });
  qBox.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") { clearBox(); runSearch(true); qBox.blur(); }
    if (ev.key === "Enter") { clearTimeout(timer); runSearch(true); qBox.blur(); }
  });
  $("qClear").addEventListener("click", () => { clearBox(); runSearch(true); qBox.focus(); });
  addEventListener("keydown", (ev) => {
    const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || "");
    if ((ev.key === "/" && !typing) || (ev.key.toLowerCase() === "k" && (ev.ctrlKey || ev.metaKey))) { ev.preventDefault(); qBox.focus(); qBox.select(); }
  });

  // ---------- My cards (★ = I got this wrong) ----------
  function saveMine() { store.set("mine", mine); updateMineCount(); }
  function updateMineCount() {
    const n = Object.keys(mine).length;
    $("mineCount").hidden = !n;
    $("mineCount").textContent = n;
  }
  function refreshStars(id) {
    const m = mine[id];
    document.querySelectorAll(`.card[data-i="${byId.get(id)}"] [data-a="star"]`).forEach((b) => {
      b.classList.toggle("on", !!m);
      if (b.lastChild.nodeType === 3) b.lastChild.textContent = m ? m.n : "";
      else if (m) b.append(String(m.n));
    });
  }
  function showMine() {
    const ids = Object.keys(mine).filter((id) => byId.has(id))
      .sort((a, b) => mine[b].n - mine[a].n || (mine[b].last > mine[a].last ? 1 : -1));
    let html = `<div class="rhead"><span class="grow"><b>My cards</b> · ${ids.length} card${ids.length === 1 ? "" : "s"} you got wrong</span>`;
    if (ids.length) html += `<button type="button" data-a="copyMine">Copy list</button>`;
    html += `</div>`;
    if (!ids.length) html += `<p class="nope">Nothing yet. Tap ☆ on a card when you get that grammar point wrong. The list stays on this device.</p>`;
    html += `<div class="grid">${ids.map((id) => {
      const m = mine[id];
      const meta = `<div class="minemeta">★ ${m.n} · first ${m.first} · last ${m.last}<span class="grow"></span><button type="button" data-a="less">−1</button><button type="button" data-a="unmine">Remove</button></div>`;
      return cardHtml(byId.get(id), { anchor: false, meta });
    }).join("")}</div>`;
    showResults(html);
  }
  $("mine").addEventListener("click", () => go("mine"));

  // ---------- copy ----------
  const toText = (h) => String(h)
    .replace(/<span class="lbl">([^<]*)<\/span>/g, "$1: ")
    .replace(/<\/(p|li|div|tr|pre|blockquote)>|<br>/g, "\n").replace(/<\/t[dh]>/g, " | ")
    .replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&")
    .replace(/[ \t]+\n/g, "\n").replace(/\n{2,}/g, "\n").trim();
  const minhText = (c) => !showMinh || !c.m ? "" : "\nIn Minh's story:\n" +
    c.m.map((x) => `- ${toText(x.k)}: ${toText(x.s)}${x.nw ? " (new sentence)" : ""}${x.id ? ` (${x.id})` : ""}`).join("\n");
  const cardText = (c) => `${c.id} (${c.st})\n${toText(c.f)}\nKey: ${toText(c.a)}\n${toText(c.b)}${minhText(c)}`;
  async function copy(text, done) {
    try { await navigator.clipboard.writeText(text); toast(done); return; } catch { /* fall back below */ }
    const t = document.createElement("textarea");
    t.value = text;
    document.body.append(t);
    t.select();
    const ok = document.execCommand("copy");
    t.remove();
    toast(ok ? done : "Couldn't copy");
  }

  // ---------- links to other sites ----------
  // Same as the dictionary: on a computer the story (or dictionary) opens in one small window on the right, reused by
  // the next link, so the card stays in view; on a phone target=_blank opens a new tab as usual.
  const wide = () => window.matchMedia("(min-width: 760px) and (hover: hover)").matches;
  function openExternal(ev, a) {
    if (!wide() || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;   // Ctrl/Shift-click: the browser's own new tab
    ev.preventDefault();
    const w = Math.min(980, screen.availWidth - 80);
    const h = Math.min(860, screen.availHeight - 80);
    const win = window.open(a.href, a.dataset.win || "gram_ext", `popup=yes,width=${w},height=${h},left=${screen.availWidth - w - 20},top=40`);
    if (win) win.focus(); else window.open(a.href, "_blank", "noopener");
  }

  // ---------- clicks ----------
  document.addEventListener("click", (ev) => {
    const a = ev.target.closest("[data-a]");
    if (!a) return;
    const el = a.closest(".card");
    const i = el ? +el.dataset.i : -1;
    switch (a.dataset.a) {
      case "flip": {
        if (String(getSelection?.() || "")) return; // selecting text should not flip the card
        const open = !el.classList.contains("open");
        if (open) { opened.add(i); closed.delete(i); } else { opened.delete(i); closed.add(i); }
        setOpen(el, open);
        if (!open && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" });
        break;
      }
      case "go": ev.preventDefault(); go(cards[i].id); break;
      case "phmore": el.querySelector(".back").innerHTML = backHtml(cards[i], true); break;
      case "mx": if (!String(getSelection?.() || "")) a.classList.toggle("shown"); break;
      case "ext": openExternal(ev, a); break; // computer: a window beside this one; phone: a new tab
      case "star": {
        const id = cards[i].id;
        const m = mine[id] || { n: 0, first: today() };
        m.n += 1;
        m.last = today();
        mine[id] = m;
        saveMine();
        refreshStars(id);
        toast(`★ ${m.n} · saved in My cards`);
        break;
      }
      case "less": case "unmine": {
        const id = cards[i].id;
        if (a.dataset.a === "less" && mine[id].n > 1) mine[id].n -= 1; else delete mine[id];
        saveMine();
        refreshStars(id);
        showMine();
        break;
      }
      case "copy": copy(cardText(cards[i]), "Card copied"); break;
      case "copyMine": {
        const lines = Object.entries(mine).sort((x, y) => y[1].n - x[1].n)
          .map(([id, m]) => `${id} ★${m.n} (last ${m.last}) ${toText(cards[byId.get(id)]?.f || "")}`);
        copy(lines.join("\n"), "List copied");
        break;
      }
      case "type": typeOnly = a.dataset.t || null; shown = PAGE; renderResults(); break;
      case "more": shown += PAGE; { const y = scrollY; renderResults(); scrollTo(0, y); } break;
      case "lesson": $("jump").close(); go(lessons[+a.dataset.l].c); break;
    }
  });

  // ---------- show all backs ----------
  function setShowAll(on) {
    showAll = on;
    store.set("backAll", on);
    opened.clear();
    closed.clear();
    $("backAll").setAttribute("aria-pressed", String(on));
    $("setBack").checked = on;
    document.querySelectorAll(".card").forEach((el) => mark(el, on));
    if (on) near.forEach(fill);
  }
  $("backAll").addEventListener("click", () => setShowAll(!showAll));
  $("setBack").addEventListener("change", (ev) => setShowAll(ev.target.checked));

  // ---------- jump dialog ----------
  function buildJump() {
    let html = "";
    for (let w = 1; w <= 8; w++) {
      const ls = lessons.map((l, li) => [l, li]).filter(([l]) => l.w === w);
      if (!ls.length) continue;
      html += `<h4>Week ${w}${D.weeks[w] ? " · " + esc(D.weeks[w]) : ""}</h4><div class="ls">` +
        ls.map(([l, li]) => `<button type="button" data-a="lesson" data-l="${li}"><b>${l.c}</b>${esc(l.t)}</button>`).join("") + `</div>`;
    }
    $("lessons").innerHTML = html;
    const at = new Map(lessons.map((l, li) => [l.c, li]));
    $("anki").innerHTML = D.anki.map(([name, codes]) => `<div class="ar"><span>${esc(name)}</span>` +
      codes.filter((c) => at.has(c)).map((c) => `<button type="button" data-a="lesson" data-l="${at.get(c)}" title="${esc(lessons[at.get(c)].t)}"><b>${c}</b></button>`).join("") + `</div>`).join("");
  }
  $("where").addEventListener("click", () => {
    $("lessons").querySelectorAll("button").forEach((b) => b.classList.toggle("here", +b.dataset.l === currentLesson));
    $("jump").showModal();
    $("lessons").querySelector(".here")?.scrollIntoView({ block: "center" });
  });

  // ---------- settings ----------
  function applySize() { document.documentElement.style.setProperty("--size", textSize + "px"); }
  $("gear").addEventListener("click", () => $("settings").showModal());
  $("sizeDown").addEventListener("click", () => { textSize = Math.max(12, textSize - 1); store.set("size", textSize); applySize(); });
  $("sizeUp").addEventListener("click", () => { textSize = Math.min(22, textSize + 1); store.set("size", textSize); applySize(); });
  function applyGaps() {
    document.body.classList.toggle("gaps", hideGaps);
    $("setGaps").disabled = !showMinh;
  }
  $("setGaps").addEventListener("change", (ev) => { hideGaps = ev.target.checked; store.set("gaps", hideGaps); applyGaps(); });

  // ---------- extras that are not on paper (Settings) ----------
  // Build the backs again with or without them, and keep the card at the top of the screen where it is.
  function redrawBacks() {
    const top = headBottom();
    const at = [...(book.hidden ? results : book).querySelectorAll(".card")].find((el) => el.getBoundingClientRect().bottom > top + 4);
    const y = at && at.getBoundingClientRect().top;
    document.querySelectorAll(".card").forEach((el) => {
      const back = el.querySelector(".back");
      if (!back.firstChild) return;
      back.innerHTML = "";
      fill(el);
    });
    if (at) scrollBy(0, at.getBoundingClientRect().top - y);
  }
  $("setMinh").addEventListener("change", (ev) => {
    showMinh = ev.target.checked;
    store.set("minh", showMinh);
    index = window.GramSearch.createIndex(D, { stories: showMinh });
    applyGaps();
    redrawBacks();
  });
  $("setLinks").addEventListener("change", (ev) => {
    showLinks = ev.target.checked;
    store.set("links", showLinks);
    redrawBacks();
  });

  // ---------- filter by Phrases (Settings) ----------
  const paperOk = (c) => extra || c.p === 1;
  function phCounts() {
    const base = cards.filter(paperOk);
    const yes = base.filter((c) => c.ph).length;
    const n = { all: base.length, yes, no: base.length - yes };
    const name = { all: "Mọi thẻ", yes: "Có trong Phrases", no: "Chưa có trong Phrases" };
    for (const o of $("setPh").options) o.textContent = `${name[o.value]} (${n[o.value].toLocaleString("vi-VN")})`;
    $("setPh").value = phf;
    return n;
  }
  function phNote() {
    const note = $("phnote");
    note.hidden = phf === "all";
    if (note.hidden) return;
    const n = phCounts();
    note.innerHTML = `Chỉ hiện thẻ ${phf === "yes" ? "có" : "chưa có"} trong Phrases: <b>${n[phf].toLocaleString("vi-VN")}</b> / ${n.all.toLocaleString("vi-VN")} <button type="button" id="phOff">Bỏ lọc</button>`;
  }
  function setPhf(v) {
    phf = v;
    store.set("phf", v);
    renderBook();
    phNote();
    if (!book.hidden) { scrollTo(0, 0); trackLesson(); }
  }
  $("setPh").addEventListener("change", (ev) => setPhf(ev.target.value));
  $("gear").addEventListener("click", phCounts);
  $("phnote").addEventListener("click", (ev) => { if (ev.target.id === "phOff") setPhf("all"); });
  $("setExtra").addEventListener("change", (ev) => {
    extra = ev.target.checked;
    store.set("extra", extra);
    const keep = lessons[currentLesson].c;
    renderBook();
    if (last) renderResults();
    else if (!book.hidden) document.getElementById(keep).scrollIntoView({ block: "start" });
  });

  // ---------- toast ----------
  let toastTimer = 0;
  function toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2400);
  }

  // ---------- start ----------
  applySize();
  applyGaps();
  $("setGaps").checked = hideGaps;
  $("setMinh").checked = showMinh;
  $("setLinks").checked = showLinks;
  $("setExtra").checked = extra;
  $("backAll").setAttribute("aria-pressed", String(showAll));
  $("setBack").checked = showAll;
  $("build").textContent = `Build ${D.build} · ${cards.filter((c) => c.p).length} printed cards, ${cards.length} in all.`;
  updateMineCount();
  buildJump();
  renderBook();
  phNote();
  showWhere();
  route();
  started = true;

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
