// ── Eén antwoord op "wat wordt het zaterdag" ────────────────────
//
// Zij zei: voor mijn gevoel staat overal wat anders. Dat klopte. Op één
// scherm stonden tien verschillende tijden voor dezelfde race:
//
//   33:44  de indeling op haar gekozen tempoband
//   35:00  het opgeslagen doel, in de efficiëntietekst
//   40:18  "op vlakke weg zou dit ... zijn"
//   40:35  "met alles mee"
//   41:52  "tijdrit zei"
//   43:10  "zonder taper"
//   43:36  "als alles meezit"
//   44:03  "op 12 december verwacht ik"
//   44:33  "als het ritme maar half komt"
//   45:00  "met je vorm van vandaag"
//
// Elk van die getallen was op zichzelf verdedigbaar en elk kwam uit een
// andere module. Niemand had ongelijk; er was alleen geen plek waar het
// ene antwoord stond. Dit is die plek.
//
// De rest van de app hoort hier te lezen en niet zelf te rekenen.

import { todayLocal } from './datetime';
import { blokken } from './raceDag';
import { fmtPace, fmtTijd } from './gemetenTempo';

// ── Hoe je van een blok naar een race rekent ────────────────────
//
// Riegel: tijd schaalt met afstand tot de macht 1,06. Dat is de
// standaardformule en hij deugt — voor iemand met een duurbasis.
export const RIEGEL = 1.06;

// Zij heeft die basis niet. Haar langste aaneengesloten loopblok dit
// seizoen is tien minuten; vijf kilometer achter elkaar heeft ze dit
// jaar niet gelopen. Riegel vanaf één kilometer is dan te optimistisch,
// en hoeveel precies weet niemand. Zes procent is een keuze, geen
// meting, en dat hoort op het scherm te staan.
export const GEEN_BASIS_PCT = 6;
// Vanaf dit aantal minuten aaneengesloten noem ik het een duurbasis en
// vervalt die opslag.
export const BASIS_MIN = 25;

// En de ondergrond. Niet geschat: dit komt uit haar eigen halve op dit
// parcours in 2023, waar ze 6:26/km liep op terrein dat op vlakke weg
// ongeveer 6:10 zou zijn geweest.
export const TERREIN_PCT = { trail: 4, beach: 6, road: 0 };

// Een blok telt pas als anker vanaf deze lengte. Korter en je
// extrapoleert een versnelling naar een race.
export const ANKER_MIN_SEC = 300;

