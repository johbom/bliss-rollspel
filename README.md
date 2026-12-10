# Bliss-rollspel

Ett rollspel där dialogerna är blissymboler. Du läser vad karaktärerna säger, väljer vad du svarar och ser vart det leder.
Det börjar med vardagsscener (en hungrig katt, sura grannar, bussen) och blir allt mer spännande, resor och magi.
Vissa karaktärer är trygga och går att gissa, andra är oberäkneliga.

- Alltid symboler. Ordet under symbolen kan stängas av (träning), tal kan slås på.
- Sex äventyr i nivåer, nästa öppnas när du klarat det förra. Valen kan ge olika slut. Vissa saker följer med mellan äventyren.
- Tillgänglighet: uppläsning där symbolen för ordet som läses markeras, stegning med en knapp (valen markeras ett i taget, tryck var som helst för att välja), justerbar storlek på symboler och text, och du fortsätter där du slutade.
- Allt körs i webbläsaren, kan installeras som app (PWA) och fungerar utan nät. Framsteg sparas i webbläsaren.

**Öppna appen:** https://johbom.github.io/bliss-rollspel/

Fungerar i webbläsaren på dator, surfplatta och mobil och kan installeras som app (iPhone: Safari → Dela → Lägg till på hemskärmen; Android: Chrome → Installera app). Installerad fungerar den utan internet.

## Publicera en ny version

Höj `VERSION` i `sw.js` (och lägg nya filer i `CORE`), kör `node tests/run.js`, commita och pusha till `main`. GitHub Pages (Settings → Pages → Deploy from a branch → `main`, `/ (root)`) publicerar då automatiskt, och de som har appen installerad får den nya versionen nästa gång de öppnar den med nät.

## Kör lokalt

Appen måste öppnas via en webbserver (äventyren hämtas som filer), t.ex. `python3 -m http.server` i mappen.

## Mappar

```
index.html, rollspel.css   sidan
src/story.js               berättelsemotorn (tillstånd, val, slump) – ingen sida, testas i Node
src/lexikon.js             svenskt ord -> blissymbol
src/mening.js              rita en mening av symboler (via motorns blissSVG)
src/app.js                 gränssnittet
stories/                   ett äventyr per JSON-fil – se stories/README.md
vendor/blissmotor/         Blissverktygets motor och symboldata, ORÖRD (se dess README)
tests/run.js               node tests/run.js: motorn orörd, alla ord har symboler, alla äventyr går att spela klart
```

`git config core.hooksPath tools/hooks` slår på testerna före varje commit.

Licenser: se [LICENSES.md](LICENSES.md).
