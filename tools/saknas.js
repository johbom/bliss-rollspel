// Visar vilka ord i äventyrens text som saknar blissymbol:  node tools/saknas.js [id]
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), md = path.join(root, 'vendor', 'blissmotor');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(md, 'bliss-data.js'), 'utf8') + ';this.D=BLISS_DATA', ctx);
vm.runInContext(fs.readFileSync(path.join(md, 'glosses-sv.js'), 'utf8') + ';this.G=BLISS_GLOSSES.sv', ctx);
const lex = require('../src/lexikon.js').makeLexicon(ctx.D, ctx.G);
const only = process.argv[2];
for (const f of fs.readdirSync(path.join(root, 'stories')).filter((x) => x.endsWith('.json') && x !== 'index.json' && (!only || x === only + '.json'))) {
  const st = JSON.parse(fs.readFileSync(path.join(root, 'stories', f), 'utf8')), miss = new Map();
  const names = new Set(Object.values(st.chars).map((c) => c.name)); const NM = {}; for (const c of Object.values(st.chars)) NM[c.name] = c.sym;
  const add = (where, tal) => { if (tal) { const r = lex.line(tal, NM); for (const w of r.missing.concat(r.skipped.filter((x) => !names.has(x)))) { if (!miss.has(w)) miss.set(w, []); miss.get(w).push(where); } } };
  (st.bakgrund || []).forEach((t, i) => add('bakgrund' + (i + 1), t));
  Object.values(st.chars).forEach((c) => add('roll', c.roll));
  for (const [id, n] of Object.entries(st.nodes)) { if (!n.say) add(id, n.tal); (n.slump || []).forEach((g) => g.forEach((x) => add(id + '/slump', x))); (n.choices || []).forEach((c, i) => { if (!c.say) add(id + '/val' + (i + 1), c.tal); }); }
  console.log(`${f}: ${miss.size} ord saknas`);
  for (const [w, where] of miss) console.log(`  ${w.padEnd(16)} ${where.slice(0, 3).join(', ')}`);
}
