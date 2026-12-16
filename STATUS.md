# Stand van zaken

Bijgewerkt: 16 december 2026. Branch `claude/coach-app-archive-missing-0dgmzb`.

## Waar het staat

De app draait op GitHub Pages vanaf de branch `gh-pages`. De hele testsuite is
groen: ruim 1.800 controles in `tests/node/` en 21 browsersuites.

`main` loopt op dit moment **268 commits achter** op de werkbranch. Wie de
repository vers kloont krijgt dus code van vóór bijna al het werk hieronder.
Dat samenvoegen is stap één van elke volgende sessie.

## Wat er de afgelopen tijd bij is gekomen

**Het trainingsschema.** Science2Move is leidend: 111 kalenderitems,
48 looptrainingen, 31 kracht/core, 32 rustdagen. Het blok is verschoven naar
17 december en loopt tot 6 april. Die verschuiving staat apart in
`gc_s2m_start` en wordt pas bij het lezen toegepast, zodat het originele
schema onaangeroerd blijft; nog een keer uitstellen is één datum veranderen.
Zie `src/science2move.js`.

**De krachtmodule.** De 31 krachtdagen hadden geen oefeningen — Science2Move
levert die niet, en in haar WhatsApp-export met Cathelijne zijn de bijlagen
gestript. De oefeningen komen nu uit een bibliotheek van 24 oefeningen die is
opgebouwd uit haar eigen coachhistorie 2022–2024, elk met een letterlijke
techniekzin uit een bronsessie, de datum, het aantal vindplaatsen, de
historische dosering en een lichte startvariant. Daaromheen een uitvoerbare
sessie met timer, afvinken, overslaan zonder straf, en registratie van wat er
werkelijk gebeurde. Zie `src/kracht.js` en `src/components/KrachtSessie.jsx`.

**De veiligheidspoort.** Leest haar daglog mee: symptomen, en apart de drie
vertraagde velden die bij long covid het signaal zijn dat anders gemist wordt.
Slaap wordt tegen haar eigen mediaan gelegd, niet tegen een norm. Klachten
blokkeren opbouw, ook bij goede wearable-cijfers.

**Verlangen in plaats van een teller.** De groene balk telde dagen op rij.
Dat beloont gisteren en maakt van vandaag een verplichting. Er staat nu wat
het schema vraagt, waar dat heen leidt en wat er al beweegt — nooit een getal
in de toekomst. Zie `src/dichterbij.js`.

**Een doorloop als gebruiker** leverde acht verbeteringen op: datum en
dagpijltjes naar boven, één bron voor "wat doe ik vandaag" (Vandaag en Plan
spraken elkaar tegen), dubbelingen eruit, de synchronisatiemelding die
knoppen afdekte, en alle tikdoelen naar 44 pixels.

## De opruiming van 16 december

De wortel van de repository is teruggebracht tot wat er hoort: `README.md`,
`CLAUDE.md`, dit bestand en `VERHUIZEN.md`.

**Weg: zes rapporten, 2.400 regels.** `AUDITRAPPORT.md`,
`AUDITRAPPORT_INFRA_INTEGRATIES.md`, `AUDIT_2026-10-21.md`,
`RAPPORT_HARDLOOPCOACH.md`, `RAPPORT_MASTEROPDRACHT.md` en
`RAPPORT_STRENGTH_COACH.md`. Ze waren van mei tot oktober en beschreven een
app die sindsdien flink anders is. Verouderde documentatie is erger dan geen,
want iemand gelooft haar. Terughalen kan: `git show 91b2701:<bestandsnaam>`.

**Weg: vier dode modules, 1.194 regels.** `performance.js` en `weekvooruit.js`
werden door niets aangeroepen, ook niet door een test. `kwartaalanalyse.js` en
`voortgang.js` waren volledig getest maar werden door geen enkel scherm
bereikt — af, en onbereikbaar. Hun tests zijn mee verwijderd, en in
`tests/node/hrv.js` en `tests/node/challengekracht.js` zijn de assertie-regels
die ze aanriepen eruit gehaald. Wil je de kwartaalanalyse ooit alsnog, dan
staat hij in dezelfde commit.

**Weg: `kompas.html`.** Een complete andere app ("Mijn Kompas") van 76 kB die
in de wortel van deze repository stond en door niets werd aangeroepen.

**Verplaatst: `robots.txt`** van de wortel naar `frontend/public/`, zodat hij
ook echt in de build terechtkomt, met `Disallow: /`. In de wortel deed hij
niets, en hij verwees naar het inmiddels verwijderde `kompas.html`.

## Wat openstaat

**Privacy, en dit is het dringendst.** De repository is openbaar en bevat in
86 bestanden persoonlijke verwijzingen. `VERHUIZEN.md` beschrijft de volgorde:
eerst de hosting naar Cloudflare Pages, controleren dat het werkt, en dán de
repository privé zetten. Oude commits blijven tot GitHub ze opruimt bereikbaar
via hun SHA.

**Een privé-repository voor het gezondheidsarchief.** Zij maakt hem aan, daarna
kan het archief eruit (de volledige Cathelijne-historie, foto's, exports).

**De racekaart klopt niet bij een race die geen 5 km is.** `bandIndeling()`
kapt `BAND_PROFIEL` af op `Math.round(afstandKm)`, waardoor een race van 10 km
een eindtijd van 33:44 toont.

**Dode modules.** Een aantal modules is getest maar wordt nergens gebruikt.
Die horen weg, niet verborgen.

**Twee getallen die niet kloppen met haar besluiten.** Het doelgewicht staat
in de app op 55 kg terwijl haar doel voor 2027 op 53 staat (55 is daar een
tussenstap in juli). En haar gewicht staat op vier plekken met vier getallen —
allemaal juist, verschillende vensters, naast elkaar verwarrend. Allebei
vragen ze eerst een keuze van haar.

**Slaap en klachten invullen zit op het verkeerde scherm.** Ze vult ze
's ochtends in, net als haar gewicht, maar haar gewicht staat op Vandaag en
slaap twee tabbladen verder op Lijn. Dat hoort bij elkaar.

**Geen importknop** voor nieuwe TrainingPeaks-bestanden; dat gaat nu met de
hand.

**De backend is dood maar staat er nog.** `backend/` is een Express-server met
SQLite uit de tijd dat de app op haar Mac draaide. Op GitHub Pages bestaat hij
niet, dus elke `fetch('/api/...')` in `src/store.js` mislukt en valt terug op
`localStorage` — dat werkt, maar het is een hele laag code die nooit iets doet,
en het `dev`-script in de hoofd-`package.json` start hem nog op. Opruimen
betekent de `/api`-aanroepen uit `store.js` halen, en dat bestand beheert al
haar gegevens. Dat is een eigen klus met een eigen testronde, niet iets om
tussendoor te doen.

**Rommel in haar eigen opslag.** Twee sleutels in Supabase zijn samen 180 kB en
worden bij elke start opgehaald: `gc_predictions` (95 kB) en
`gc_sport_img_swim` (85 kB — een afbeelding als base64, van augustus). Die
laatste hoort in de fotoopslag of nergens. Nakijken voordat je iets weggooit:
het is haar data.

## Waar de gegevens staan

Niet in deze repository. Alles leeft in `localStorage` met een `gc_`-prefix en
wordt gespiegeld naar de Supabase-tabel `gc_coach_data`. Welke sleutels er zijn
en wat ze betekenen staat in `src/timeline.js` (de projectie) en in de modules
die ze schrijven.

Het volledige historische coacharchief staat bewust niet in de app en niet
hier: te groot voor een telefoon, te persoonlijk voor een repository.
