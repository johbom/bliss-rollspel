/**
 * En mening av blissymboler i en enda SVG: symbolerna delar höjdled (så att himmels- och jordlinjen går rakt igenom)
 * och orden kan stå under. Motorn används bara genom blissSVG() – ingenting i vendor/blissmotor ändras.
 */
(function (root) {
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const cache = new Map();
  function one(sym) {
    if (cache.has(sym.id)) return cache.get(sym.id);
    const svg = blissSVG(sym, { unit: 4, color: 'currentColor' });
    const m = svg.match(/viewBox="([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+)"/);
    const r = { vx: +m[1], vy: +m[2], vw: +m[3], vh: +m[4], body: (svg.match(/<\/style>([\s\S]*)<\/svg>/) || [, ''])[1], pen: +(svg.match(/stroke-width="([\d.]+)"/) || [, 35])[1] };
    cache.set(sym.id, r);
    return r;
  }
  /**
   * items: [{ sym, word }]. Varje symbol blir en egen liten SVG med gemensam höjdled (så att linjerna går rakt
   * igenom) och sidan radbryter dem som ord i en text. opts: unit (px per ruta ·100), labels (ord under).
   */
  function meningSVG(items, { unit = 6, labels = true, font = 0 } = {}) {
    if (!items.length) return '';
    const bs = items.map((it) => one(it.sym));
    let minY = 300, maxY = 1700;
    for (const b of bs) { minY = Math.min(minY, b.vy); maxY = Math.max(maxY, b.vy + b.vh); }
    const k = unit / 100, FS = font ? font / k : 300, pad = 40, textY = Math.max(maxY, 1600) + FS * 1.35;
    const vy = minY - pad, vh = (labels ? textY + FS * 0.3 : maxY) - vy + pad;
    const cells = items.map((it, i) => {
      const b = bs[i], lw = labels ? it.word.length * FS * 0.56 : 0, w = Math.max(b.vw, lw) + 2 * pad;
      const vx = b.vx - (w - b.vw) / 2;
      const text = labels ? `<text x="${(b.vx + b.vw / 2).toFixed(1)}" y="${textY}" text-anchor="middle" font-size="${FS}" ` +
        `font-family="Atkinson Hyperlegible Next,Atkinson Hyperlegible,Helvetica,Arial,sans-serif" stroke="none" class="bfill">${esc(it.word)}</text>` : '';
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${(w * k).toFixed(1)}" height="${(vh * k).toFixed(1)}" viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${w.toFixed(1)} ${vh.toFixed(1)}" ` +
        `stroke="currentColor" stroke-width="${b.pen}" stroke-linecap="round" stroke-linejoin="round" fill="none" role="img"><style>.bfill{fill:currentColor}</style>${b.body}${text}</svg>`;
    });
    return `<span class="mening">${cells.join('')}</span>`;
  }
  root.meningSVG = meningSVG;
})(window);
