# De app verhuizen, zodat deze repository privé kan

Griëtte koos op 10 december: repository privé, app elders hosten. Dit is
wat er nog te doen is en in welke volgorde — de volgorde is het punt,
want verkeerd om gaat haar app offline.

## Waarom

Deze repository is openbaar. In de broncode staan haar persoonlijke
gegevens: long covid, Mounjaro, migraine, haar CPET-waarden, haar
gewicht, de naam van haar coach en haar eigen uitspraken over
schuldgevoel en zelfzorg. Die staan er niet per ongeluk — ze staan in de
uitleg bij de code, en die uitleg is de reden dat deze app te begrijpen
is. Ze horen alleen niet openbaar.

Haar opdracht van 10 december is er expliciet over: geen medische data in
een publieke repository, clientbundle of logs.

GitHub Pages levert alleen vanaf een openbare repository uit op een
gratis plan. Daarom verhuist de hosting en wordt de repository privé.

## Wat er al klaar is

`vite.config.js` leest nu `APP_BASE`. Zonder die variabele bouwt hij voor
GitHub Pages (`/griette-coach/`), met `APP_BASE=/` voor een host die
vanaf de wortel uitlevert. Beide zijn gebouwd en gecontroleerd: de
scriptverwijzing in `index.html` klopt in beide gevallen.

## De volgorde

**1. Cloudflare Pages aan deze repository hangen — vóórdat hij privé wordt.**

Op dash.cloudflare.com: Workers & Pages → Create → Pages → Connect to
Git → deze repository. Instellingen:

| veld | waarde |
|---|---|
| Framework preset | None |
| Build command | `cd frontend && npm ci && APP_BASE=/ npm run build` |
| Build output directory | `frontend/dist` |
| Production branch | `claude/coach-app-archive-missing-0dgmzb` (of `main` na samenvoegen) |

**2. Controleren dat de nieuwe site werkt.** Inloggen, Vandaag en Lijn
openen, en kijken of haar gegevens er staan — die komen uit Supabase, dus
ze horen er direct te zijn. Haar foto's komen uit Supabase Storage.

Let op: het is een ander domein, dus de browser ziet het als een nieuwe
app. Haar `localStorage` op dat domein is leeg tot de eerste
synchronisatie. Dat is precies waarom stap 2 vóór stap 3 komt.

**3. Pas dan de repository privé maken.** Settings → General → onderaan
Danger Zone → Change visibility → Private. GitHub Pages valt dan uit;
dat mag, want de nieuwe site draait al.

**4. De app opnieuw op haar telefoon zetten** vanaf de nieuwe URL, en de
oude verwijderen.

## Twee dingen die hiermee niet opgelost zijn

**De bundel blijft publiek opvraagbaar.** Elke statische host levert uit
aan wie de URL heeft. In de bundel staat geen naam en geen getal — de
uitleg verdwijnt bij minificatie — maar wel de teksten die de app tegen
haar zegt: "long covid" vier keer en "Mounjaro" achttien keer. Wil ze ook
dat dicht, dan kan Cloudflare Access (gratis tot 50 gebruikers) de hele
site achter een login zetten.

**Oude commits blijven bij GitHub opvraagbaar op hun hash.** De
geschiedenis van beide branches is herschreven en geforceerd gepusht, dus
`frontend/public/data/tp-metrieken.json` zit niet meer in de
geschiedenis. Maar de oude commits zijn nog via de API op te halen met
hun hash, en die hashes stonden in de publieke activiteitenfeed.
Definitief weg is het pas als GitHub de repository opruimt: dat vraag je
aan via support.github.com, met het verzoek de onbereikbare objecten te
verwijderen. Zodra de repository privé is, is dat punt grotendeels
opgelost.
