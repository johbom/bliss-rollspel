# Skriva ett äventyr

Ett äventyr är en JSON-fil i den här mappen, och en rad i `index.json` (ordningen där är ordningen i menyn).
`node tests/run.js` kontrollerar att alla ord har en blissymbol, att alla mål finns, att alla noder går att nå och att
äventyret alltid tar slut.

```json
{
 "id": "morgon", "title": "Morgon hemma", "titel": ["morgon", "hem"], "level": 1, "intro": "Kort text i menyn.",
 "chars": { "katt": { "name": "Misse", "sym": "katt", "typ": "retfull" } },
 "start": "start",
 "nodes": { "start": { "who": "katt", "say": ["jag", "hungrig", "!"], "tal": "Jag är hungrig! Nu!",
   "choices": [ { "say": ["ja", "mat"], "tal": "Ja, du får mat.", "go": "mat", "mood": {"katt": 1} } ] } }
}
```

## Noden

| Fält | Betyder |
|---|---|
| `who` | karaktär i `chars` (utelämnas för berättaren) |
| `say` | repliken som symboler: svenska ord (grundform, gemener), `?` `!` `.` eller ett symbol-id (tal) |
| `tal` | repliken som vanlig svenska – läses upp och används som skärmläsartext. **Krävs.** |
| `ber` | berättartext som visas och läses före repliken, t.ex. "Morfar skrattar." före Morfars replik. Kräver `who`. Lägg inte berättartext i `tal` när `who` är satt: då står den i personens pratbubbla. |
| `sedan` | berättartext som visas och läses efter repliken. |
| `efter` | `[{"if": ["flagga"], "tal": "Mening."}]` – meningar som läggs till texten när villkoret gäller. Använd dem i slut och senare sidor så att tidigare val märks. |
| `place` | ett ord – platsen visas som symbol överst |
| `choices` | spelarens val: `say`, `tal`, `go` (+ verkan och villkor, se nedan) |
| `next` | om inga val finns: nod att gå till med knappen Fortsätt (kan vara viktad, se nedan) |
| `end` | `"bra"`, `"vanlig"` eller `"knasig"` – slutet på äventyret (ingen `next`, inga `choices`) |

## Verkan (på val och noder) och villkor (`if`, bara på val och utfall)

- `set: ["flagga", "!flagga"]` – sätt/ta bort en flagga · `give: "nyckel"` / `take: "nyckel"` – saker man bär (visas som symbol)
- `mood: {"katt": 1}` – karaktärens humör mot dig, −3…+3 (visas som glad/ledsen symbol)
- `keep: ["nyckel"]` – sparas mellan äventyren; i ett senare äventyr finns flaggan `arv:nyckel`
- `if: ["flagga", "!flagga", "har:nyckel", "humör:katt>=2"]` – alla måste gälla

## De trygga och de oberäkneliga

`go` (och `next`) kan vara ett namn **eller** en viktad slump: `[{"to": "a", "w": 3}, {"to": "b", "w": 1, "if": ["flagga"]}]`.
Låt trygga karaktärer alltid svara på samma sätt (ett namn). Låt de oberäkneliga ha flera utfall.

## Ord

Bara ord som finns i BCI:s ordförråd med svensk glosa får användas. Testerna listar de som saknas. Skriv telegrafiskt
(grundform) i `say` och naturligt i `tal`.

## Slut

`end` är `bra`, `vanlig`, `knasig` eller `miss`. `miss` är ett misslyckande: det öppnar inte nästa äventyr. Låt slutet bero på spelarens val genom flaggor och villkor (`"go": [{"to":"slut","if":["flagga"]}, …]`), och ha minst ett `miss` som man kan nå genom att välja fel.

## Tärning, dolda poäng och alltid öppna äventyr

- **Tärning:** en nod med `"tarning": 6` och utan val visar en tärning. Slaget går till den `next`-post där `min <= summa <= max`. `"plus": [{"if": ["flagga"], "v": 1}]` lägger till bonus när villkoret stämmer. Posterna måste täcka 1..sidor (testas).
- **Dolda poäng:** humörnycklar som börjar med `_` (t.ex. `_snall`) behöver inte vara en person. De syns inte, men kan användas i villkor som `"humör:_snall>=2"`.
- **`"fri": true`** i `stories/index.json` gör att äventyret alltid är öppet, även före de andra.

## Slumpad text och tärning i alla äventyr

- **`slump`:** `"slump": [[...alternativ], [...alternativ]]` på en nod väljer ett alternativ ur varje grupp när noden nås och lägger dem efter `tal`. Två grupper om tio ger 100 varianter på samma sida (Morfars tal i Julafton).
- **Tröskel eller skala:** en tärningsnod med två utfall (`min/max`) är klara/inte klara, där tröskeln sätts av var gränsen går (lätt: 3+, svårt: 4–5+). Med tre eller fler utfall blir det en skala. `nat: 1` eller `nat: 6` på ett utfall gäller själva tärningen (katastrof/perfekt).
