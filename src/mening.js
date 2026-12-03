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
  /** items: [{ sym, word }]. opts: unit (px per åttondels ruta ·100), labels (ord under), gap. */
  function meningSVG(items, { unit = 6, labels = true, gap = 8 } = {}) {
    let cursor = 0, minY = 300, maxY = 1700, maxX = 0, pen = 35;
    const parts = [], labs = [];
    for (const it of items) {
      const b = one(it.sym);
      const dx = cursor * 100 + (parts.length ? gap * 100 : 0) - b.vx;
      parts.push(`<g transform="translate(${dx.toFixed(1)} 0)">${b.body}</g>`);
      labs.push({ x: dx + b.vx + b.vw / 2, t: it.word });
      minY = Math.min(minY, b.vy); maxY = Math.max(maxY, b.vy + b.vh);
      cursor = (dx + b.vx + b.vw) / 100; maxX = dx + b.vx + b.vw; pen = b.pen;
    }
    if (!parts.length) return '';
    const FS = 300, pad = 60, textY = Math.max(maxY, 1600) + 400;
    const texts = labels ? labs.map((l) => `<text x="${l.x.toFixed(1)}" y="${textY}" text-anchor="middle" font-size="${FS}" ` +
      `font-family="Atkinson Hyperlegible Next,Atkinson Hyperlegible,Helvetica,Arial,sans-serif" stroke="none" class="bfill">${esc(l.t)}</text>`).join('') : '';
    const vy = minY - pad, vh = (labels ? textY + FS * 0.3 : maxY) - vy + pad, vx = -pad, vw = maxX + 2 * pad, k = unit / 100;
    return `<svg class="mening" xmlns="http://www.w3.org/2000/svg" width="${(vw * k).toFixed(1)}" height="${(vh * k).toFixed(1)}" ` +
      `viewBox="${vx} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}" stroke="currentColor" stroke-width="${pen}" ` +
      `stroke-linecap="round" stroke-linejoin="round" fill="none" role="img"><style>.bfill{fill:currentColor}</style>${parts.join('')}${texts}</svg>`;
  }
  root.meningSVG = meningSVG;
})(window);
