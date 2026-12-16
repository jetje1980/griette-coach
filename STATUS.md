# Status — 16 december 2026

Lees eerst `CLAUDE.md`. Dit bestand zegt wat er nú ligt en wat openstaat.

## Waar het draait

| | |
| --- | --- |
| live | https://griette-coach.griette.workers.dev |
| hosting | Cloudflare Workers, bouwt zelf vanaf `main` |
| data | Supabase project `osuqtfsxmquwqsbgzlqn`, tabel `gc_coach_data` |
| haar user_id | `667c4193-93b1-4fc2-8ea0-f8b80eca02d1` |
| repository | privé sinds 16 december |
| branch | `claude/coach-app-archive-missing-0dgmzb`, samengevoegd met `main` |

Het oude adres op GitHub Pages werkt niet meer. Haar telefoonicoon wees daar
nog naar; zij zet het zelf opnieuw op haar beginscherm.

Supabase moet het nieuwe adres in zijn **Redirect URLs** hebben staan
(`https://griette-coach.griette.workers.dev/**`), anders komt een inloglink
op het oude adres uit. Dat staat nu goed.

## Wat er op 16 december gebeurde

Vier fouten die er al lang in zaten, en waar de testsuite al die tijd groen
bij stond:

1. **Toen & nu keek in de verkeerde la.** Drie van de vijf signalen stonden
   permanent op "onvoldoende gegevens" omdat `loopMetingen` loopafstanden uit
   de daglogboeken las. Van haar 1481 dagen bevat er nul een
   `run_distance_km`; alles van Strava en TrainingPeaks landt in
   `gc_workouts`. Leest nu uit `timeline.js`.
2. **De app haalde 1000 van haar 1606 rijen op.** `restoreFromCloud` deed een
   select zonder bereik; Supabase kapt dat stil af op duizend. Nu per
   bladzijde: `allePaginas()` in `sync.js`, `tests/node/paginering.js`.
3. **Haar gezondheidsgegevens stonden in `config.js`** — leeftijd, diagnoses,
   medicatie met dosering, vakanties. Verwijderd of verhuisd naar haar opslag
   (`gc_body_config`, `gc_medicatie`).
4. **Lijn verzon een eigen trainingsvoorstel** naast dat van Plan.

Verder gebouwd: de heropagina **Behaald**, de als-dan-zin op Vandaag, haar
dagelijkse invoer van Lijn naar Vandaag, de krachtoefeningen op Vandaag zelf,
en bijschrijven op een koelkasttegel.

De hele suite is groen: ruim 1.800 node-controles en 21 browsersuites.

## Open, op volgorde van belang

### 1. De racekaart liegt bij elke race die geen 5 km is

Aangetoond, niet vermoed:

```
afstand  5   km  ->  5 kilometerregels   verhard, strand, strand, klim, verhard
afstand 10   km  ->  5 kilometerregels   verhard, strand, strand, klim, verhard
afstand 21,1 km  ->  5 kilometerregels   verhard, strand, strand, klim, verhard
```

`BAND_PROFIEL` in `raceDag.js` is het parcours van haar Ameland-5 km, en
`bandIndeling` doet `slice(0, Math.round(afstandKm))`. Een halve marathon
krijgt dus vijf kilometer mét strand en duin, inclusief teksten over wat zij
daar in 2023 deed. Haar doel van 2027 is de Berenloop halve: dit is verzonnen
structuur op haar belangrijkste doel.

### 2. "Wat ging hieraan vooraf?" — er is geen patroonherkenning

Zij vroeg hier twee keer om. Wat er is (Toen & nu, trendalarmen,
cyclusanalyse) kijkt naar één grootheid over twee vensters. Dat is een trend,
geen patroon.

