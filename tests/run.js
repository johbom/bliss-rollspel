// Körs med: node tests/run.js  (inga beroenden). Slår larm om motorn ändrats och om något äventyr är trasigt.
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const root = path.join(__dirname, '..');
let fails = 0, passes = 0;
const check = (name, ok, detail) => { if (ok) passes++; else { fails++; console.log('FEL  ' + name + (detail ? '\n     ' + [].concat(detail).slice(0, 12).join('\n     ') : '')); } };

// 1. Motorn är orörd: filerna i vendor/blissmotor stämmer med SHA256SUMS
const mdir = path.join(root, 'vendor', 'blissmotor');
const sums = Object.fromEntries(fs.readFileSync(path.join(mdir, 'SHA256SUMS'), 'utf8').trim().split('\n').map((l) => l.split(/\s+/).reverse()));
const onDisk = fs.readdirSync(mdir).filter((f) => f.endsWith('.js'));
check('Motorn: inga filer har tillkommit eller försvunnit', JSON.stringify(onDisk.sort()) === JSON.stringify(Object.keys(sums).sort()), onDisk);
const changed = Object.keys(sums).filter((f) => !fs.existsSync(path.join(mdir, f)) || crypto.createHash('sha256').update(fs.readFileSync(path.join(mdir, f))).digest('hex') !== sums[f]);
check('Motorn: inga filer i vendor/blissmotor är ändrade (se vendor/blissmotor/README.md)', !changed.length, changed);

// 2. Lexikon och data
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(mdir, 'bliss-data.js'), 'utf8') + ';this.D=BLISS_DATA', ctx);
vm.runInContext(fs.readFileSync(path.join(mdir, 'glosses-sv.js'), 'utf8') + ';this.G=BLISS_GLOSSES.sv', ctx);
const { makeLexicon } = require('../src/lexikon.js');
const lex = makeLexicon(ctx.D, ctx.G);
const Story = require('../src/story.js');

// 3. Äventyren
const allStories = fs.readdirSync(path.join(root, 'stories')).filter((f) => f.endsWith('.json') && f !== 'index.json')
  .map((f) => JSON.parse(fs.readFileSync(path.join(root, 'stories', f), 'utf8')));
