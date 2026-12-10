/**
 * Berättelsemotorn: ett äventyr är en JSON-fil med noder (se stories/README.md). Den här filen rör ingen sida och
 * ingen blissymbol – bara tillstånd, val och slump – så den körs i webbläsaren och i Node (tests/run.js).
 *
 * Tillstånd:  { story, node, flags: {namn: true}, items: [ord], mood: {karaktär: tal}, keep: {namn: true}, steps }
 * Villkor (i "if"): "flagga" · "!flagga" · "har:nyckel" · "!har:nyckel" · "humör:katt>=2" (även <=, >, <, =)
 * Verkan (i val och noder): "set": ["flagga","!flagga"] · "give": "nyckel" · "take": "nyckel" · "mood": {"katt": 1}
 *   "keep": ["nyckel"] sparas mellan äventyren; i ett senare äventyr är den flaggan "arv:nyckel".
 * Utfall: "go": "nod"  eller  "go": [{"to":"nod","w":3,"if":[…]}, …]  (viktad slump – för de oberäkneliga)
 */
(function (root) {
  const MOOD_MIN = -3, MOOD_MAX = 3;

  function cond(state, c) {
    c = String(c).trim();
    let neg = false;
    if (c[0] === '!') { neg = true; c = c.slice(1); }
    let ok;
    let m;
    if ((m = c.match(/^har:(.+)$/))) ok = state.items.includes(m[1]);
    else if ((m = c.match(/^humör:([^<>=]+)(>=|<=|>|<|=)(-?\d+)$/))) {
      const v = state.mood[m[1]] || 0, n = +m[3];
      ok = { '>=': v >= n, '<=': v <= n, '>': v > n, '<': v < n, '=': v === n }[m[2]];
    } else ok = !!state.flags[c];
    return neg ? !ok : ok;
  }
  const allOk = (state, list) => (list || []).every((c) => cond(state, c));

  function apply(state, o) {
    for (const f of [].concat(o.set || [])) {
      if (f[0] === '!') delete state.flags[f.slice(1)]; else state.flags[f] = true;
    }
    for (const it of [].concat(o.give || [])) if (!state.items.includes(it)) state.items.push(it);
    for (const it of [].concat(o.take || [])) state.items = state.items.filter((x) => x !== it);
    for (const k of [].concat(o.keep || [])) state.keep[k] = true;
    for (const [k, d] of Object.entries(o.mood || {})) state.mood[k] = Math.max(MOOD_MIN, Math.min(MOOD_MAX, (state.mood[k] || 0) + d));
  }

  /** Viktad slump bland de utfall vars villkor gäller. rnd() ger 0 ≤ x < 1. */
  function resolve(state, go, rnd = Math.random) {
    if (typeof go === 'string') return go;
    const opts = (go || []).filter((o) => allOk(state, o.if));
    if (!opts.length) return null;
    const total = opts.reduce((s, o) => s + (o.w ?? 1), 0);
    let r = rnd() * total;
    for (const o of opts) { r -= o.w ?? 1; if (r < 0) return o.to; }
    return opts[opts.length - 1].to;
  }

  /** inherited: det som tidigare äventyr sparat med "keep" ({namn: true}). */
  function start(story, inherited = {}) {
    const flags = {};
    for (const k of Object.keys(inherited)) flags['arv:' + k] = true;
    const state = { story: story.id, node: story.start, flags, items: [], mood: {}, keep: {}, steps: 0 };
    enter(story, state, story.start);
    return state;
  }
  function enter(story, state, id) {
    const n = story.nodes[id];
    if (!n) throw new Error(`Noden "${id}" finns inte i ${story.id}`);
    state.node = id;
    // slump: [[alternativ],[alternativ]] – ett alternativ ur varje grupp väljs när noden nås och läggs efter texten
    state.slump = n.slump ? n.slump.map((g) => g[Math.floor(Math.random() * g.length)]) : null;
    apply(state, n);
  }
  /** Det som visas just nu: noden med bara de val som går att välja. */
  function view(story, state) {
    const n = story.nodes[state.node];
    return {
      id: state.node, who: n.who || null, ber: n.ber || null, sedan: n.sedan || null, say: n.say || null, place: n.place || null,
      // efter: [{if, tal}] – meningar som läggs till när villkoret gäller, så att tidigare val syns senare
      tal: [n.tal || ''].concat(n.slump && state.slump ? state.slump : [], (n.efter || []).filter((e) => allOk(state, e.if)).map((e) => e.tal)).join(' ').trim(),
      end: n.end || null,
      choices: (n.choices || []).map((c, i) => ({ i, say: c.say || null, tal: c.tal || '' })).filter((c) => allOk(state, n.choices[c.i].if)),
      next: n.next ? { say: n.nextSay || null } : null,
      tarning: n.tarning ? { sides: n.tarning } : null,   // noden slutar med ett tärningskast (se choose)
      kast: state.kast || null,                            // {roll, bonus, total, sides}: kastet som ledde hit
    };
  }
  /** Ett val (index i nodens val) eller – utan val – "Fortsätt". Returnerar den nya noden. */
  function choose(story, state, i, rnd = Math.random) {
    const n = story.nodes[state.node];
    let go;
    state.kast = null;
    if (n.tarning && !(n.choices && n.choices.length)) {
      // tärning: slå 1..n, lägg till plus (villkorade bonusar) och ta det utfall vars min..max rymmer summan
      const roll = 1 + Math.floor(rnd() * n.tarning);
      const bonus = (n.plus || []).reduce((s2, p) => s2 + (allOk(state, p.if) ? (p.v || 1) : 0), 0);
      const total = roll + bonus;
      const opts = (n.next || []).filter((o) => allOk(state, o.if));
      // "nat" = slaget på själva tärningen (ofta 1 eller högsta): går före summan
      const hit = opts.find((o) => o.nat === roll) || opts.find((o) => o.nat === undefined && total >= (o.min ?? 1) && total <= (o.max ?? 99)) || (() => { const r = (n.next || []).filter((o) => o.nat === undefined); return total < (r[0].min ?? 1) ? r[0] : r[r.length - 1]; })();
      state.steps++;
      enter(story, state, hit.to);
      state.kast = { roll, bonus, total, sides: n.tarning, ok: hit.ok === undefined ? null : +hit.ok };   // ok: 2 perfekt, 1 lyckat, 0 misslyckat, -1 totalt misslyckat
      return view(story, state);
    }
    if (n.choices && n.choices.length) {
      const c = n.choices[i];
      if (!c || !allOk(state, c.if)) throw new Error('Ogiltigt val');
      apply(state, c);
      go = c.go;
    } else go = n.next;
    const to = resolve(state, go, rnd);
    if (!to) throw new Error(`Inget utfall från "${state.node}"`);
    state.steps++;
    enter(story, state, to);
    return view(story, state);
  }

  /** Alla noder som kan nås från start (för tests och för att hitta slut). */
  function reachable(story) {
    const seen = new Set([story.start]), todo = [story.start];
    const targets = (go) => (typeof go === 'string' ? [go] : (go || []).map((o) => o.to));
    while (todo.length) {
      const n = story.nodes[todo.pop()];
      if (!n) continue;
      const outs = n.choices && n.choices.length ? n.choices.flatMap((c) => targets(c.go)) : targets(n.next);
      for (const t of outs) if (!seen.has(t)) { seen.add(t); todo.push(t); }
    }
    return seen;
  }

  const api = { start, view, choose, resolve, cond, reachable, MOOD_MIN, MOOD_MAX };
  root.RollspelStory = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
