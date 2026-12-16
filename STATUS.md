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

## Waar de gegevens staan

Niet in deze repository. Alles leeft in `localStorage` met een `gc_`-prefix en
wordt gespiegeld naar de Supabase-tabel `gc_coach_data`. Welke sleutels er zijn
en wat ze betekenen staat in `src/timeline.js` (de projectie) en in de modules
die ze schrijven.

Het volledige historische coacharchief staat bewust niet in de app en niet
hier: te groot voor een telefoon, te persoonlijk voor een repository.