const allKeeps = {}; for (const st of allStories) for (const n of Object.values(st.nodes)) for (const o of [n, ...(n.choices || [])]) for (const k of [].concat(o.keep || [])) allKeeps[k] = true;
const sdir = path.join(root, 'stories');
const index = JSON.parse(fs.readFileSync(path.join(sdir, 'index.json'), 'utf8'));
check('index.json: unika id och filer finns', new Set(index.map((x) => x.id)).size === index.length && index.every((x) => fs.existsSync(path.join(sdir, x.id + '.json'))));
const targets = (go) => (typeof go === 'string' ? [go] : (go || []).map((o) => o.to));
let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
for (const { id } of index) {
  const st = JSON.parse(fs.readFileSync(path.join(sdir, id + '.json'), 'utf8'));
  const nodes = st.nodes, ids = Object.keys(nodes), T = (s) => `${id}: ${s}`;
  check(T('id stämmer med filnamnet och har titel, nivå och titelsymboler'), st.id === id && st.title && st.level >= 1 && Array.isArray(st.titel) && st.start in nodes);
  const NAMES = new Set(Object.values(st.chars || {}).map((c) => c.name)); NAMES.add('Du'); const NMAP = {}; for (const c of Object.values(st.chars || {})) NMAP[c.name] = c.sym;
  const bad = [], words = [], badChars = [], badGo = [], noExit = [], badCond = [];
  const tok = (t, where) => { if (!lex.has(t)) bad.push(`${where}: "${t}"`); };
  // en replik: antingen say (ord/id) eller vanlig svenska i tal som ritas ord för ord (src/lexikon.js, line())
  const text = (o, where) => {
    if (o.say) { o.say.forEach((t) => tok(t, where)); return; }
    if (!o.tal) { bad.push(where + ': ingen text'); return; }
    const r = lex.line(o.tal, NMAP);
    r.missing.forEach((w) => bad.push(`${where}: "${w}" saknar symbol (skriv om ordet eller ord{grundform})`));
    r.skipped.filter((w) => !NAMES.has(w)).forEach((w) => bad.push(`${where}: "${w}" saknar symbol (ett namn måste vara en av personerna)`));
    if (!r.items.length) bad.push(where + ': ingen symbol alls');
    if (/(^|[^A-Za-zåäöÅÄÖ{])var([^A-Za-zåäöÅÄÖ{]|$)/i.test(o.tal)) bad.push(`${where}: skriv var{vara} (varit) eller var{var} (på vilken plats)`);
    if (/ {2,}|\s[?!.,]/.test(o.tal)) bad.push(`${where}: konstig mellanrum i texten`);
  };
  for (const t of st.titel || []) tok(t, 'titel');
  for (const [i, t] of (st.bakgrund || []).entries()) text({ tal: t }, 'bakgrund ' + (i + 1));
  for (const [k, ch] of Object.entries(st.chars || {})) if (ch.roll) text({ tal: ch.roll }, 'roll ' + k);
  check(T('har bakgrund och roll för alla personer'), Array.isArray(st.bakgrund) && st.bakgrund.length >= 2 && Object.values(st.chars).every((c) => c.roll));
  for (const [k, ch] of Object.entries(st.chars || {})) tok(ch.sym, 'karaktär ' + k);
  for (const [nid, n] of Object.entries(nodes)) {
    if (n.tal || !n.slump) text(n, nid); for (const [i, e] of (n.efter || []).entries()) { text({ tal: e.tal }, nid + ' efter ' + (i + 1)); for (const q of e.if || []) if (/^!?humör:/.test(q) && !/^!?humör:(\w+)(>=|<=|>|<|=)-?\d+$/.test(q)) badCond.push(`${nid}: ${q}`); } if (n.sedan) text({ tal: n.sedan }, nid + ' sedan'); if (n.ber) text({ tal: n.ber }, nid + ' ber'); if (n.ber && !n.who) bad.push(nid + ': ber kräver who (berättartext före en replik)'); for (const g of n.slump || []) for (const x of g) text({ tal: x }, nid + ' slump'); if (n.place) tok(n.place, nid + ' place');
    if (n.who && !(n.who in (st.chars || {}))) badChars.push(`${nid}: ${n.who}`);
    for (const c of n.choices || []) {
      text(c, nid + ' val');
      for (const to of targets(c.go)) if (!(to in nodes)) badGo.push(`${nid} -> ${to}`);
      for (const k of Object.keys(c.mood || {})) if (k[0] !== '_' && !(k in st.chars)) badChars.push(`${nid} mood ${k}`);
      for (const q of c.if || []) if (/^!?humör:/.test(q) && !/^!?humör:(\w+)(>=|<=|>|<|=)-?\d+$/.test(q)) badCond.push(`${nid}: ${q}`);
    }
    if (n.next) for (const to of targets(n.next)) if (!(to in nodes)) badGo.push(`${nid} -> ${to}`);
    if (!n.end && !(n.choices && n.choices.length) && !n.next) noExit.push(nid);
    if (n.end && (n.next || (n.choices && n.choices.length))) noExit.push(nid + ' (slut med utgång)');
    if ((n.choices || []).length === 1 && false) noExit.push(nid);
    if (!n.tal && !n.slump) words.push(nid);
    for (const [i, c] of (n.choices || []).entries()) { if (!c.tal) words.push(nid + ' val ' + (i + 1)); if (c.tal && lex.line(c.tal, NMAP).items.length > 9) bad.push(`${nid} val ${i + 1}: för långt val (högst 9 symboler)`); }
  }
  check(T('alla ord har en blissymbol'), !bad.length, bad);
  check(T('karaktärer finns'), !badChars.length, badChars);
  check(T('alla mål finns'), !badGo.length, badGo);
  check(T('varje nod har val, fortsätt eller slut'), !noExit.length, noExit);
  check(T('villkor skrivna rätt'), !badCond.length, badCond);
  check(T('varje replik har tal-text'), !words.length, words);
  const reach = Story.reachable(st);
  check(T('alla noder går att nå'), reach.size === ids.length, ids.filter((x) => !reach.has(x)));
  const ends = ids.filter((x) => nodes[x].end);
  const dice = ids.filter((x) => nodes[x].tarning).filter((x) => { const o = (nodes[x].next || []).filter((e) => e.nat === undefined); for (let v = 1; v <= nodes[x].tarning; v++) if (!o.some((e) => v >= (e.min ?? 1) && v <= (e.max ?? 99))) return true; return false; });
  check(T('tärningskast: alla utfall 1..n har ett mål'), !dice.length, dice);
  check(T('både misslyckande (end: miss) och ett slut som lyckas'), ends.some((x) => nodes[x].end === 'miss') && ends.some((x) => nodes[x].end !== 'miss'));
  check(T('minst två olika slut'), new Set(ends.map((x) => nodes[x].end + x)).size >= 2 && ends.length >= 2);
  // slumpspelning: alltid ett slut, aldrig ett fel
  const seen = new Set(); let err = null, stuck = 0;
  for (let g = 0; g < 8000 && !err; g++) {
    try {
      const s = Story.start(st, g < 4000 ? allKeeps : {}); let v = Story.view(st, s), guard = 0;
      while (!v.end && guard++ < 300) {
        if (!v.choices.length && !v.next) { err = `fastnade i ${v.id}`; break; }
        v = Story.choose(st, s, v.choices.length ? v.choices[Math.floor(rnd() * v.choices.length)].i : 0, rnd);
      }
      if (guard >= 300) stuck++; else seen.add(v.id);
    } catch (e) { err = e.message; }
  }
  check(T('slumpspelning: alltid ett slut'), !err && !stuck, err || `${stuck} spel utan slut`);
  check(T('slumpspelning: alla slut går att nå'), ends.every((e) => seen.has(e)), ends.filter((e) => !seen.has(e)));
}
console.log(`${passes} godkända, ${fails} fel`);
process.exit(fails ? 1 : 0);
