// De racedag indelen op wat zij aantoonbaar heeft gelopen.
//
// ─────────────────────────────────────────────────────────────────
// WAT ZIJ VROEG
//
// "Ik laat hartslag los as zaterdag en wil weten hoe ik moet indelen en
// welke hartslag om niet te verzuren, of op het laatst als ik verzuur hoe
// lang ik dat volhou in de laatste sprint. Dan deel ik daarop het parcours
// in."
//
// Dat is de juiste vraag, en hij is te beantwoorden uit haar eigen data in
// plaats van uit een formule. Zij heeft in de laatste twee weken precies
// de metingen gedaan die ervoor nodig zijn: kilometerblokken op oplopende
// hartslag, en twee keer een eindsprint uitgelopen tot ze op was.
//
// ─────────────────────────────────────────────────────────────────
// WAAROM NIET DE CPET-GETALLEN
//
// Haar VT2 uit de inspanningstest staat op 156. Maar op 4 december liep
// zij 45 minuten lang op gemiddeld 157, en op 29 en 30 november hield ze
// blokken van zeven à acht minuten op 161–165 vol. Een drempel die je
// drie kwartier volhoudt, is je drempel niet.
//
// Een labmeting van maanden geleden is een anker, geen wet. Waar het veld
// er consequent overheen gaat, wint het veld — en dat is hier niet soepel
// zijn maar nauwkeurig: met 156 als plafond zou dit plan haar op een tempo
// zetten dat zij allang voorbij is.
//
// Wat de CPET wél blijft doen: VT1 als anker voor rustige training. Dat
// gebied meet je niet in een wedstrijd.
//
// ─────────────────────────────────────────────────────────────────
// WAT DIT BESTAND NIET DOET
//
// Het belooft geen tijd. Het zegt wat zij aantoonbaar heeft gelopen en
// deelt de race zo in dat ze dat kan herhalen, met de reserve aan het
// eind waar ze die bewezen heeft. Een voorspelling die sneller is dan
// haar snelste meting is geen voorspelling maar een wens.

import { todayLocal, daysBetween } from './datetime';
import { loadWorkouts, fmtPace } from './workouts';
import { loadHrModel } from './hrModel';
import { PARCOURS_BRON, PARCOURS_STUKKEN, terreinRegels } from './data/amelandParcours';

// Een blok telt pas mee voor de drempel als het lang genoeg duurde om
// iets over volhouden te zeggen. Zeven minuten: korter en je meet een
// versnelling, niet een tempo dat je vasthoudt.
export const DREMPEL_MIN_SEC = 400;

// En voor de eindreserve juist de korte, harde stukken: minstens anderhalve
// minuut, anders is het een piek in de meting en geen sprint.
export const SPRINT_MIN_SEC = 90;

// Hoeveel boven de drempel telt als "hier loopt de klok"? Vijf slagen.
// Daaronder zit je in de ruis van een polsmeter.
export const BOVEN_DREMPEL = 5;

// Hoeveel sneller mag een racedag zijn dan haar laatste tijdrit? Taper,
// adrenaline en een dichte ondergrond schelen in de literatuur een paar
// procent. Drie is eerlijk; zes is wat er in zit als alles meezit.
export const RACE_WINST_PCT = 3;
export const RACE_WINST_MAX_PCT = 6;

const mediaan = (a) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const fmtTijd = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;

