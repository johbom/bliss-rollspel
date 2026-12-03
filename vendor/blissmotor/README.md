# Blissmotorn – rör inte

De här filerna är Blissverktygets (WinBliss²) ritmotor och symboldata, kopierade orörda:

| Fil | Vad |
|---|---|
| `bliss-shapes.js`, `bliss-engine.js` | ritmotorn (© AnyCom AB, port av WinBliss) |
| `bliss-data.js` | symbolerna i BCI:s auktoriserade ordförråd (© BCI, CC BY-SA 4.0) |
| `glosses-sv.js` | svenska glosor till symbolerna |

**De ska aldrig ändras här.** Behöver motorn ändras görs det i Blissverktyget, och en ny version kopieras sedan hit i sin helhet.

Skyddet:

- `SHA256SUMS` innehåller kontrollsumman för varje fil. `node tests/run.js` (körs även före varje commit och i CI) misslyckas om en fil ändrats, tagits bort eller lagts till.
- Spelets egen kod använder motorn bara genom `blissSVG()` (se `src/mening.js`) – inget i `src/` lappar eller ersätter något i motorn.
- Byte till en ny motorversion, avsiktligt: kopiera in filerna, kör `node tools/seal-motor.js` och commita filerna tillsammans med den nya `SHA256SUMS` i en egen commit vars meddelande börjar med `Motorbyte:` och säger vad som bytts. CI (`.github/workflows/tests.yml`) vägrar commits som rör motorn utan det. `.github/CODEOWNERS` kräver ägarens granskning. Sätt dessutom gärna branch protection på `main` (kräv pull request och att "Tester" är godkänt).