export function raceWaarheid({ currentDate = todayLocal(), workouts = null,
  afstandKm = 5, venster = 60, terrein = 'trail',
  doelBand = null, doelSec = null } = {}) {
  const alle = blokken({ currentDate, workouts, venster });
  const ankers = alle.filter(b => b.sec >= ANKER_MIN_SEC)
    .sort((a, b) => a.paceMin - b.paceMin);

  if (!ankers.length) {
    return { known: false,
      why: `Geen blok van ${Math.round(ANKER_MIN_SEC / 60)} minuten of langer in de `
        + `laatste ${venster} dagen. Zonder zo'n blok is elke voorspelling een gok.` };
  }

  // Het snelste blok dat ze echt heeft volgehouden is het anker. Niet het
  // gemiddelde van haar trainingen: daar zitten wandelpauzes in, en een
  // gemiddelde met pauzes erin voorspelt geen race. Precies daar kwam de
  // 44:03 vandaan die naast haar 6:20-kilometer stond.
  const anker = ankers[0];
  const langste = Math.max(...alle.map(b => b.sec));

  // Stap 1: Riegel naar de raceafstand, op vlakke weg.
  const vlakSec = anker.sec * ((afstandKm / (anker.meter / 1000)) ** RIEGEL);

  // Stap 2: de opslag voor het ontbreken van een duurbasis.
  const basisOpslag = langste >= BASIS_MIN * 60 ? 0 : GEEN_BASIS_PCT;
  const naBasis = vlakSec * (1 + basisOpslag / 100);

  // Stap 3: de ondergrond.
  const terreinOpslag = TERREIN_PCT[terrein] ?? TERREIN_PCT.trail;
  const verwachtSec = naBasis * (1 + terreinOpslag / 100);

  // De bandbreedte is niet cosmetisch. De twee opslagen zijn keuzes, geen
  // metingen; de band laat zien wat er gebeurt als ze allebei nul zijn
  // (haar beste dag) en als ze allebei dubbel zijn (haar slechtste).
  const besteSec = vlakSec * (1 + terreinOpslag / 100);
  const slechtsteSec = vlakSec * (1 + (basisOpslag * 2) / 100)
    * (1 + (terreinOpslag * 1.5) / 100);

  const doel = doelBand
    ? { van: doelBand.van, tot: doelBand.tot,
      snelSec: Math.round(doelBand.van * 60 * afstandKm),
      traagSec: Math.round(doelBand.tot * 60 * afstandKm) }
    : (Number.isFinite(doelSec)
      ? { snelSec: doelSec, traagSec: doelSec,
        van: doelSec / 60 / afstandKm, tot: doelSec / 60 / afstandKm }
      : null);

  // Het verschil tussen wat ze wil en wat er gemeten staat. Dit is de zin
  // die ontbrak: niet welk getal het juiste is, maar waar de afstand
  // tussen die getallen in zit.
  const gatSec = doel ? Math.round(verwachtSec - doel.traagSec) : null;

  return {
    known: true,
    afstandKm,
    anker: { pace: fmtPace(anker.paceMin), paceMin: anker.paceMin, hr: anker.hr,
      meter: Math.round(anker.meter), sec: Math.round(anker.sec), date: anker.date },
    langsteBlokMin: +(langste / 60).toFixed(1),
    stappen: [
      { wat: `Je snelste volgehouden blok: ${Math.round(anker.meter)} m op `
        + `${fmtPace(anker.paceMin)}/km bij hartslag ${Math.round(anker.hr)}, `
        + `op ${anker.date.slice(8)}-${anker.date.slice(5, 7)}.`, tijd: null },
      { wat: `Datzelfde vermogen over ${afstandKm} km op vlakke weg.`,
        tijd: fmtTijd(vlakSec) },
      basisOpslag
        ? { wat: `Plus ${basisOpslag}% omdat je langste aaneengesloten blok `
          + `${+(langste / 60).toFixed(0)} minuten is en geen ${BASIS_MIN}. Vijf `
          + 'kilometer achter elkaar heb je dit jaar niet gelopen, en die formule '
          + 'rekent alsof je dat wel kunt.', tijd: fmtTijd(naBasis) }
        : { wat: 'Geen opslag: je hebt de duur in de benen.', tijd: fmtTijd(naBasis) },
      { wat: `Plus ${terreinOpslag}% voor zand en duin. Uit je eigen halve hier in `
        + '2023, niet uit een tabel.', tijd: fmtTijd(verwachtSec) },
    ],
    verwacht: {
      sec: Math.round(verwachtSec),
      tijd: fmtTijd(verwachtSec),
      tempo: fmtPace(verwachtSec / 60 / afstandKm),
      besteSec: Math.round(besteSec), beste: fmtTijd(besteSec),
      slechtsteSec: Math.round(slechtsteSec), slechtste: fmtTijd(slechtsteSec),
    },
    doel: doel ? {
      ...doel,
      snel: fmtTijd(doel.snelSec), traag: fmtTijd(doel.traagSec),
      tempoVan: fmtPace(doel.van), tempoTot: fmtPace(doel.tot),
    } : null,
    gat: gatSec,
    kop: doel
      ? (gatSec > 60
        ? `Je doel is ${fmtTijd(doel.snelSec)}–${fmtTijd(doel.traagSec)}. Je metingen `
          + `zeggen ${fmtTijd(verwachtSec)}. Dat gat van ${fmtTijd(Math.abs(gatSec))} `
          + 'zit niet in je snelheid maar in je duur.'
        : `Je doel is ${fmtTijd(doel.snelSec)}–${fmtTijd(doel.traagSec)} en je metingen `
          + `komen uit op ${fmtTijd(verwachtSec)}. Dat ligt tegen elkaar aan.`)
      : `Je metingen komen uit op ${fmtTijd(verwachtSec)} (${fmtPace(verwachtSec / 60 / afstandKm)}/km).`,
    // Waarom het gat zit waar het zit. Dit is het enige stuk advies dat
    // hier hoort: de rest van de app mag erover uitweiden, maar het getal
    // en de reden komen van één plek.
    waarom: gatSec > 60
      ? `Op één kilometer heb je het tempo: ${fmtPace(anker.paceMin)}/km bij hartslag `
        + `${Math.round(anker.hr)}. Wat je niet hebt is vijf kilometer aan dat tempo — `
        + `je langste aaneengesloten blok dit seizoen is ${+(langste / 60).toFixed(0)} `
        + 'minuten. Dat is geen vormprobleem en het gaat niet weg door harder te '
        + 'starten; het gaat weg door langere blokken te lopen, en daar is deze week '
        + 'te laat voor.'
      : null,
  };
}