// ── Alle blokken met tempo en hartslag ──────────────────────────
//
// `laatste` markeert het slotblok van een sessie. Dat veld bestaat voor de
// sprintreserve: haar vraag gaat over wat ze volhoudt áán het eind, als ze
// al moe is, en dat is iets anders dan een snel blok halverwege.
function blokken({ currentDate, workouts, venster }) {
  const uit = [];
  for (const w of (workouts || loadWorkouts())) {
    if (!w?.date || w.date > currentDate) continue;
    if (daysBetween(w.date, currentDate) > venster) continue;
    if (w.activityType && w.activityType !== 'run') continue;
    const vanSessie = [];
    for (const l of (Array.isArray(w.laps) ? w.laps : [])) {
      const sec = Number(l.movingTime ?? l.moving_time ?? l.elapsed_time ?? 0);
      const meter = Number(l.distance ?? 0);
      const hr = Number(l.avgHr ?? l.average_heartrate ?? 0);
      if (!(sec > 0) || !(meter > 0) || !(hr > 0)) continue;
      const mpm = meter / (sec / 60);
      // Dezelfde ondergrens als overal: hieronder is het wandelen.
      if (mpm < 95) continue;
      vanSessie.push({ date: w.date, sec, meter, hr, mpm, paceMin: 1000 / mpm });
    }
    vanSessie.forEach((b, i) => { b.laatste = i === vanSessie.length - 1; });
    uit.push(...vanSessie);
  }
  return uit.sort((a, b) => a.date.localeCompare(b.date));
}

// ── Waar ligt haar drempel werkelijk? ───────────────────────────
export function werkdrempel({ currentDate = todayLocal(), workouts = null,
  venster = 45 } = {}) {
  const m = loadHrModel();
  const lang = blokken({ currentDate, workouts, venster })
    .filter(b => b.sec >= DREMPEL_MIN_SEC && b.hr > m.vt1Hr);
  if (lang.length < 3) {
    return {
      known: false, vt2: m.vt2Hr,
      why: `Nog te weinig lange blokken boven VT1 om je drempel uit te lezen. Tot die er `
        + `zijn blijft ${m.vt2Hr} uit de inspanningstest het anker.`,
    };
  }
  // De mediaan van de hartslagen die zij minstens zeven minuten volhield.
  // Niet het maximum: dat is één dag, en een drempel is wat terugkomt.
  const hr = Math.round(mediaan(lang.map(b => b.hr)));
  const hoogste = lang.reduce((a, b) => (b.hr > a.hr ? b : a), lang[0]);
  return {
    known: true,
    hr,
    vt2: m.vt2Hr,
    boven: hr > m.vt2Hr,
    blokken: lang.length,
    langste: Math.max(...lang.map(b => b.sec)),
    hoogste: { hr: hoogste.hr, sec: hoogste.sec, paceMin: hoogste.paceMin,
      date: hoogste.date },
    uitleg: hr > m.vt2Hr
      ? `Je hield ${lang.length} blokken van zeven minuten of langer vol op mediaan `
        + `hartslag ${hr} — boven je VT2 van ${m.vt2Hr} uit de inspanningstest. Een `
        + 'drempel die je zo vaak en zo lang voorbijloopt, is je drempel niet meer. '
        + `Voor zaterdag rekenen we met ${hr}.`
      : `Over ${lang.length} lange blokken komt je drempel uit op ${hr}, in lijn met de `
        + `${m.vt2Hr} uit je inspanningstest.`,
  };
}