Het voorstel dat zij goedkeurde: een paneel dat je opent vanaf élk resultaat
— een race, een training, een mijlpaal, een progressiefoto — en dat de
veertien dagen ervóór toont: slaap, rusthartslag, HRV, krachtsessies,
kilometers, cyclusdag, klachten. Daarnaast dezelfde veertien dagen vóór een
vergelijkbaar resultaat van eerder. Zij ziet het patroon; de app verzint geen
oorzaak. Dat laatste is een harde eis: samenhang is geen oorzaak, en een
mindere dag mag niet automatisch uit haar cyclus of long covid verklaard
worden.

De basis ligt er: `timeline.js` heeft alles met een datum en een zekerheid.

### 3. Eén toets die de échte synchronisatie draait

De browsertests kappen Supabase af, dus de paginering-fout kón er niet uit
komen. Zonder zo'n toets blijft die klasse fouten een half jaar groen.

### 4. Vereenvoudigen

112 modules en 51 schermen, samen 56.847 regels, voor één gebruiker. Maar
opruimen is hier niet weggooien: alleen `efficiencyWhy.js` (288 regels) en
`trends.js` (277) worden nergens geïmporteerd, en beide hebben tests. Al het
andere is bereikbaar.

De winst zit in samenvoegen, en daar hoort een plan bij vóórdat er iets
verandert:

- **Drie race-modules, 3.497 regels:** `racePlanDays.js` (1924),
  `raceplan.js` (844), `raceDag.js` (729). Hier zit ook punt 1.
- **`LichaamScreen.jsx`, 2210 regels**, bereikbaar via Lijn. Doet check-in,
  maten, herstel, cyclus, voeding en medicatie in één bestand.
- Elke fout van 16 december had dezelfde vorm: twee dingen die er één hadden
  moeten zijn. Logboeken naast workouts, Lijn naast Plan, Vandaag naast Lijn.
  Zoek naar die vorm, niet naar dode bestanden.

### 5. Kleiner, maar echt

- De veiligheidspoort leest haar HRV en rusthartslag niet (bewust uitgesteld;
  zij wil dat bespreken).
- Geen knop om een nieuw TrainingPeaks-schema te importeren.
- `store.js` probeert bij het opstarten één keer een backend op `/api/*` die
  niet meer bestaat; kost tot 1,2 seconde. `backend/` is dood.
- Twee zware sleutels in de synchronisatie: `gc_predictions` (95 kB) en
  `gc_sport_img_swim` (85 kB base64-afbeelding).
- Haar dreamboard zegt bij *lijf* nog "over 1 jaar weeg ik 50 kilo", terwijl
  haar doel op 55 staat met 53 als ondergrens. Haar eigen woorden, dus niet
  stilletjes aanpassen — vragen.
- De geschiedenis van deze repository bevat nog haar oude gezondheidsdata.
  Privé zetten haalt dat er niet uit.

## Haar getallen, uit elkaar gehouden

Samenvoegen laat er stil één veranderen:

| getal | wat het is |
| --- | --- |
| 148 | drempelhartslag waar het Science2Move-schema mee rekent |
| 156 / 132 | VT2 / VT1 uit haar CPET van februari 2025 |
| 158 | werkdrempel die de app zelf meet |
| 150 | harde bovengrens in de race — geen gemiddelde |
| 55 kg | doelgewicht, met 53 kg als ondergrens |
| 6:30/km | haar ambitie voor de Berenloop halve (2:17:09), geen voorspelling |

Haar doeldefinitie van 10 december staat in `gc_doeldefinitie` en noemt
6:40–7:05/km realistisch onder die grens van 150. 6:30 ligt daartussenin. Dat
is haar keuze, en het staat als ambitie in de notitie bij het doel.

## Agenda

De dagelijkse **🌅 Coach check-in** van 07:30 liep tot 30 december. Er staat
nu een nieuwe reeks vanaf 31 december zonder einddatum, met het nieuwe adres.
De jaardoelcheck van 31 december staat op 55 kg met 53 als ondergrens.
