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

// ---------------------------------------------------------------- sparat (i den här webbläsaren)
const KEY = 'bliss-rollspel';
const DEF = { done: {}, keep: {}, set: { text: true, speak: false, size: 2, open: false } };
let P = (() => {
  try { const o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; return { ...DEF, ...o, set: { ...DEF.set, ...(o.set || {}) } }; } catch (_) { return { ...DEF }; }
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (_) {} };

// ---------------------------------------------------------------- symboler
const SIZE = { 1: 4.5, 2: 6, 3: 8 };
function items(tokens) { return tokens.map((t) => lex.find(t)).filter(Boolean); }
function sentence(tokens, { scale = 1, labels = P.set.text } = {}) {
  return meningSVG(items(tokens), { unit: SIZE[P.set.size] * scale, labels });
}
const sym1 = (t, scale = 1) => sentence([t], { scale, labels: false });
const plain = (tokens) => tokens.join(' ').replace(/ ([?!.])/g, '$1');

// ---------------------------------------------------------------- tal
const CAN_SPEAK = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
function speak(text) {
  if (!CAN_SPEAK || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'sv-SE'; u.rate = 0.95;
  const v = speechSynthesis.getVoices().find((x) => /^sv/i.test(x.lang));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}
const autoSpeak = (text) => { if (P.set.speak) speak(text); };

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
const unlocked = (i) => P.set.open || i === 0 || !!P.done[INDEX[i - 1].id];
const endsOf = (st) => Object.entries(st.nodes).filter(([, n]) => n.end).map(([id, n]) => ({ id, kind: n.end }));

// ---------------------------------------------------------------- menyn
function menu() {
  story = state = view = null;
  speechSynthesis?.cancel?.();
  $('title').textContent = 'Bliss-rollspel';
  $('back').hidden = true;
  app.innerHTML = `<p class="lead">Välj ett äventyr. Läs med symbolerna och välj vad du gör.</p><ul class="stories">${INDEX.map((e, i) => {
    const st = STORIES[e.id], open = unlocked(i), done = P.done[e.id], ends = endsOf(st), got = done ? Object.keys(done.ends || {}).length : 0;
    return `<li><button type="button" class="story${open ? '' : ' locked'}" data-story="${e.id}" ${open ? '' : 'disabled'} aria-label="${esc(st.title)}${open ? '' : ' – låst'}">
      <span class="story-sym">${open ? sentence(st.titel, { scale: 1.1 }) : sym1('lås', 1.4)}</span>
      <span class="story-meta"><b>${esc(st.title)}</b><small>${esc(st.intro || '')}</small>
        <span class="story-foot"><span class="level" title="Nivå ${st.level}" aria-label="Nivå ${st.level} av 5">${'●'.repeat(st.level)}<i>${'●'.repeat(5 - st.level)}</i></span>
        ${done ? `<span class="got">✓ ${got}/${ends.length} slut</span>` : open ? '<span class="got new">Ny</span>' : '<span class="got">Klara förra först</span>'}</span></span></button></li>`;
  }).join('')}</ul>`;
}

// ---------------------------------------------------------------- spelet
function begin(id) {
  story = STORIES[id];
  state = RollspelStory.start(story, P.keep);
  view = RollspelStory.view(story, state);
  $('title').textContent = story.title;
  $('back').hidden = false;
  render(true);
}
function render(first, quiet) {
  const v = view, ch = v.who ? story.chars[v.who] : null;
  const known = Object.keys(story.chars).filter((k) => k in state.mood || k === v.who);
  const moods = known.map((k) => {
    const m = state.mood[k] || 0, c = story.chars[k];
    return `<span class="mood" title="${esc(c.name)}">${sym1(c.sym, 0.55)}${m ? sym1(m > 0 ? 'glad' : 'ledsen', 0.55) : ''}<span class="sr-only">${esc(c.name)}: ${m > 0 ? 'glad' : m < 0 ? 'ledsen' : 'vanlig'}</span></span>`;
  }).join('');
  const inv = state.items.map((it) => `<span class="item" title="${esc(it)}">${sym1(it, 1)}</span>`).join('');
  const place = v.place ? `<span class="place">${sym1(v.place, 1)}${P.set.text ? `<span>${esc(v.place)}</span>` : ''}</span>` : '';
  const text = story.nodes[v.id].tal || plain(v.say);
  let choices = '';
  if (v.end) {
    const kinds = { bra: ['stjärna', 'Bra slut'], vanlig: ['hem', 'Ett slut'], knasig: ['skratta', 'Ett knasigt slut'] };
    const [ks, kt] = kinds[v.end] || kinds.vanlig;
    choices = `<div class="end"><div class="end-sym">${sym1(ks, 1.6)}</div><h2>${kt}</h2>
      <p class="small">${endsFound()}</p>
      <div class="actions"><button type="button" class="primary" data-act="again">Spela igen</button><button type="button" class="ghost" data-act="menu">Till äventyren</button></div></div>`;
  } else if (v.choices.length) {
    choices = `<ol class="choices" aria-label="Vad gör du?">${v.choices.map((c, k) => `<li><button type="button" class="choice" data-choice="${c.i}" aria-label="${esc(c.tal || plain(c.say))}">
      <kbd aria-hidden="true">${k + 1}</kbd><span class="c-sym">${sentence(c.say, { scale: 0.9 })}</span></button>${CAN_SPEAK && P.set.speak ? `<button type="button" class="ear" data-ear="${c.i}" aria-label="Lyssna: ${esc(c.tal || plain(c.say))}">🔊</button>` : ''}</li>`).join('')}</ol>`;
  } else {
    choices = `<div class="actions"><button type="button" class="primary go" data-act="next" aria-label="Fortsätt">${sym1('fortsätta', 0.9)}<span>Fortsätt</span></button></div>`;
  }
  app.innerHTML = `<div class="scene${v.who ? '' : ' narr'}" style="--c:${ch ? colorOf(v.who) : 'var(--dim)'}">
    <div class="bar">${place}<span class="grow"></span>${inv ? `<span class="items" aria-label="Du har">${inv}</span>` : ''}<span class="moods">${moods}</span></div>
    <div class="speaker">${ch ? `<div class="avatar" aria-hidden="true">${sym1(ch.sym, 2.6)}</div>` : ''}
      <div class="bubble"><div class="who">${ch ? esc(ch.name) : 'Berättare'}</div>
        <div class="line" role="group" aria-label="${esc(text)}">${sentence(v.say, { scale: 1.25 })}</div>
        ${CAN_SPEAK && P.set.speak ? `<button type="button" class="ear" data-ear="line" aria-label="Lyssna">🔊</button>` : ''}</div></div>
    ${choices}</div>`;
  $('sr').textContent = (ch ? ch.name + ': ' : '') + text;
  if (!quiet) autoSpeak(text);
  if (!first) (app.querySelector('.choice, .go, .end .primary') || app).focus({ preventScroll: false });
  else app.focus();
}
function endsFound() {
  const total = endsOf(story).length, got = Object.keys((P.done[story.id] || {}).ends || {}).length;
  return `Slut du hittat: ${got} av ${total}`;
}
function choose(i) {
  view = RollspelStory.choose(story, state, i);
  for (const k of Object.keys(state.keep)) P.keep[k] = true;
  if (view.end) {
    const d = P.done[story.id] || (P.done[story.id] = { ends: {} });
    d.ends[view.id] = true; save();
  }
  render();
}
function next() { choose(0); }

// ---------------------------------------------------------------- händelser
app.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.story) return begin(b.dataset.story);
  if (b.dataset.act === 'menu') return menu();
  if (b.dataset.act === 'again') return begin(story.id);
  if (b.dataset.act === 'next') return next();
  if (b.dataset.choice != null) return choose(+b.dataset.choice);
  if (b.dataset.ear != null) {
    if (b.dataset.ear === 'line') return speak(story.nodes[view.id].tal || plain(view.say));
    const c = view.choices.find((x) => x.i === +b.dataset.ear); return speak(c.tal || plain(c.say));
  }
});
$('back').onclick = menu;
document.addEventListener('keydown', (e) => {
  if ($('settings').open || e.ctrlKey || e.metaKey || e.altKey || !view || view.end) return;
  if (/^[1-9]$/.test(e.key) && view.choices[+e.key - 1]) { e.preventDefault(); choose(view.choices[+e.key - 1].i); }
  else if (e.key === 'Enter' && !view.choices.length && document.activeElement === document.body) next();
});

// ---------------------------------------------------------------- inställningar
const dlg = $('settings');
$('open-settings').onclick = () => {
  $('set-text').checked = P.set.text; $('set-speak').checked = P.set.speak; $('set-size').value = P.set.size; $('set-open').checked = P.set.open;
  $('set-speak').closest('.row').hidden = !CAN_SPEAK;
  dlg.showModal();
};
$('set-text').onchange = (e) => { P.set.text = e.target.checked; save(); redraw(); };
$('set-speak').onchange = (e) => { P.set.speak = e.target.checked; save(); if (!e.target.checked) speechSynthesis.cancel(); redraw(); };
$('set-size').onchange = (e) => { P.set.size = +e.target.value; save(); redraw(); };
$('set-open').onchange = (e) => { P.set.open = e.target.checked; save(); redraw(); };
$('reset').onclick = () => { if (confirm('Ta bort allt du klarat?')) { P = { ...DEF, set: { ...P.set } }; P.done = {}; P.keep = {}; save(); menu(); dlg.close(); } };
function redraw() { if (view) render(true, true); else if (INDEX.length) menu(); }

load().then((ok) => { if (ok) menu(); });
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