// ── Hoe lang houdt zij het vol als ze eroverheen gaat? ──────────
//
// Dit is haar vraag letterlijk: "als ik verzuur, hoe lang hou ik dat vol
// in de laatste sprint?" Het antwoord staat in haar eigen data — twee keer
// is zij er voluit overheen gegaan en uitgelopen.
export function sprintReserve({ currentDate = todayLocal(), workouts = null,
  venster = 45, drempel = null } = {}) {
  const d = drempel || werkdrempel({ currentDate, workouts, venster });
  const grens = (d.known ? d.hr : d.vt2) + BOVEN_DREMPEL;

  // ── Een sprint is het slotstuk, niet het langste harde blok ──
  //
  // Mijn eerste versie nam alle blokken boven de drempel en koos daaruit
  // het lángste. Dat leverde "1000 meter in 8:54 bij hartslag 163" op —
  // een tempoblok halverwege, trager dan haar racetempo. Het plan zette
  // daardoor een slotsprint neer die langzamer was dan de kilometers
  // ervoor, wat natuurlijk nergens op slaat.
  //
  // Haar vraag gaat over het eind: wat houd ik vol als ik al moe ben en
  // er alles uit gooi. Dat is per sessie precies één stuk — het laatste —
  // en het moet sneller zijn dan het tempo dat ze op de drempel loopt,
  // anders is het geen versnelling maar uitlopen.
  const alle = blokken({ currentDate, workouts, venster });
  const drempelTempo = mediaan(alle
    .filter(b => b.sec >= DREMPEL_MIN_SEC && b.hr >= (d.known ? d.hr : d.vt2) - 4)
    .map(b => b.paceMin));
  const hard = alle.filter(b => b.laatste && b.hr >= grens && b.sec >= SPRINT_MIN_SEC
    && (drempelTempo == null || b.paceMin < drempelTempo));

  if (!hard.length) {
    return {
      known: false, grens,
      why: `Nog geen slotstuk van anderhalve minuut of langer boven ${grens} dat ook `
        + 'sneller was dan je drempeltempo. Zonder zo\'n meting is niet te zeggen hoe '
        + 'lang je een sprint volhoudt, en dan is gokken gevaarlijker dan voorzichtig '
        + 'beginnen.',
    };
  }

  // Op afstand, niet op tijd: een traag stuk duurt vanzelf langer, en dan
  // wint de langzaamste sprint.
  const langste = hard.reduce((a, b) => (b.meter > a.meter ? b : a), hard[0]);
  const meters = Math.round(mediaan(hard.map(b => b.meter)));
  const secs = Math.round(mediaan(hard.map(b => b.sec)));
  return {
    known: true,
    grens,
    aantal: hard.length,
    meters,
    seconden: secs,
    langste: { meter: Math.round(langste.meter), sec: Math.round(langste.sec),
      hr: langste.hr, paceMin: langste.paceMin, date: langste.date },
    stukken: hard.map(b => ({ date: b.date, meter: Math.round(b.meter),
      sec: Math.round(b.sec), hr: b.hr, paceMin: b.paceMin })),
    uitleg: `Je bent er ${hard.length} keer voluit overheen gegaan en uitgelopen. Het `
      + `langste: ${Math.round(langste.meter)} meter in ${fmtTijd(langste.sec)} op `
      + `${fmtPace(langste.paceMin)}/km bij hartslag ${langste.hr}, op `
      + `${langste.date.slice(8)}-${langste.date.slice(5, 7)}. Reken dus op ongeveer `
      + `${meters} meter, zo'n ${fmtTijd(secs)} — dát is je reserve, en die geef je één `
      + 'keer uit.',
  };
}

