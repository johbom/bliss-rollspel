/**
 * Lexikon: ett svenskt ord -> dess blissymbol (BCI-AV). Rör ingen sida och körs även i Node (tests/run.js).
 * Samma urval som Memory i Blissverktyget: ordet som första glosa först, sedan en sak (gul), sedan den enklaste ritningen.
 */
(function (root) {
  const clean = (w) => String(w).replace(/\s*\([^)]*\)/g, '').replace(/_/g, ' ').trim();
  /**
   * Ord där det bästa automatiska valet blir fel symbol (ett djur i stället för "ren", en lejonman i stället för "man").
   * Ett annat symbol-id för ett enskilt tillfälle skriver man i äventyret som "ord#id", t.ex. "kall#13375".
   */
  const PREFER = {
    ren: 24062, man: 15416, kvinna: 18269, kall: 13375, vad: 18228, i: 14932, vind: 18255, klippa: 17267, hög: 15397,
    säker: 24049, tacka: 17532, mitt: 15686, kort: 16962, fråga: 12588, bas: 23809, blinka: 17960, för: 14382, om: 14927,
    god: 14463, vakt: 25167,
    // homonymer där grundformen pekar på fel betydelse (av = månaden Av, tro = religion, vilja = substantiv …)
    av: 13100, tro: 12661, vilja: 18035, torka: 23858, spara: 15143, köra: 13883, mus: 15665, lapp: 15962,
    kula: 12621, gunga: 17486, pris: 13417, klar: 24844,
  };
  /**
   * Böjda former som annars hittar ett annat ord med samma stavning (får = djuret, åker = fält, mannen = manna)
   * eller en fel stam (skorna -> ske, hälla -> häl). Kollas före allt annat. Styr enskilda fall i äventyret med ord{grundform}.
   */
  const FORM = {
    får: 'få', såg: 'se', åker: 'åka', kör: 'köra', kört: 'köra', rör: 'röra', rört: 'röra', bär: 'bära', ringer: 'ringa',
    lyfter: 'lyfta', biter: 'bita', bits: 'bita', bott: 'bo', byt: 'byta', fryser: 'frysa#23444', heter: 'heta', hårt: 'hård',
    häller: 'hälla ut', hälla: 'hälla ut', händerna: 'hand', högre: 'hög', lita: 'lita på', litar: 'lita på', lys: 'lysa', läs: 'läsa',
    mannen: 'man', minns: 'minnas', mötet: 'möte', syns: 'synas', vattnet: 'vatten', vänt: 'vända', leder: 'leda',
    försök: 'försöka', försöker: 'försöka', prova: 'försöka', provar: 'försöka', hjälpt: 'hjälpa', hjälpte: 'hjälpa',
    skorna: 'skor', steker: 'steka', ställen: 'ställe', fyrar: 'fyr', grått: 'grå', kön: 'kö', tunga: 'tung',
    förr: 'förut', heller: 'också', vidare: 'fram', visst: 'självklart', förstås: 'självklart', rotar: 'leta',
    klapparna: 'present', julklapparna: 'present', sluter: 'stänga', skallet: 'skälla', hake: 'krok', längs: 'vid',
    passar: 'rätt', sena: 'sen', släpat: 'dra', kurs: 'riktning', sätter: 'sätta',
  };
  const SKIP = new Set(['en', 'ett', 'det', 'denna', 'detta', 'dessa', 'att', 'som', 'så', 'ju', 'då', 'väl', 'nämligen', 'liksom', 'bara', 'ens', 'åt', 'okej', 'särskilt', 'precis', 'äntligen', 'verkligen', 'ganska', 'riktigt', 'varsågod', 'ändå', 'faktiskt', 'egentligen', 'förresten', 'alltså']);
  const SUFFIX = ['aste', 'ast', 'are', 'arnas', 'ernas', 'ornas', 'arna', 'erna', 'orna', 'ande', 'ades', 'ade', 'ades', 'ar', 'er', 'or', 'ad', 'at', 'en', 'et', 'na', 'de', 'te', 'a', 'e', 'n', 't', 'r', 's'];
  const IRREG = {
    suttit: 'sitta', stått: 'stå', legat: 'ligga', fått: 'få', sovit: 'sova', fallit: 'falla', hållit: 'hålla', vetat: 'veta', skrivit: 'skriva', ätit: 'äta', druckit: 'dricka', sprungit: 'springa', hittat: 'hitta',
    inga: 'ingen', några: 'något', mina: 'min', är: 'vara', var: 'var', vore: 'vara', varit: 'vara', blev: 'bli', blir: 'bli', blivit: 'bli', gick: 'gå', går: 'gå', gått: 'gå', såg: 'se', ser: 'se', sett: 'se', tog: 'ta', tar: 'ta', tagit: 'ta',
    sa: 'säga', sagt: 'säga', säger: 'säga', gav: 'ge', ger: 'ge', gett: 'ge', kom: 'komma', kommer: 'komma', kommit: 'komma', åt: 'äta', äter: 'äta', åkte: 'åka', åker: 'åka',
    sov: 'sova', satt: 'sitta', sitter: 'sitta', stod: 'stå', står: 'stå', fick: 'få', får: 'få', visste: 'veta', vet: 'veta', höll: 'hålla', låg: 'ligga', ligger: 'ligga', sprang: 'springa', springer: 'springa',
    drack: 'dricka', skrev: 'skriva', hade: 'ha', har: 'ha', haft: 'ha', kunde: 'kunna', kan: 'kunna', ville: 'vilja', vill: 'vilja', ska: 'skulle', skall: 'skulle', borde: 'borde', måste: 'måste',
    gör: 'göra', gjorde: 'göra', gjort: 'göra', finns: 'finnas', fanns: 'finnas', hittade: 'hitta', mig: 'jag', mej: 'jag', dig: 'du', dej: 'du', oss: 'vi', er: 'ni', honom: 'han', henne: 'hon', dem: 'de',
    min: 'min', mitt: 'mitt', mina: 'min', din: 'din', ditt: 'din', dina: 'din', hans: 'han', hennes: 'hon', vårt: 'vår', våra: 'vår', ögon: 'öga', öron: 'öra', fötter: 'fot', händer: 'hand', män: 'man',
    gamla: 'gammal', gammalt: 'gammal', små: 'liten', litet: 'liten', lilla: 'liten', stora: 'stor', större: 'stor', bättre: 'bra', bäst: 'bra', mer: 'mer', mest: 'mycket', fler: 'många', flest: 'många',
    barnen: 'barn', nätter: 'natt', böcker: 'bok', träden: 'träd', fönstren: 'fönster', husen: 'hus', ljuset: 'ljus', vänner: 'vän', mötte: 'möta', trodde: 'tro', tror: 'tro', tänkte: 'tänka', tänker: 'tänka',
    skrek: 'skrika', skriker: 'skrika', föll: 'falla', faller: 'falla', hjälper: 'hjälpa', känner: 'känna', kände: 'känna', förstod: 'förstå', förstår: 'förstå', stannade: 'stanna', slog: 'slå',
    log: 'le', ler: 'le', dog: 'dö', dör: 'dö', drog: 'dra', drar: 'dra', bar: 'bära', bär: 'bära', lät: 'låta', låter: 'låta', hörde: 'höra', hör: 'höra', läste: 'läsa', läser: 'läsa', hjälp: 'hjälp',
    sjöng: 'sjunga', sjunger: 'sjunga', flög: 'flyga', flyger: 'flyga', simmade: 'simma', köpte: 'köpa', köper: 'köpa', valde: 'välja', väljer: 'välja', bjöd: 'bjuda', bjuder: 'bjuda',
  };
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
      let m;
      if (typeof token === 'string' && (m = token.match(/^(.+)#(\d+)$/))) { const f = find(+m[2]); return f && { sym: f.sym, word: m[1].trim() }; }
      if (typeof token === 'string' && PREFER[token.trim().toLowerCase()]) { const f = find(PREFER[token.trim().toLowerCase()]); return f && { sym: f.sym, word: token.trim().toLowerCase() }; }
      if (typeof token === 'string' && PUNCT[token]) token = PUNCT[token];
      if (typeof token === 'number') { const s = byId.get(token); return s ? { sym: s, word: /^\d+$/.test(String(token)) && PUNCT_IDS.has(s.id) ? '' : clean(sv[s.id] || s.n).split(',')[0].trim() } : null; }
      const w = String(token).trim().toLowerCase();
      const hit = index.get(w);
      return hit ? { sym: hit[0].sym, word: w } : null;
    }
    /* ---- en hel replik på vanlig svenska -> symboler ---- */
    const has = (w) => index.has(w) && index.get(w).length > 0;
    const stem = (w) => {
      if (FORM[w]) return FORM[w];
      if (has(w) || PREFER[w]) return w;
      if (IRREG[w]) return IRREG[w];
      const cands = [];
      for (const suf of SUFFIX) {
        if (w.length - suf.length < 2 || !w.endsWith(suf)) continue;
        const base = w.slice(0, -suf.length);
        if (['ar', 'ade', 'ades', 'at', 'ad', 'ande'].includes(suf)) cands.push(base + 'a', base, base + 'e', base + 'er');
        else cands.push(base, base + 'a', base + 'e', base + 'er');
        if (base.length > 2 && !/[aeiouyåäö]$/.test(base)) cands.push(base.slice(0, -1) + 'e' + base.slice(-1));   // fönstret -> fönster, fåglar -> fågel
        if (/(.)\1$/.test(base)) cands.push(base.slice(0, -1), base.slice(0, -1) + 'a');   // satt -> sitt? sitter -> sitt+a
      }
      for (const c of cands) if (has(c) || PREFER[c]) return c;
      return null;
    };
    /**
     * Replik -> [{ sym, word, lemma }]. Orden skrivs som vanlig svenska; varje ord ritas som sin grundform
     * (resor -> resa) men visas med formen som den står (resor). Skriv "ord{grundform}" för att styra grundformen,
     * "ord{12345}" för ett särskilt symbol-id och "ord{-}" för att inte rita ordet. Namn med stor bokstav utan symbol
     * hoppas över. Det som saknas returneras i missing.
     */
    function line(text, names) {
      const items = [], missing = [], skipped = [], dropped = [];
      // "Det är …", "Det regnar …": det är bara en platshållare och ritas inte; "Jag tar det" ritas.
      text = String(text || '').replace(/(^|[.!?]\s*)(Det)(?= (?:är|var|blir|finns|ser|luktar|regnar|blåser|händer|verkar|känns|låter|går|tar|börjar|kostar|hjälper)\b)/g, '$1$2{-}');
      const re = /([A-Za-zÅÄÖåäöÉéÜü0-9-]+)(?:\{([^}]*)\})?|([?!.])/g;
      let m, first = true;
      while ((m = re.exec(String(text || '')))) {
        if (m[3]) { const f = find(m[3]); if (f) items.push({ sym: f.sym, word: '', lemma: m[3] }); first = true; continue; }
        const surf = m[1], low = surf.toLowerCase(), force = m[2];
        const wasFirst = first; first = false;
        if (names && !force && Object.prototype.hasOwnProperty.call(names, surf)) {            // en person: ritas med personens symbol, namnet under
          const nf = find(names[surf]); if (nf) { items.push({ sym: nf.sym, word: surf, lemma: surf, name: true }); continue; }
        }
        if (force === '-' || (!force && SKIP.has(low))) { dropped.push(surf); continue; }
        let f = null, lemma = low;
        if (force && /^\d+$/.test(force)) f = find(+force);
        else if (force) { lemma = force; f = find(force); }
        else {
          if (/^\d+$/.test(low)) f = find(low);
          else { lemma = stem(low) || low; f = find(lemma); }
        }
        if (!f) {
          if (/^[A-ZÅÄÖ]/.test(surf)) { skipped.push(surf); continue; }      // ett namn: ritas inte
          missing.push(surf); continue;
        }
        items.push({ sym: f.sym, word: low, lemma });
      }
      return { items, missing, skipped, dropped };
    }
    return { find, has: (t) => !!find(t), line, PREFER };
  }
  root.makeLexicon = makeLexicon;
  if (typeof module !== 'undefined') module.exports = { makeLexicon };
})(typeof window !== 'undefined' ? window : globalThis);
