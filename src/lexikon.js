/**
 * Lexikon: ett svenskt ord -> dess blissymbol (BCI-AV). Rör ingen sida och körs även i Node (tests/run.js).
 * Samma urval som Memory i Blissverktyget: ordet som första glosa först, sedan en sak (gul), sedan den enklaste ritningen.
 */
(function (root) {
  const clean = (w) => String(w).replace(/\s*\([^)]*\)/g, '').replace(/_/g, ' ').trim();
  function makeLexicon(data, sv) {
    const byId = new Map(data.map((s) => [s.id, s]));
    const PUNCT_IDS = new Set([8485, 8483, 8486]);
    const index = new Map();            // ord -> [{ sym, rank }]
    for (const s of data) {
      if (!Array.isArray(s.e) || !s.e.length || /^indicator_/.test(s.n || '')) continue;
      const g = sv[s.id];
      if (!g) continue;
      g.split(',').map((w) => clean(w).toLowerCase()).filter(Boolean).forEach((w, k) => {
        const rank = (k === 0 ? 4 : 0) + (s.c === 'YELLOW' ? 2 : 0) - s.e.length / 100;
        if (!index.has(w)) index.set(w, []);
        index.get(w).push({ sym: s, rank });
      });
    }
    for (const list of index.values()) list.sort((a, b) => b.rank - a.rank);
    /** Ett ord (eller ett symbol-id) -> { sym, word } eller null. */
    const PUNCT = { '?': 8485, '!': 8483, '.': 8486 };
    function find(token) {
      if (typeof token === 'string' && PUNCT[token]) token = PUNCT[token];
      if (typeof token === 'number') { const s = byId.get(token); return s ? { sym: s, word: /^\d+$/.test(String(token)) && PUNCT_IDS.has(s.id) ? '' : clean(sv[s.id] || s.n).split(',')[0].trim() } : null; }
      const w = String(token).trim().toLowerCase();
      const hit = index.get(w);
      return hit ? { sym: hit[0].sym, word: w } : null;
    }
    return { find, has: (t) => !!find(t) };
  }
  root.makeLexicon = makeLexicon;
  if (typeof module !== 'undefined') module.exports = { makeLexicon };
})(typeof window !== 'undefined' ? window : globalThis);