// ── De laatste tijdrit als vertrekpunt ──────────────────────────
function laatsteTijdrit({ currentDate, workouts, venster, minKm }) {
  const kandidaten = (workouts || loadWorkouts())
    .filter(w => w?.date && w.date <= currentDate
      && daysBetween(w.date, currentDate) <= venster
      && (w.activityType === 'run' || w.activityType == null)
      && Number(w.distance) >= minKm && Number(w.duration) > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
  return kandidaten[0] || null;
}

// ── De indeling ─────────────────────────────────────────────────
export function raceIndeling({ currentDate = todayLocal(), workouts = null,
  afstandKm = 5, venster = 45, doelSec = null } = {}) {
  const drempel = werkdrempel({ currentDate, workouts, venster });
  const reserve = sprintReserve({ currentDate, workouts, venster, drempel });
  const tijdrit = laatsteTijdrit({ currentDate, workouts, venster,
    minKm: afstandKm * 0.9 });

  if (!tijdrit) {
    return {
      known: false, drempel, reserve,
      why: `Nog geen inspanning van ${afstandKm} km of bijna om op te bouwen. Zonder `
        + 'die meting is elke voorspelling een slag in de lucht.',
    };
  }

  const tempoNu = Number(tijdrit.duration) / Number(tijdrit.distance);  // min/km
  const basisSec = tempoNu * 60 * afstandKm;
  const winstSec = basisSec * (1 - RACE_WINST_PCT / 100);
  const besteSec = basisSec * (1 - RACE_WINST_MAX_PCT / 100);

  // De drempel waar ze op mag zitten, en het dak. Beide uit haar eigen
  // metingen: de mediaan die ze volhield, en de hartslag waarop de sprint
  // begon.
  const opDrempel = drempel.known ? drempel.hr : drempel.vt2;
  const dak = reserve.known ? reserve.grens : opDrempel + BOVEN_DREMPEL;

  // Het laatste stuk is de reserve; de rest verdeelt zich oplopend. Niet
  // gelijk verdelen: wie bij een 5 km gelijkmatig start, start te hard,
  // want adrenaline doet de eerste kilometer altijd te snel voelen.
  const sprintKm = reserve.known ? Math.min(0.6, reserve.meters / 1000) : 0.3;
  const romp = afstandKm - sprintKm;
  const rompSec = winstSec - (sprintKm * (reserve.known
    ? reserve.langste.paceMin : tempoNu * 0.85) * 60);
  const rompTempo = rompSec / 60 / romp;

  // Oplopend: eerste kilometer rustiger dan gemiddeld, laatste sneller.
  const km = [];
  const n = Math.ceil(romp);
  for (let i = 0; i < n; i++) {
    const deel = Math.min(1, romp - i);
    // Van +4% op de eerste tot −4% op de laatste.
    const factor = 1 + 0.04 - (0.08 * (n === 1 ? 0 : i / (n - 1)));
    const tempo = rompTempo * factor;
    km.push({
      nr: i + 1,
      vanaf: +(i).toFixed(2),
      km: +deel.toFixed(2),
      paceMin: +tempo.toFixed(2),
      pace: fmtPace(tempo),
      hrTot: Math.round(opDrempel - 4 + (i / Math.max(1, n - 1)) * 6),
      wat: i === 0
        ? 'Inhouden. Iedereen gaat hier te hard; jij niet.'
        : i === n - 1
          ? 'Nu mag het oplopen. Je hebt nog één stuk over.'
          : 'Vasthouden. Dit tempo moet voelen als werk, niet als afzien.',
    });
  }
  if (reserve.known) {
    km.push({
      nr: n + 1,
      vanaf: +romp.toFixed(2),
      km: +sprintKm.toFixed(2),
      paceMin: +reserve.langste.paceMin.toFixed(2),
      pace: fmtPace(reserve.langste.paceMin),
      hrTot: null,
      sprint: true,
      wat: `Alles. ${Math.round(sprintKm * 1000)} meter, ongeveer `
        + `${fmtTijd(sprintKm * reserve.langste.paceMin * 60)}. Hartslag telt niet meer.`,
    });
  }

  // ── Een doeltijd die zij zelf stelt ─────────────────────────
  //
  // Zij houdt vast aan 6:35/km. Dat is sneller dan wat haar laatste
  // tijdrit voorspelt, en het hoort niet weggemoffeld te worden: het is
  // haar race. Maar het hoort ook niet stilletjes het plan te worden,
  // want dan staat er een schema dat niet op haar metingen rust.
  //
  // Dus staan ze naast elkaar: wat haar tijdrit voorspelt, en wat haar
  // doel per kilometer vraagt — met erbij hoe vaak zij dat tempo dit
  // seizoen aantoonbaar heeft gelopen. Dat laatste is het eerlijke
  // antwoord op "kan het": niet ja of nee, maar hoe ver het ligt van wat
  // er in de meting staat.
  let doel = null;
  if (Number.isFinite(doelSec) && doelSec > 0) {
    const alle = blokken({ currentDate, workouts, venster });
    const doelTempo = doelSec / 60 / afstandKm;
    // ── Niet de drempelgrens gebruiken om een doel te toetsen ──
    //
    // DREMPEL_MIN_SEC is 400 seconden, want een drempel lees je niet uit
    // een blok van vijf minuten. Maar voor de vraag "heb je dit tempo al
    // eens vastgehouden" is die grens verkeerd: haar snelste kilometer
    // van het seizoen — 6:35 — duurde 395 seconden en viel er precies
    // buiten. De kaart zei toen dat haar snelste 7:13 was, en liet
    // daarmee juist het bewijs weg waar haar doel op rust.
    const DOEL_MIN_SEC = 300;
    const bruikbaar = alle.filter(b => b.sec >= DOEL_MIN_SEC);
    const gehaald = bruikbaar
      .filter(b => b.paceMin <= doelTempo)
      .sort((a, b) => a.paceMin - b.paceMin);
    const snelste = bruikbaar.length
      ? bruikbaar.reduce((a, b) => (b.paceMin < a.paceMin ? b : a), bruikbaar[0])
      : null;
    doel = {
      sec: doelSec,
      tijd: fmtTijd(doelSec),
      paceMin: +doelTempo.toFixed(2),
      pace: fmtPace(doelTempo),
      // Hoe vaak hield zij dit tempo al een blok lang vast?
      blokken: gehaald.length,
      langste: gehaald.length
        ? { meter: Math.round(gehaald[0].meter), sec: Math.round(gehaald[0].sec),
          hr: gehaald[0].hr, date: gehaald[0].date } : null,
      snelsteBlok: snelste ? { paceMin: +snelste.paceMin.toFixed(2),
        pace: fmtPace(snelste.paceMin), hr: snelste.hr, date: snelste.date,
        meter: Math.round(snelste.meter) } : null,
      verschilMetTijdrit: +(doelTempo - tempoNu).toFixed(2),
      regel: gehaald.length === 0
        ? `${fmtPace(doelTempo)}/km is sneller dan elk blok van zeven minuten of `
          + `langer dat je dit seizoen hebt gelopen. Je snelste is `
          + `${snelste ? fmtPace(snelste.paceMin) : '—'}/km bij hartslag `
          + `${snelste?.hr ?? '—'}. Het kan, maar dan loop je zaterdag iets wat nog `
          + 'nergens in je metingen staat — en dat weet je dan.'
        : `Je hield ${fmtPace(doelTempo)}/km dit seizoen al ${gehaald.length} keer een `
          + `blok lang vast, het snelste ${Math.round(gehaald[0].meter)} meter op `
          + `${fmtPace(gehaald[0].paceMin)}/km bij hartslag ${gehaald[0].hr} op `
          + `${gehaald[0].date.slice(8)}-${gehaald[0].date.slice(5, 7)}. Vijf kilometer `
          + 'achter elkaar is een andere vraag, maar het tempo zelf is geen gok.',
    };
  }

  // Wat elke ondergrond bij haar doet, uit haar eigen Adventurerun.
  const terrein = {
    bron: PARCOURS_BRON,
    stukken: PARCOURS_STUKKEN,
    regels: terreinRegels(),
  };

  return {
    known: true,
    drempel,
    reserve,
    doel,
    terrein,
    tijdrit: {
      date: tijdrit.date,
      km: Number(tijdrit.distance),
      min: Number(tijdrit.duration),
      paceMin: tempoNu,
      hr: Number(tijdrit.averageHR) || null,
    },
    verwacht: {
      basis: fmtTijd(basisSec),
      reeel: fmtTijd(winstSec),
      beste: fmtTijd(besteSec),
      reeelTempo: fmtPace(winstSec / 60 / afstandKm),
    },
    opDrempel,
    dak,
    km,
    // Eén zin die het hele plan draagt.
    kop: `Zit tot de laatste kilometer op ${opDrempel - 4}–${opDrempel}, laat hem daarna `
      + `oplopen, en geef boven ${dak} alles in de laatste `
      + `${reserve.known ? Math.round(sprintKm * 1000) : 300} meter.`,
  };
}
