// Search core for IELTS Grammar Cards. Pure (no DOM), so it runs in the page and in node tests.
(function (root) {
  "use strict";

  const fold = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d").toLowerCase();
  const norm = (s) => fold(s).replace(/[^a-z0-9]+/g, " ").trim();
  const ENT = { "&lt;": "<", "&gt;": ">", "&amp;": "&", "&quot;": '"', "&#x27;": "'" };
  const plain = (h) => String(h ?? "").replace(/<[^>]+>/g, " ").replace(/&(lt|gt|amp|quot|#x27);/g, (m) => ENT[m]);

  // Vietnamese grammar names → English names used on the cards (all folded, no accents).
  const VI = [
    ["hien tai hoan thanh tiep dien", ["present perfect continuous"]],
    ["qua khu hoan thanh tiep dien", ["past perfect continuous"]],
    ["tuong lai hoan thanh tiep dien", ["future perfect continuous"]],
    ["hien tai hoan thanh", ["present perfect"]],
    ["qua khu hoan thanh", ["past perfect"]],
    ["tuong lai hoan thanh", ["future perfect"]],
    ["hien tai tiep dien", ["present continuous"]],
    ["qua khu tiep dien", ["past continuous"]],
    ["tuong lai tiep dien", ["future continuous"]],
    ["hien tai don", ["present simple", "simple present"]],
    ["qua khu don", ["simple past", "past simple"]],
    ["tuong lai don", ["future simple", "will"]],
    ["tuong lai gan", ["going to"]],
    ["bi dong", ["passive"]],
    ["dieu kien", ["conditional"]],
    ["menh de quan he", ["relative clause"]],
    ["menh de trang ngu", ["adverbial clause"]],
    ["menh de danh tu", ["noun clause"]],
    ["rut gon", ["reduced clause", "participle"]],
    ["phan tu", ["participle"]],
    ["mao tu", ["article"]],
    ["gioi tu", ["preposition"]],
    ["danh dong tu", ["gerund"]],
    ["dong tu nguyen mau", ["infinitive"]],
    ["nguyen mau", ["infinitive"]],
    ["gian tiep", ["reported speech"]],
    ["tuong thuat", ["reported speech"]],
    ["so sanh hon nhat", ["superlative"]],
    ["so sanh nhat", ["superlative"]],
    ["so sanh hon", ["comparative"]],
    ["so sanh", ["comparative", "comparison"]],
    ["dao ngu", ["inversion"]],
    ["cau che", ["cleft"]],
    ["luong tu", ["quantifier"]],
    ["dai tu", ["pronoun"]],
    ["tinh tu", ["adjective"]],
    ["trang tu", ["adverb"]],
    ["dong tu khuyet thieu", ["modal"]],
    ["khuyet thieu", ["modal"]],
    ["cau uoc", ["wish"]],
    ["gia dinh", ["subjunctive"]],
    ["lien tu", ["conjunction", "linking"]],
    ["tu noi", ["linking", "discourse marker"]],
    ["dau cau", ["punctuation"]],
    ["hoa hop", ["agreement"]],
    ["khong dem duoc", ["uncountable"]],
    ["dem duoc", ["countable"]],
    ["cum dong tu", ["phrasal verb"]],
    ["han dinh tu", ["determiner"]],
    ["so huu", ["possessive"]],
  ];
  const SAME = [["simple past", "past simple"], ["simple present", "present simple"], ["future simple", "simple future"],
    ["continuous", "progressive"]];

  function expand(qn) {
    const out = new Set([qn]);
    for (const [vi, ens] of VI) if ((" " + qn + " ").includes(" " + vi + " ")) for (const en of ens) out.add((" " + qn + " ").replace(" " + vi + " ", " " + en + " ").trim());
    for (const v of [...out]) for (const [a, b] of SAME) {
      if ((" " + v + " ").includes(" " + a + " ")) out.add((" " + v + " ").replace(" " + a + " ", " " + b + " ").trim());
      if ((" " + v + " ").includes(" " + b + " ")) out.add((" " + v + " ").replace(" " + b + " ", " " + a + " ").trim());
    }
    return [...out];
  }

  // Card codes: "W02B06-A-04", "w2b6a4", "b06 a04", "W02B06" (lesson). Week is optional because lesson numbers are unique.
  const CODE = /^\s*(?:w\s*0?(\d)\s*[-\s]*)?b\s*0?(\d{1,2})(?:\s*[-\s]?\s*([a-g])\s*[-\s]?\s*0?(\d{1,2}))?\s*$/i;
  const CODE_ANY = /\bw\s*0?(\d)\s*-?\s*b\s*0?(\d{1,2})(?:\s*-?\s*([a-g])\s*-?\s*0?(\d{1,2}))?/i;
  function parseCode(q) {
    const m = CODE.exec(q) || CODE_ANY.exec(q);
    if (!m) return null;
    return { week: m[1] ? +m[1] : null, lesson: +m[2], type: m[3] ? m[3].toUpperCase() : null, num: m[4] ? +m[4] : null };
  }

  // opts.stories = false leaves the Minh lines out of the search (used while they are hidden on the cards).
  function createIndex(data, opts = {}) {
    const stories = opts.stories !== false;
    const lessonCode = data.lessons.map((l) => l.c);
    const rows = data.cards.map((c) => ({
      front: " " + norm(plain(c.f)) + " ",
      key: " " + norm(plain(c.a)) + " ",
      tags: c.tags.map((t) => norm(t)),
      tagText: " " + norm(c.tags.join(" ")) + " ",
      body: " " + norm(plain(c.b) + " " + ((stories && c.m) || []).map((x) => plain(x.s)).join(" ")) + " ",
    }));
    const byId = new Map(data.cards.map((c, i) => [c.id, i]));
    const lessonOf = new Map(data.lessons.map((l, i) => [l.n, i]));
    return { data, rows, byId, lessonOf, lessonCode, lessonTitle: data.lessons.map((l) => " " + norm(l.t) + " ") };
  }

  // A phrase matches when it starts at a word boundary; the last word may be unfinished (typing "presen").
  const has = (text, q) => text.includes(" " + q);
  const hasWord = (text, q) => text.includes(" " + q + " ");
  const allWords = (text, words) => words.every((w) => has(text, w));

  function tierOf(r, q) {
    const words = q.split(" ");
    if (r.tags.includes(q)) return 1;
    if (hasWord(r.front, q)) return 2;
    if (hasWord(r.key, q)) return 3;
    if (has(r.front, q) || has(r.key, q)) return 4;
    if (allWords(r.tagText, words)) return 5;
    if (hasWord(r.body, q)) return 6;
    if (words.length > 1 && allWords(r.front + r.key + r.tagText, words)) return 7;
    if (has(r.body, q)) return 8;
    if (words.length > 1 && allWords(r.front + r.key + r.tagText + r.body, words)) return 9;
    return 0;
  }

  // Returns { kind: "card" | "lesson" | "text" | "none", card, lesson, hits: [{ i, tier }], lessons: [lesson index] }
  function search(index, query, opts = {}) {
    const keep = opts.filter || (() => true);
    const q = String(query ?? "").trim();
    if (!q) return { kind: "none", hits: [], lessons: [] };
    const code = parseCode(q);
    if (code) {
      const li = index.lessonOf.get(code.lesson);
      if (li !== undefined && (code.week === null || index.data.lessons[li].w === code.week)) {
        const lc = index.lessonCode[li];
        if (code.type && code.num !== null) {
          const id = `${lc}-${code.type}-${String(code.num).padStart(2, "0")}`;
          const i = index.byId.get(id);
          if (i !== undefined) return { kind: "card", card: i, hits: [{ i, tier: 0 }], lessons: [li] };
        }
        if (CODE.test(q)) return { kind: "lesson", lesson: li, hits: [], lessons: [li] };
      }
    }
    const qn = norm(q);
    if (!qn) return { kind: "none", hits: [], lessons: [] };
    const alts = expand(qn);
    const hits = [];
    index.rows.forEach((r, i) => {
      if (!keep(index.data.cards[i])) return;
      let best = 0;
      for (const a of alts) { const t = tierOf(r, a); if (t && (!best || t < best)) best = t; }
      if (best) hits.push({ i, tier: best });
    });
    hits.sort((a, b) => a.tier - b.tier || a.i - b.i);
    const lessons = [];
    index.lessonTitle.forEach((t, li) => { if (alts.some((a) => has(t, a))) lessons.push(li); });
    return { kind: "text", hits, lessons };
  }

  const api = { fold, norm, plain, expand, parseCode, createIndex, search };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.GramSearch = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
