/**
 * Bliss-rollspel: sidan. Äventyren ligger som JSON i stories/ (format: stories/README.md); berättelsemotorn
 * (src/story.js) vet ingenting om sidan; symbolerna ritas av Blissverktygets motor (vendor/blissmotor, orörd).
 */
(() => {
'use strict';
const $ = (id) => document.getElementById(id);
const app = $('app');
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const lex = makeLexicon(BLISS_DATA, BLISS_GLOSSES.sv);
const gearIcon = (() => {
  const pts = [];
  for (let i = 0; i < 8; i++) for (const [d, r] of [[-17, 8], [-9, 10.6], [9, 10.6], [17, 8]]) { const a = (i * 45 + d) * Math.PI / 180; pts.push((r * Math.sin(a)).toFixed(2) + ',' + (-r * Math.cos(a)).toFixed(2)); }
  return `<svg viewBox="-12 -12 24 24" width="28" height="28" aria-hidden="true"><polygon points="${pts.join(' ')}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle r="3.4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`;
})();
$('open-settings').innerHTML = gearIcon;

// ---------------------------------------------------------------- sparat (i den här webbläsaren)
const KEY = 'bliss-rollspel';
const DEF = { done: {}, keep: {}, set: { text: true, speak: false, size: 2, tsize: 2, open: false, scan: false, scanMs: 2500 } };
let P = (() => {
  try { const o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; return { ...DEF, ...o, set: { ...DEF.set, ...(o.set || {}) } }; } catch (_) { return { ...DEF }; }
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (_) {} };

// ---------------------------------------------------------------- symboler
const SIZE = { 1: 4.5, 2: 6, 3: 8 };
const TPX = { 1: 14, 2: 18, 3: 24 };   // textstorlek i px, oberoende av symbolstorleken
let FIT = 1;                           // krymper symbolerna så att spelskärmen ryms utan skrollning
function applyText() { document.documentElement.style.setProperty('--tpx', TPX[P.set.tsize] + 'px'); }
/** En replik: en lista med ord/symbol-id (say), vanlig svenska (tal, ritas ord för ord) eller ett objekt med någon av dem. */
function items(src) {
  if (Array.isArray(src)) return src.map((t) => lex.find(t)).filter(Boolean);
  if (typeof src === 'string') return lex.line(swap(src), nameMap()).items;
  return src.say ? items(src.say) : lex.line(swap(src.tal), nameMap()).items;
}
/** Personernas namn → deras symbol, så att "Misse" ritas som katten med namnet under. */
const alias = () => (story && story.byt && state && state.flags && state.flags[story.byt.flag] ? story.byt : null);
const CHAR = (k) => { const a = alias(); return (a && a.chars && a.chars[k]) || (story && story.chars[k]); };
const swap = (t) => { const a = alias(); if (!a) return t; let o = t; for (const [f, to] of Object.entries(a.ersatt)) o = o.replace(new RegExp('\\b' + f + '\\b', 'g'), to); return o; };
const nameMap = () => { const m = {}; if (story) for (const k of Object.keys(story.chars || {})) { const c = CHAR(k); m[c.name] = c.sym; } return m; };
const clean = (t) => String(t || '').replace(/\{[^}]*\}/g, '');
function sentence(src, { scale = 1, labels = P.set.text } = {}) {
  return meningSVG(items(src), { unit: SIZE[P.set.size] * scale * FIT, labels, font: TPX[P.set.tsize] * (FIT > 0.45 ? 1 : 0.8) });
}
const sym1 = (t, scale = 1) => sentence([t], { scale, labels: false });
/** En instruktion i bliss: symbolerna, och det skrivna under (eller för skärmläsare när ordet under symbolen är avstängt). */
function instr(tokens, sv, { scale = 1, bare = false } = {}) {
  const t = typeof tokens === 'string' ? tokens.split(' ') : tokens;
  return `<span class="instr">${sentence(t, { scale, labels: bare ? false : P.set.text })}<span class="sr-only">${esc(sv)}</span></span>`;
}
/** Fyller alla element med data-b="ord ord" (symboler) och data-sv="text". Knappar får texten som etikett. */
function fillBliss(root = document) {
  for (const el of root.querySelectorAll('[data-b]')) {
    el.innerHTML = instr(el.dataset.b, el.dataset.sv, { scale: el.matches('h2') ? 0.6 : el.id === 'back' ? 0.55 : 0.42, bare: !!el.dataset.bare });
    if (el.tagName === 'BUTTON') el.setAttribute('aria-label', el.dataset.sv);
  }
}
const plain = (src) => swap(Array.isArray(src) ? src.join(' ').replace(/ ([?!.])/g, '$1') : clean(typeof src === 'string' ? src : src.tal || (src.say || []).join(' ')));

// ---------------------------------------------------------------- tärning
const KAST = { 2: ['✓✓ Helt perfekt', 'Det blev helt perfekt'], 1: ['✓ Lyckades', 'Det lyckades'], 0: ['✕ Misslyckades', 'Det misslyckades'], '-1': ['✕✕ Totalt misslyckat', 'Det blev helt fel'] };
const PIPS = { 1: [[5, 5]], 2: [[2.5, 2.5], [7.5, 7.5]], 3: [[2.5, 2.5], [5, 5], [7.5, 7.5]], 4: [[2.5, 2.5], [7.5, 2.5], [2.5, 7.5], [7.5, 7.5]],
  5: [[2.5, 2.5], [7.5, 2.5], [5, 5], [2.5, 7.5], [7.5, 7.5]], 6: [[2.5, 2.5], [7.5, 2.5], [2.5, 5], [7.5, 5], [2.5, 7.5], [7.5, 7.5]] };
const dieSVG = (n, px = 44) => `<svg class="die" viewBox="0 0 10 10" width="${px}" height="${px}" aria-hidden="true"><rect x=".5" y=".5" width="9" height="9" rx="2" fill="var(--panel)" stroke="currentColor" stroke-width=".6"/>${(PIPS[n] || []).map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".75" fill="currentColor"/>`).join('')}</svg>`;

// ---------------------------------------------------------------- tal
const CAN_SPEAK = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
// Uttal: talsyntesen läser en del namn fel (Sam blir "sem"), så de skrivs om för uppläsning
const PRON = [[/\bSam\b/g, 'Samm']];
const pron = (t) => PRON.reduce((s, [re, to]) => s.replace(re, to), t);
let holdHover = false, speakId = 0;   // medan huvudmeningen läses upp ska pekning på val inte avbryta den
let litEl = null;
const lit = (el) => { if (litEl) litEl.classList.remove('lit'); litEl = el || null; if (litEl) { litEl.classList.add('lit'); if (litEl.closest('.saga')) litEl.scrollIntoView({ block: 'center', behavior: 'smooth' }); } };
/** Flera stycken efter varandra (en lång text i ett enda yttrande avbryts av en del webbläsare). */
function speakSeq(list) { let k = 0; const step = () => { if (k < list.length) { const it = list[k++]; speak(it.text, false, it.marks, step); } }; step(); }
const TOK = /([A-Za-zÅÄÖåäöÉéÜü0-9-]+)(?:\{([^}]*)\})?|([?!.])/g;
/**
 * Text att läsa upp, och var i den varje ritat ord står, så att symbolen kan markeras medan ordet läses.
 * parts: [{ raw: texten som i äventyret (med {grundform}), root: .mening där symbolerna står }]
 */
function spoken(parts) {
  let out = ''; const marks = [], names = nameMap();
  for (const { raw, root, pre } of parts) {
    const t = swap(String(raw || '')), svgs = root ? [...root.children].filter((x) => x.tagName.toLowerCase() === 'svg') : [];
    let last = 0, k = 0, m;
    if (out) out += ' ';
    if (pre) out += pre;
    TOK.lastIndex = 0;
    while ((m = TOK.exec(t))) {
      out += t.slice(last, m.index); last = TOK.lastIndex;
      const say = m[3] || pron(m[1]);
      if (lex.line(m[0], names).items.length) { if (!m[3] && svgs[k]) marks.push({ from: out.length, to: out.length + say.length, el: svgs[k] }); k++; }
      out += say;
    }
    out += t.slice(last);
  }
  return { text: out.replace(/\{[^}]*\}/g, ''), marks };
}
function speak(text, main = false, marks = null, done = null) {
  if (!CAN_SPEAK || !text) return;
  speechSynthesis.cancel(); lit(null);
  const id = ++speakId; holdHover = main;
  const u = new SpeechSynthesisUtterance(pron(text));
  // Markera symbolen för ordet som läses (alla röster talar inte om var de är; då blir det ingen markering)
  if (marks && marks.length) u.onboundary = (e) => { if (id !== speakId || (e.name && e.name !== 'word')) return; lit((marks.find((x) => e.charIndex >= x.from && e.charIndex < x.to) || {}).el); };
  u.addEventListener('end', () => { if (id === speakId) { lit(null); if (done) done(); } });
  u.lang = 'sv-SE'; u.rate = 0.95;
  const v = speechSynthesis.getVoices().find((x) => /^sv/i.test(x.lang));
  if (v) u.voice = v;
  u.onstart = () => document.body.classList.add('talking');
  const quiet = () => { if (id === speakId) document.body.classList.remove('talking'); };
  u.addEventListener('end', quiet); u.addEventListener('error', quiet);
  if (main) { const done = () => { if (id === speakId) holdHover = false; }; u.onend = done; u.onerror = done; setTimeout(done, 25000); }
  speechSynthesis.speak(u);
}
/** Sidans text: berättartexten och repliken, med markering. */
function speakView(main = false) {
  if (!view) return;
  const parts = []; if (picked) parts.push({ raw: picked.tal, root: app.querySelector('.echo .mening'), pre: 'Du valde: ' });
  if (view.ber) parts.push({ raw: view.ber, root: app.querySelector('.ber .mening') });
  parts.push({ raw: view.tal, root: app.querySelector('.line .mening') });
  if (view.sedan) parts.push({ raw: view.sedan, root: app.querySelector('.sedan .mening') });
  const sp = spoken(parts); speak(sp.text, main, sp.marks);
}
function speakChoice(c) { const sp = spoken([{ raw: c.tal, root: app.querySelector(`[data-choice="${c.i}"] .c-sym .mening`) }]); speak(sp.text, false, sp.marks); }

// ---------------------------------------------------------------- äventyren
let INDEX = [], STORIES = {}, story = null, state = null, view = null;
const COLORS = ['#e07a5f', '#3d8f8f', '#8a63c4', '#d9a21b', '#4c8bd6'];
const colorOf = (id) => COLORS[Math.abs([...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % COLORS.length];

async function load() {
  try {
    INDEX = await (await fetch('stories/index.json')).json();
    await Promise.all(INDEX.map(async (e) => { STORIES[e.id] = await (await fetch(`stories/${e.id}.json`)).json(); }));
  } catch (_) {
    app.innerHTML = '<p class="warn">Äventyren gick inte att läsa. Öppna sidan via en webbserver (inte direkt från en fil).</p>';
    return false;
  }
  return true;
}
/** Äventyren öppnas i tur och ordning; ett med "fri": true är alltid öppet och räknas inte i kedjan. */
const unlocked = (i) => {
  if (P.set.open || INDEX[i].fri) return true;
  let j = i - 1; while (j >= 0 && INDEX[j].fri) j--;
  return j < 0 || (!!P.done[INDEX[j].id] && P.done[INDEX[j].id].won !== false);
};
const endsOf = (st) => Object.entries(st.nodes).filter(([, n]) => n.end).map(([id, n]) => ({ id, kind: n.end }));

// ---------------------------------------------------------------- menyn
const HUES = ['#e07a5f', '#3d8f8f', '#8a63c4', '#d9a21b', '#4c8bd6', '#c4577f', '#c23b3b'];
const hueOf = (id) => HUES[Math.max(0, INDEX.findIndex((e) => e.id === id)) % HUES.length];
function menu() {
  story = state = view = null; FIT = 1;
  document.body.classList.remove('playing', 'is-intro'); document.body.classList.add('home');
  app.style.removeProperty('--h');
  speechSynthesis?.cancel?.();
  $('title').textContent = 'Bliss-rollspel';
  $('back').hidden = true;
  // Stora omslag: hellre skrollning än symboler som är för små för att läsas
  const wide = window.innerWidth >= 720, cols = window.innerWidth >= 1000 ? 4 : wide ? 3 : 2;
  let sc = wide ? 1.1 : 0.9;
  const paint = () => {
    app.innerHTML = `<h2 class="lead">${instr('välja äventyr', 'Välj ett äventyr', { scale: 0.62 })}${CAN_SPEAK && P.set.speak ? '<button type="button" class="ear" data-ear="menu" aria-label="Lyssna">🔊</button>' : ''}</h2><ul class="stories" style="--cols:${cols}">${INDEX.map((e, i) => {
      const st = STORIES[e.id], open = unlocked(i), done = P.done[e.id], ends = endsOf(st), got = done ? Object.keys(done.ends || {}).length : 0;
      const prog = "";
      return `<li style="--i:${i}"><button type="button" class="story${open ? '' : ' locked'}" style="--h:${hueOf(e.id)}" data-story="${e.id}" ${open ? '' : 'disabled'} aria-label="${esc(st.title)}${open ? (saved(e.id) ? ' – påbörjat' : '') : ' – låst'}">
        <span class="cover">${sentence(st.titel, { scale: sc })}</span>${open ? '' : `<span class="lock" aria-hidden="true">${sym1('lås', 0.55)}</span>`}${open && saved(e.id) ? `<span class="lock resume-b" aria-hidden="true">${sym1('fortsätta', 0.55)}</span>` : ''}
        <span class="story-meta"><b>${esc(st.title)}</b>${wide ? `<small>${esc(st.intro || '')}</small>` : ''}
          <span class="story-foot"><span class="level" aria-label="Nivå ${st.level} av 5">${'●'.repeat(st.level)}<i>${'●'.repeat(5 - st.level)}</i></span>${prog}</span></span></button></li>`;
    }).join('')}</ul>`;
  };
  paint();
  window.scrollTo(0, 0);
  const tooBig = () => [...app.querySelectorAll('.cover')].some((c) => c.scrollWidth > c.clientWidth + 1);
  for (let n = 0; n < 20 && sc > 0.3 && tooBig(); n++) { sc *= 0.92; paint(); }
}
let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!story && INDEX.length) menu(); }, 150); });

// ---------------------------------------------------------------- spelet
/** Först en presentation (bakgrund och personer), sedan spelet. */
function begin(id) {
  story = STORIES[id];
  app.style.setProperty('--h', hueOf(id));
  document.body.classList.remove('home');
  if (story.bakgrund) return intro();
  play();
}
function intro() {
  state = view = null; FIT = 1; document.body.classList.remove('playing'); document.body.classList.add('is-intro');
  $('title').textContent = story.title;
  $('back').hidden = false;
  const paras = story.bakgrund.map((t, i) => `<div class="para" data-para="${i}">${sentence(t, { scale: 0.8 })}<p class="sr-only">${esc(clean(t))}</p></div>`).join('');
  const cast = Object.entries(story.chars).map(([k, c]) => `<li class="cast" style="--c:${colorOf(k)}"><span class="avatar sm">${sym1(c.sym, 1.3)}</span>
    <span class="cast-t"><b>${esc(c.name)}</b><span class="cast-roll">${esc(c.roll || '')}</span>${c.roll ? `<span class="cast-b">${sentence(c.roll, { scale: 0.6, labels: false })}</span>` : ''}</span></li>`).join('');
  app.innerHTML = `<div class="intro"><div class="intro-main"><div class="intro-title">${sentence(story.titel, { scale: 1.1 })}</div>${paras}
    <h2 class="cast-h">${instr('människa', 'Personerna', { scale: 0.7 })}</h2><ul class="cast-list">${cast}</ul></div>
    <div class="intro-go">${CAN_SPEAK && P.set.speak ? '<button type="button" class="ear" data-ear="intro" aria-label="Lyssna">🔊</button>' : ''}${saved(story.id) ? `<button type="button" class="primary" data-act="resume" aria-label="Fortsätt där du var">${instr('fortsätta', 'Fortsätt där du var', { scale: 0.85 })}</button><button type="button" class="ghost again" data-act="start" aria-label="Börja om">${instr('börja igen', 'Börja om', { scale: 0.6 })}</button>` : `<button type="button" class="primary" data-act="start" aria-label="Börja">${instr('börja', 'Börja', { scale: 0.85 })}</button>`}</div></div>`;
  window.scrollTo(0, 0); app.focus({ preventScroll: true });
  if (P.set.speak) speakIntro(true);
}
/** Presentationen: titeln och bakgrunden (eller ett enda stycke), med markering. */
function speakIntro(main = false, only = null) {
  const parts = [...app.querySelectorAll('.para')].filter((el) => only === null || +el.dataset.para === only)
    .map((el) => ({ raw: story.bakgrund[+el.dataset.para], root: el.querySelector('.mening') }));
  const sp = spoken(parts); speak((only === null ? story.title + '. ' : '') + sp.text, main, sp.marks.map((m) => only === null ? { ...m, from: m.from + story.title.length + 2, to: m.to + story.title.length + 2 } : m));
}
/** Var man är i ett påbörjat äventyr sparas, så att man kan fortsätta nästa gång. */
const saved = (id) => { const c = P.cur; return c && c.id === id && STORIES[id] && STORIES[id].nodes[c.s.node] && !STORIES[id].nodes[c.s.node].end ? c : null; };
function remember() { if (view && !view.end) P.cur = { id: story.id, s: JSON.parse(JSON.stringify(state)), log, picked }; else if (P.cur && P.cur.id === story.id) delete P.cur; save(); }
function resume() {
  const c = saved(story.id); if (!c) return play();
  state = JSON.parse(JSON.stringify(c.s)); view = RollspelStory.view(story, state);
  log = JSON.parse(JSON.stringify(c.log || [])); picked = c.picked || null;
  $('title').textContent = story.title; $('back').hidden = false;
  render(true);
}
function play() {
  state = RollspelStory.start(story, P.keep);
  view = RollspelStory.view(story, state);
  picked = null; log = []; logPage();
  remember();
  $('title').textContent = story.title;
  $('back').hidden = false;
  render(true);
}
function paint() {
  app.style.setProperty('--fit', Math.max(FIT, 0.35));
  const v = view, ch = v.who ? CHAR(v.who) : null;
  const known = Object.keys(story.chars).filter((k) => k in state.mood || k === v.who);
  const moods = known.map((k) => {
    const m = state.mood[k] || 0, c = CHAR(k);
    return `<span class="mood" title="${esc(c.name)}">${sym1(c.sym, 0.55)}${m ? sym1(m > 0 ? 'glad' : 'ledsen', 0.55) : ''}<span class="sr-only">${esc(c.name)}: ${m > 0 ? 'glad' : m < 0 ? 'ledsen' : 'vanlig'}</span></span>`;
  }).join('');
  const inv = state.items.map((it) => `<span class="item" title="${esc(it)}">${sym1(it, 1)}</span>`).join('');
  const place = v.place ? `<span class="place">${sym1(v.place, 0.5)}${P.set.text ? `<span>${esc(v.place)}</span>` : ''}</span>` : '';
  const text = plain(v);
  let choices = '';
  if (v.end) {
    const [ks, kt, kv] = ['slut', 'slut', 'Slut'];
    const ppl = Object.keys(story.chars).filter((k) => k in state.mood).map((k) => {
      const m = state.mood[k], c = CHAR(k);
      return `<li class="mood">${sym1(c.sym, 0.7)}${m ? sym1(m > 0 ? 'glad' : 'ledsen', 0.7) : ''}<span class="sr-only">${esc(c.name)}: ${m > 0 ? 'glad' : m < 0 ? 'ledsen' : 'vanlig'}</span></li>`;
    }).join('');
    const bag = state.items.map((it) => `<li class="item">${sym1(it, 0.9)}<span class="sr-only">${esc(it)}</span></li>`).join('');
    const nu = fresh.map((id) => `<button type="button" class="fresh" data-story="${id}" style="--h:${hueOf(id)}" aria-label="Nytt äventyr: ${esc(STORIES[id].title)}">${instr('ny äventyr', 'Nytt äventyr', { scale: 0.5 })}<span class="fresh-t">${sentence(STORIES[id].titel, { scale: 0.6, labels: false })}<b>${esc(STORIES[id].title)}</b></span></button>`).join('');
    choices = `<div class="end"><span class="sparkle" aria-hidden="true"></span><h2 class="end-t">${instr(kt, kv, { scale: 1.5 })}</h2>
      ${bag || ppl ? `<ul class="end-sum" aria-label="Så här slutade det">${bag}${ppl}</ul>` : ''}${nu}
      <button type="button" class="ghost saga-btn" data-act="saga" aria-label="Läs hela berättelsen">${instr('läsa berättelse', 'Läs hela berättelsen', { scale: 0.7 })}</button>
      <div class="actions"><button type="button" class="primary" data-act="again" aria-label="Spela igen">${instr('spela igen', 'Spela igen', { scale: 0.85 })}</button><button type="button" class="ghost" data-act="menu" aria-label="Till äventyren">${instr('tillbaka äventyr', 'Till äventyren', { scale: 0.85 })}</button></div></div>`;
  } else if (v.choices.length) {
    choices = `<div class="q">${instr('jag göra vad ?', 'Vad gör du?', { scale: 0.8 })}</div><ol class="choices" aria-label="Vad gör du?">${v.choices.map((c, k) => `<li style="--k:${k}"><button type="button" class="choice" data-choice="${c.i}" aria-label="${esc(plain(c))}">
      <kbd aria-hidden="true">${k + 1}</kbd><span class="c-sym">${sentence(c, { scale: 0.9 })}</span></button>${CAN_SPEAK && P.set.speak ? `<button type="button" class="ear" data-ear="${c.i}" aria-label="Lyssna: ${esc(plain(c))}">🔊</button>` : ''}</li>`).join('')}</ol>`;
  } else if (v.tarning) {
    choices = `<div class="actions"><button type="button" class="primary go dice-btn" data-act="next" aria-label="Kasta tärningen"><span class="die-wrap">${dieSVG(1 + Math.floor(Math.random() * 6), 46)}</span>${instr('kasta tärning', 'Kasta tärningen', { scale: 0.7 })}</button></div>`;
  } else {
    choices = `<div class="actions"><button type="button" class="primary go" data-act="next" aria-label="Fortsätt">${instr('fortsätta', 'Fortsätt', { scale: 0.75 * Math.max(FIT, 0.65), bare: true })}</button></div>`;
  }
  app.innerHTML = `<div class="scene${v.who ? '' : ' narr'}" style="--c:${ch ? colorOf(v.who) : 'var(--dim)'}">
    <div class="bar">${place}${v.kast ? `<span class="kast${v.kast.ok === null ? '' : v.kast.ok > 0 ? ' ok' : ' nok'}${Math.abs(v.kast.ok || 0) > 1 || v.kast.ok === -1 ? ' stor' : ''}" aria-label="Tärningen visade ${v.kast.roll}${v.kast.bonus ? ' plus ' + v.kast.bonus : ''}${v.kast.ok === null ? '' : '. ' + KAST[v.kast.ok][1]}">${dieSVG(v.kast.roll, 34)}${v.kast.bonus ? `<b>+${v.kast.bonus}</b>` : ''}${v.kast.ok === null ? '' : `<b class="res">${KAST[v.kast.ok][0]}</b>`}</span>` : ''}<span class="grow"></span>${inv ? `<span class="items" aria-label="Du har">${inv}</span>` : ''}<span class="moods">${moods}</span></div>
    ${picked ? `<div class="echo" role="group" aria-label="Du valde: ${esc(plain(picked))}"><span class="echo-who">Du</span>${sentence(picked, { scale: 0.6 })}</div>` : ''}
    ${v.ber ? `<div class="ber" role="group" aria-label="${esc(plain({ tal: v.ber }))}">${sentence({ tal: v.ber }, { scale: 0.75 })}</div>` : ''}
    <div class="speaker">${ch ? `<div class="avatar" aria-hidden="true">${sym1(ch.sym, 2.6)}</div>` : ''}
      <div class="bubble"><div class="who">${ch ? esc(ch.name) + (ch.roll && !document.body.classList.contains('tight') ? ' · ' + esc(ch.roll) : '') : 'Berättare'}</div>
        <div class="line" role="group" aria-label="${esc(text)}">${sentence(v, { scale: 0.9 })}</div>
        ${CAN_SPEAK && P.set.speak ? `<button type="button" class="ear" data-ear="line" aria-label="Lyssna">🔊</button>` : ''}</div></div>
    ${v.sedan ? `<div class="ber sedan" role="group" aria-label="${esc(plain({ tal: v.sedan }))}">${sentence({ tal: v.sedan }, { scale: 0.75 })}</div>` : ''}
    ${choices}</div>`;
}
function render(first, quiet) {
  const v = view, ch = v.who ? CHAR(v.who) : null, text = plain(v);
  document.body.classList.add('playing'); document.body.classList.remove('tight', 'is-intro');
  FIT = 1; paint();
  const over = () => document.documentElement.scrollHeight > window.innerHeight + 1;
  while (FIT > 0.25 && over()) { FIT *= 0.92; document.body.classList.toggle('tight', FIT < 0.8); paint(); }
  app.style.setProperty('--fit', Math.max(FIT, 0.35));
  $('sr').textContent = (picked ? 'Du valde: ' + plain(picked) + '. ' : '') + (v.ber ? plain({ tal: v.ber }) + ' ' : '') + (ch ? ch.name + ': ' : '') + text + (v.sedan ? ' ' + plain({ tal: v.sedan }) : '');
  if (!quiet && P.set.speak) speakView(true);
  if (!first) (app.querySelector('.choice, .go, .end .primary') || app).focus({ preventScroll: false });
  else { window.scrollTo(0, 0); app.focus({ preventScroll: true }); }
}
let pending = null;
let picked = null;   // valet som ledde till sidan som visas: visas och läses upp tillsammans med den
let log = [];        // berättelsen som spelaren har skapat: varje sida och valet före den
let fresh = [];   // äventyr som öppnades av slutet just nu   // nästa sida efter ett tärningsslag, visas när spelaren trycker Fortsätt
function choose(i) {
  const c = view && view.choices.find((x) => x.i === i);
  picked = c ? { tal: c.tal } : null;
  settle(RollspelStory.choose(story, state, i));
}
/** Sidan som just visas läggs till i berättelsen. */
function logPage() { const v = view; log.push({ who: v.who ? CHAR(v.who).name : null, ber: v.ber, tal: v.tal, sedan: v.sedan, picked, kast: v.kast ? v.kast.roll : null }); }
function settle(nv) {
  pending = null;
  view = nv;
  logPage();
  for (const k of Object.keys(state.keep)) P.keep[k] = true;
  remember();
  fresh = [];
  if (view.end) {
    const before = INDEX.map((_, i) => unlocked(i));
    const d = P.done[story.id] || (P.done[story.id] = { ends: {} });
    d.ends[view.id] = true;
    if (view.end !== 'miss') d.won = true; else if (d.won === undefined) d.won = false;
    save();
    fresh = INDEX.filter((e, i) => !before[i] && unlocked(i)).map((e) => e.id);
  }
  render();
}
function next() { choose(0); }
/** Hela berättelsen som spelaren skapade den: alla sidor och valen, att läsa och lyssna på. */
function saga() {
  speechSynthesis?.cancel?.();
  document.body.classList.remove('playing', 'tight'); FIT = 1;
  const sm = { scale: 0.62 };
  app.innerHTML = `<div class="saga"><div class="saga-top"><button type="button" class="ghost" data-act="saga-back" aria-label="Tillbaka till slutet">${instr('tillbaka', 'Tillbaka', { scale: 0.5 })}</button>
    <h2>${sentence(story.titel, { scale: 0.7 })}</h2>${CAN_SPEAK ? '<button type="button" class="ear" data-ear="saga" aria-label="Läs upp hela berättelsen">🔊</button>' : ''}</div>
    <ol class="saga-list">${log.map((e, k) => `<li class="saga-p" data-saga="${k}">
      ${e.picked ? `<div class="echo"><span class="echo-who">Du</span>${sentence(e.picked, sm)}<span class="sr-only">Du valde: ${esc(plain(e.picked))}</span></div>` : ''}
      ${e.ber ? `<div class="ber">${sentence({ tal: e.ber }, sm)}<span class="sr-only">${esc(plain({ tal: e.ber }))}</span></div>` : ''}
      <div class="saga-line">${e.who ? `<b>${esc(e.who)}</b>` : ''}${sentence({ tal: e.tal }, sm)}<span class="sr-only">${e.who ? esc(e.who) + ': ' : ''}${esc(plain({ tal: e.tal }))}</span></div>
      ${e.sedan ? `<div class="ber">${sentence({ tal: e.sedan }, sm)}<span class="sr-only">${esc(plain({ tal: e.sedan }))}</span></div>` : ''}</li>`).join('')}</ol></div>`;
  window.scrollTo(0, 0); app.focus({ preventScroll: true });
  if (CAN_SPEAK) speakSaga();
}
function sagaParts(li, k) {
  const e = log[k], q = (sel) => li.querySelectorAll(sel), parts = [];
  if (e.picked) parts.push({ raw: e.picked.tal, root: li.querySelector('.echo .mening'), pre: 'Du valde: ' });
  const bers = q('.ber .mening');
  if (e.ber) parts.push({ raw: e.ber, root: bers[0] });
  parts.push({ raw: e.tal, root: li.querySelector('.saga-line .mening'), pre: e.who ? e.who + ': ' : '' });
  if (e.sedan) parts.push({ raw: e.sedan, root: bers[e.ber ? 1 : 0] });
  return spoken(parts);
}
function speakSaga(from = 0) {
  const lis = [...app.querySelectorAll('.saga-p')];
  speakSeq([{ text: story.title + '.', marks: [] }].slice(from ? 1 : 0).concat(lis.slice(from).map((li) => sagaParts(li, +li.dataset.saga))));
}
/** Slaget är gjort: stanna kvar på sidan och visa vad det blev. Nästa sida visas först efter Fortsätt. */
function showRoll() {
  picked = null;
  const nv = RollspelStory.choose(story, state, 0), k = nv.kast;
  pending = nv;
  const cls = k.ok === null ? '' : k.ok > 0 ? ' ok' : ' nok', big = k.ok !== null && (k.ok > 1 || k.ok < 0) ? ' stor' : '';
  const lab = k.ok === null ? `Du slog ${k.total}` : KAST[k.ok][0];
  const box = app.querySelector('.actions'); if (!box) return settle(nv);
  box.innerHTML = `<div class="rolled kast${cls}${big}" role="status">${dieSVG(k.roll, 44)}${k.bonus ? `<b>+${k.bonus}</b><b>= ${k.total}</b>` : ''}<b class="res">${lab}</b></div>
    <button type="button" class="primary go" data-act="next" aria-label="Fortsätt">${instr('fortsätta', 'Fortsätt', { scale: 0.75, bare: true })}</button>`;
  $('sr').textContent = `Tärningen visade ${k.roll}${k.bonus ? ' plus ' + k.bonus + ' är ' + k.total : ''}. ${k.ok === null ? '' : KAST[k.ok][1]}`;
  box.querySelector('.go').focus({ preventScroll: true });
}

// ---------------------------------------------------------------- händelser
/** Uppläsning när man pekar på (eller tabbar till) ett val eller ett äventyr, om uppläsning är på. */
function hoverSpeak(e) {
  if (!P.set.speak || !CAN_SPEAK || holdHover) return;
  const b = e.target.closest('.choice, .story:not(.locked), .bubble, .ber, .para'); if (!b || (e.relatedTarget && b.contains(e.relatedTarget))) return;
  if (b.classList.contains('bubble') || b.classList.contains('ber')) { if (view) speakView(); }
  else if (b.dataset.para != null) speakIntro(false, +b.dataset.para);
  else if (b.dataset.choice != null) { const c = view && view.choices.find((x) => x.i === +b.dataset.choice); if (c) speakChoice(c); }
  else if (b.dataset.story) { const st = STORIES[b.dataset.story]; speak(`${st.title}. ${st.intro || ''}`); }
}
app.addEventListener('mouseover', hoverSpeak);
new MutationObserver(() => app.classList.toggle('tap', app.querySelectorAll('button:not(.ear)').length === 1)).observe(app, { childList: true, subtree: true });
app.addEventListener('focusin', hoverSpeak);
app.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b && scanned()) return scanned().click();
  // Ett tryck på texten läser upp den (när uppläsning är på) och går inte vidare till nästa sida
  const sp = !b && e.target.closest('.saga-p');
  if (sp && CAN_SPEAK) return speakSaga([...app.querySelectorAll('.saga-p')].indexOf(sp));
  const txt = !b && e.target.closest('.bubble, .ber, .echo, .para, .intro-title, .cast');
  if (txt && P.set.speak && CAN_SPEAK) {
    if (txt.dataset.para != null) return speakIntro(false, +txt.dataset.para);
    if (view) return speakView();
    return speakIntro();
  }
  if (!b) {   // en sida med bara en knapp: man kan klicka var som helst
    const bs = [...app.querySelectorAll('button:not(.ear)')];
    if (bs.length === 1 && !bs[0].disabled && !e.target.closest('.ear, a, input, label, summary')) bs[0].click();
    return;
  }
  if (b.dataset.story) return begin(b.dataset.story);
  if (b.dataset.act === 'menu') return menu();
  if (b.dataset.act === 'again') return play();
  if (b.dataset.act === 'start') return play();
  if (b.dataset.act === 'resume') return resume();
  if (b.dataset.act === 'saga') return saga();
  if (b.dataset.act === 'saga-back') { speechSynthesis?.cancel?.(); return render(true, true); }
  if (b.dataset.act === 'next') {
    if (pending) return settle(pending);
    if (view && view.tarning) { const d = b.querySelector('.die-wrap'); b.disabled = true; d.classList.add('rolling'); let n = 0; const t = setInterval(() => { d.innerHTML = dieSVG(1 + Math.floor(Math.random() * 6), 46); if (++n > 7) { clearInterval(t); showRoll(); } }, 80); return; }
    return next();
  }
  if (b.dataset.choice != null) return choose(+b.dataset.choice);
  if (b.dataset.ear != null) {
    if (b.dataset.ear === 'intro') return speakIntro();
    if (b.dataset.ear === 'saga') return speakSaga();
    if (b.dataset.ear === 'menu') return speak('Välj ett äventyr. ' + INDEX.map((x) => STORIES[x.id].title).join('. '));
    if (b.dataset.ear === 'line') return speakView();
    const c = view.choices.find((x) => x.i === +b.dataset.ear); return speakChoice(c);
  }
});
$('back').onclick = menu;
document.addEventListener('keydown', (e) => {
  if ($('settings').open || e.ctrlKey || e.metaKey || e.altKey || !view || view.end) return;
  if (/^[1-9]$/.test(e.key) && view.choices[+e.key - 1]) { e.preventDefault(); choose(view.choices[+e.key - 1].i); }
  else if (e.key === 'Enter' && !view.choices.length && document.activeElement === document.body) next();
});

// ---------------------------------------------------------------- stegning med en knapp
/** Knapparna på sidan markeras en i taget; ett tryck var som helst (eller mellanslag/Enter) väljer den markerade. */
let scanT = null, scanI = -1, scanR = null;
const scanList = () => [...app.querySelectorAll('button:not(.ear):not(:disabled)')];
function scanStep() {
  if (dlg.open || (holdHover && P.set.speak)) return;   // vänta tills huvudmeningen är uppläst
  const list = scanList(); if (!list.length) return;
  for (const x of app.querySelectorAll('.scan')) x.classList.remove('scan');
  scanI = (scanI + 1) % list.length;
  list[scanI].classList.add('scan'); list[scanI].focus({ preventScroll: true });
  list[scanI].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function scanStart() {
  clearInterval(scanT); scanT = null; scanI = -1;
  for (const x of app.querySelectorAll('.scan')) x.classList.remove('scan');
  if (P.set.scan) scanT = setInterval(scanStep, P.set.scanMs);
}
new MutationObserver(() => { if (!P.set.scan) return; clearTimeout(scanR); scanR = setTimeout(scanStart, 60); }).observe(app, { childList: true, subtree: true });
const scanned = () => (P.set.scan ? app.querySelector('.scan') : null);
document.addEventListener('keydown', (e) => {
  if (!P.set.scan || dlg.open || (e.key !== ' ' && e.key !== 'Enter')) return;
  const el = scanned(); if (!el || document.activeElement === el) return;   // en fokuserad knapp klickas av webbläsaren själv
  e.preventDefault(); el.click();
}, true);

// ---------------------------------------------------------------- inställningar
const dlg = $('settings');
dlg.addEventListener('click', (e) => { const r = dlg.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close(); });
$('open-settings').onclick = () => {
  $('set-text').checked = P.set.text; $('set-speak').checked = P.set.speak; $('set-size').value = P.set.size; $('set-tsize').value = P.set.tsize; $('set-open').checked = P.set.open; $('set-scan').checked = P.set.scan; $('set-scanms').value = P.set.scanMs; $('scan-speed-row').hidden = !P.set.scan;
  $('set-speak').closest('.row').hidden = !CAN_SPEAK;
  dlg.showModal();
};
$('set-text').onchange = (e) => { P.set.text = e.target.checked; save(); redraw(); };
$('set-speak').onchange = (e) => { P.set.speak = e.target.checked; save(); if (!e.target.checked) speechSynthesis.cancel(); redraw(); };
$('set-tsize').onchange = (e) => { P.set.tsize = +e.target.value; save(); applyText(); redraw(); };
$('set-size').onchange = (e) => { P.set.size = +e.target.value; save(); redraw(); };
$('set-scan').onchange = (e) => { P.set.scan = e.target.checked; $('scan-speed-row').hidden = !P.set.scan; save(); scanStart(); };
$('set-scanms').onchange = (e) => { P.set.scanMs = +e.target.value; save(); scanStart(); };
$('set-open').onchange = (e) => { P.set.open = e.target.checked; save(); redraw(); };
$('reset').onclick = () => { if (confirm('Ta bort allt du klarat?')) { P = { ...DEF, set: { ...P.set } }; P.done = {}; P.keep = {}; delete P.cur; save(); menu(); dlg.close(); } };
function redraw() { fillBliss(); if (view) render(true, true); else if (INDEX.length) menu(); }

applyText();
load().then((ok) => { fillBliss(); if (ok) menu(); });
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
