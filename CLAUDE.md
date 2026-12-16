# griette-coach

Persoonlijke gezondheids- en hardloopcoach voor één gebruiker. Nederlands,
mobile first, PWA. React + Vite, geen backend-framework: de app draait in de
browser en bewaart alles lokaal, met Supabase als spiegel.

Lees dit bestand eerst, en daarna `STATUS.md` voor wat er nu ligt en wat
openstaat.

## Opdrachten

```bash
cd frontend
npm test                 # hele suite: tests/node/*.js + tests/browser/*.mjs
npx vite build           # bouwt naar frontend/dist
```

De browsertests hebben een statische server op poort 4173 nodig die
`frontend/dist` serveert onder `/griette-coach/`, en `CHROMIUM_PATH` naar een
Chromium. Eén test draaien:

```bash
node tests/tools/bundle.mjs tests/node/<naam>.js /tmp/x.mjs && node /tmp/x.mjs
CHROMIUM_PATH=/opt/pw-browsers/chromium node tests/browser/<naam>.mjs
```

Deployen gaat naar de branch `gh-pages`: bouwen, `dist/` erover kopiëren,
committen, pushen. Controleer daarna dat `git hash-object dist/assets/<bundle>`
gelijk is aan `git rev-parse origin/gh-pages:assets/<bundle>`. Zonder die
controle weet je niet of wat je bouwde ook echt live staat.

## Hoe het in elkaar zit

- `src/*.js` — de rekenlaag. Pure functies, geen React, elk met één
  verantwoordelijkheid. Hier zit de logica en hier staan de tests op.
- `src/components/*.jsx` — de schermen. Die rekenen niets uit; ze lezen uit de
  rekenlaag.
- `src/timeline.js` — de enige projectie. Alle bronnen (daglogs, metingen,
  workouts, cyclus, foto's) worden hier één stroom observaties met een datum,
  een domein en een zekerheid. Wie een metriek nodig heeft, vraagt het hier op
  en leest niet zelf uit `localStorage`. `asOf` beschermt tegen terugwerkende
  kracht: wie de wereld van 10 december opvraagt krijgt niets wat later is
  ingevuld.
- `src/sync.js` — `localStorage` met een `gc_`-prefix wordt gespiegeld naar de
  Supabase-tabel `gc_coach_data` (kolommen `user_id`, `key`, `value` als tekst).
  Bij het opstarten wint de cloud, behalve voor sleutels die nog in de wachtrij
  staan.
- Vier tabbladen: Vandaag, Lijn, Verlangen, Plan.

## Regels die niet onderhandelbaar zijn

Deze komen uit haar eigen opdrachten en zijn met reden zo.

**Verzin niets.** Onbekend blijft onbekend; `null` wordt geen 0 en geen
schatting. Een gereconstrueerde structuur die er echt uitziet is erger dan een
leeg vak, want dan doet zij een training die niemand heeft voorgeschreven.
Staat er geen bron, dan staat er niets.

**Houd bronnen gescheiden.** Het trainingsschema rekent met drempelhartslag
148, haar CPET gaf VT2 156, de app meet zelf rond 158. Drie getallen voor drie
dingen; samenvoegen laat er stil één veranderen.

**Geen schuldgevoel als motivatie.** Geen gebroken reeksen, geen
inhaalverplichting, geen zichtbaar tekort. Tellers lopen cumulatief en gaan
nooit terug naar nul. Een teller is bovendien geen doel: laat zien waar ze heen
gaat, niet hoe lang ze het al volhoudt (zie `src/dichterbij.js`).

**Geen automatische opbouw.** Niet op kalenderweek, niet op een goede
wearable-score. Zij heeft long covid: een inspanning kan pas een of twee dagen
later aankomen. Klachten — ook vertraagde — blokkeren progressie, ook als al
het andere goed staat. Zie `src/kracht.js`, `veiligheidspoort`.

**Geen prognoses.** "Dan weeg je morgen X" kan de app niet waarmaken; haar
gewicht schommelt een kilo op vocht. Een projectie mag, met de basis erbij
genoemd ("op dit tempo").

**Nederlands**, ook in code, commentaar en commits. Komma's in getallen.

**Geen medische uitspraken.** Geen diagnose, geen medicatieadvies. Medische
signalen staan los van gedragsoordelen.

## Persoonlijke gegevens

Deze repository is openbaar en hoort dat niet te zijn (zie `VERHUIZEN.md`).
Zet er nooit gezondheidsgegevens, foto's, coachexports of gekochte
trainingsschema's in. Die horen in haar eigen opslag: `localStorage` op haar
toestel, gespiegeld naar Supabase. `/export/` staat daarom in `.gitignore`.

De gekochte inhoud (haar Science2Move-schema, de oefenbibliotheek uit haar
coachhistorie) staat met opzet niet in deze code maar in haar opslag. De code
weet hoe hij het leest, niet wat erin staat.

## Tests

Elke bewering krijgt een eigen controle met een **informatieve foutmelding**.
Een assertie met een lege melding is een bug in de test: toen de foto's stuk
waren telde de test wel `<img>`-elementen maar niet of er iets laadde, en dat
hield de fout drie rondes verborgen.

Tests mogen niet afhangen van de dag waarop ze draaien. Een test die op maandag
iets anders controleert dan op donderdag is een test die je niet vertrouwt;
kies de datums in de test zo dat het geval altijd voorkomt.

Verandert een test omdat het gedrag met opzet veranderde, zet er dan in een
commentaarregel bij dat het een keuze was en welke.

## Werkwijze

Werk op een eigen branch, commit in het Nederlands, en schrijf in de
commitboodschap wát er veranderde en wáárom — niet alleen wat.

Commentaar in de code legt de reden vast, niet de werking. Waarom een getal
zo is, welke fout een regel voorkomt, welke keuze zij maakte. Dat is wat een
volgende sessie nodig heeft en nergens anders kan vinden.
