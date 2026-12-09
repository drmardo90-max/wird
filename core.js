/* WIRD core: pure logic (index, juz progress, Hijri, wird). Works in browser (window.WC) and Node (module.exports). */
(function (root) {
  'use strict';
  const DAY = 86400000;

  /* ---------- Mushaf index ---------- */
  function buildIndex(M) {
    const suras = M.suras;                       // [name, ayahCount, firstPage]
    const base = [0];                            // abs id of ayah 0 of each sura
    for (let s = 1; s <= 114; s++) base[s] = base[s - 1] + (s > 1 ? suras[s - 2][1] : 0);
    const abs = (s, v) => base[s] + v;           // 1..6236
    const juzOfAbs = a => { let j = 1; while (j < 30 && M.juz[j] <= a) j++; return j; };
    const pages = M.pages;                       // index 0 = page 1
    const pageInfo = [null];                     // per page: {juz:Set, words:{j:n}, firstAbs, lastAbs, suras:[]}
    const juzWords = new Array(31).fill(0);
    const juzPages = Array.from({ length: 31 }, () => []);
    const suraPage = []; for (let s = 1; s <= 114; s++) suraPage[s] = suras[s - 1][2];
    const wordPage = new Map();                  // key abs*1000+word -> page
    const wIdx = [];                             // wIdx[p-1][line][item] = word number in its ayah (0 if not a word)
    const wcount = {};
    const lastWord = [0], firstWord = [0];       // key of first/last word on each page
    for (let p = 1; p <= 604; p++) {
      const info = { words: {}, firstAbs: 0, lastAbs: 0, suras: [], juzList: [] };
      const pw = [];
      for (const line of pages[p - 1]) {
        const lw = [];
        pw.push(lw);
        if (!Array.isArray(line[0])) { if (line[0] === 'h' && !info.suras.includes(line[1])) info.suras.push(line[1]); continue; }
        for (const w of line) {
          const a = abs(w[2], w[3]);
          if (!info.firstAbs) info.firstAbs = a; info.lastAbs = a;
          if (!info.suras.includes(w[2])) info.suras.push(w[2]);
          if (w[4] !== 'w') { lw.push(0); continue; }
          const n = wcount[a] = (wcount[a] || 0) + 1; lw.push(n);
          const key = a * 1000 + n; wordPage.set(key, p);
          if (!firstWord[p]) firstWord[p] = key; lastWord[p] = key;
          const j = juzOfAbs(a);
          info.words[j] = (info.words[j] || 0) + 1; juzWords[j]++;
          if (!info.juzList.includes(j)) info.juzList.push(j);
        }
      }
      for (const j of info.juzList) juzPages[j].push(p);
      pageInfo.push(info); wIdx.push(pw);
    }
    // quarters (rub' al-hizb): 240 entries, abs ayah ids
    const quarters = M.hq.map((a, i) => {
      const p = M.ap[a - 1]; // page holding the start of ayah a
      return { abs: a, i, hizb: Math.floor(i / 4) + 1, q: i % 4, page: p, juz: juzOfAbs(a) };
    });
    return { abs, juzOfAbs, pageInfo, juzWords, juzPages, quarters, suraPage, wordPage, wIdx, firstWord, lastWord };
  }

  // main juz of a page = juz with most words on it (for titles)
  function pageJuz(IX, p) {
    const w = IX.pageInfo[p].words; let best = 0, n = -1;
    for (const j in w) if (w[j] > n) { n = w[j]; best = +j; }
    return best || IX.juzOfAbs(IX.pageInfo[p].firstAbs);
  }

  /* Progress inside juz j when the reader is on page p (pages before p counted as read).
     done=true means the reader finished the last page of the juz. Returns fraction by words. */
  function juzProgress(IX, j, p, done) {
    const pages = IX.juzPages[j], total = IX.juzWords[j];
    if (done) return { frac: 1, read: pages.length, remain: 0, total: pages.length };
    let before = 0, readPages = 0;
    for (const q of pages) { if (q < p) { before += IX.pageInfo[q].words[j] || 0; readPages++; } }
    const inJuz = pages.includes(p);
    if (!inJuz && p > pages[pages.length - 1]) return { frac: 1, read: pages.length, remain: 0, total: pages.length };
    return { frac: total ? before / total : 0, read: readPages, remain: pages.length - readPages, total: pages.length };
  }

  /* words of juz j before word key k (abs*1000+n), for voice-precise progress */
  function juzWordsBefore(IX, M, j, key) {
    let n = 0;
    for (const p of IX.juzPages[j]) {
      const L = M.pages[p - 1];
      for (let li = 0; li < L.length; li++) {
        const line = L[li]; if (!Array.isArray(line[0])) continue;
        for (let i = 0; i < line.length; i++) {
          const w = line[i]; if (w[4] !== 'w') continue;
          const a = IX.abs(w[2], w[3]); const k = a * 1000 + IX.wIdx[p - 1][li][i];
          if (k >= key) return n;
          if (IX.juzOfAbs(a) === j) n++;
        }
      }
    }
    return n;
  }

  // fraction position of each rub' start inside juz j (by words), for ticks on the bar
  function juzQuarterTicks(IX, M, j) {
    const total = IX.juzWords[j];
    return IX.quarters.filter(q => q.juz === j).map(q => {
      let n = 0;
      for (const p of IX.juzPages[j]) {
        for (const line of M.pages[p - 1]) {
          if (!Array.isArray(line[0])) continue;
          for (const w of line) {
            if (w[4] !== 'w') continue;
            const a = IX.abs(w[2], w[3]);
            if (a >= q.abs) return { ...q, frac: n / total };
            if (IX.juzOfAbs(a) === j) n++;
          }
        }
      }
      return { ...q, frac: n / total };
    });
  }

  /* ---------- Dates ---------- */
  const iso = d => { const y = d.getFullYear(), m = d.getMonth() + 1, x = d.getDate(); return y + '-' + (m < 10 ? '0' : '') + m + '-' + (x < 10 ? '0' : '') + x; };
  const fromIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const addDays = (s, n) => { const d = fromIso(s); d.setDate(d.getDate() + n); return iso(d); };
  const diffDays = (a, b) => Math.round((fromIso(a) - fromIso(b)) / DAY);

  let uqFmt = null;
  function uq(s) { // Umm al-Qura parts for ISO date
    if (!uqFmt) uqFmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
    const [y, m, d] = s.split('-').map(Number);
    const parts = uqFmt.formatToParts(new Date(Date.UTC(y, m - 1, d, 12)));
    const g = t => +parts.find(x => x.type === t).value.replace(/\D/g, '');
    return { y: g('year'), m: g('month'), d: g('day') };
  }
  const mkey = (y, m) => y + '-' + (m < 10 ? '0' : '') + m;

  /* Resolve the Hijri date for ISO day s, applying user month-start overrides {'1448-06':'2026-11-22'} */
  function hijri(s, ov) {
    ov = ov || {};
    const cands = {};
    for (let k = -3; k <= 3; k++) {
      const t = addDays(s, k), h = uq(t), key = mkey(h.y, h.m);
      if (!cands[key]) cands[key] = { y: h.y, m: h.m, start: ov[key] || addDays(t, 1 - h.d), uqStart: addDays(t, 1 - h.d) };
    }
    let best = null;
    for (const key in cands) { const c = cands[key]; if (c.start <= s && (!best || c.start > best.start)) best = c; }
    const day = diffDays(s, best.start) + 1;
    // next month start (override or UQ) to know the length when known
    const nk = best.m === 12 ? mkey(best.y + 1, 1) : mkey(best.y, best.m + 1);
    const nUq = (() => { for (let k = 0; k < 35; k++) { const t = addDays(best.uqStart, 28 + k), h = uq(t); if (mkey(h.y, h.m) === nk) return addDays(t, 1 - h.d); } return null; })();
    const nextStart = ov[nk] || nUq;
    return { y: best.y, m: best.m, d: day, key: mkey(best.y, best.m), start: best.start, uqStart: best.uqStart, adjusted: !!ov[mkey(best.y, best.m)], len: nextStart ? diffDays(nextStart, best.start) : null, nextKey: nk };
  }

  const MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
  const JUZ_ORD = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر', 'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر', 'العشرون', 'الحادي والعشرون', 'الثاني والعشرون', 'الثالث والعشرون', 'الرابع والعشرون', 'الخامس والعشرون', 'السادس والعشرون', 'السابع والعشرون', 'الثامن والعشرون', 'التاسع والعشرون', 'الثلاثون'];

  /* Wird of the day: juz = Hijri day (1..30). */
  function wird(h) {
    const juz = Math.min(h.d, 30);
    return { juz, alert29: h.d === 29 && h.len !== 30 };
  }

  const WC = { buildIndex, juzWordsBefore, pageJuz, juzProgress, juzQuarterTicks, uq, hijri, wird, iso, fromIso, addDays, diffDays, mkey, MONTHS, JUZ_ORD };
  if (typeof module !== 'undefined' && module.exports) module.exports = WC; else root.WC = WC;
})(typeof self !== 'undefined' ? self : this);
