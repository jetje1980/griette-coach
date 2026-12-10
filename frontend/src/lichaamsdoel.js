// ── Het lichaamsdoel: één plek ──────────────────────────────────
//
// De rol die ontbrak. Alle andere modules in deze app optimaliseren één
// doel: de hardloopcoach maakt je sneller, de gewichtsmodule maakt je
// lichter, de krachtmodule maakt je sterker. Niemand legde ooit de
// rekening van het ene doel bij het andere neer.
//
// Zij koos: gewicht eerst, kracht beschermen. Dat is een goede keuze,
// maar hij betekent alleen iets als "beschermen" bindend is. Een advies
// dat je kunt negeren is geen bescherming — het is een zin op een scherm.
//
// Dus staat hier geen advies maar een poort. Zolang de voorwaarden
// staan, mag het tekort doorlopen. Vallen ze weg, dan stopt het tekort
// vanzelf, tot ze weer staan.
//
// Wat deze rol níet doet: zeggen wat je vandaag moet trainen, of hoe
// hard. Dat is de Bouwer. Eén vraag, één rol.

import { todayLocal, addDays } from './datetime';
import { loadWorkouts } from './workouts';

export const DOEL_KEY = 'gc_lichaamsdoel';

// Dit bestand heette eerst rekenmeester.js en bevatte ook het oordeel.
// Dat oordeel is verhuisd naar coachRollen.js, waar alle rollen bij
// elkaar staan — anders was dit meteen weer een tweede plek die een
// vraag beantwoordt die al een eigenaar heeft. Hier staat alleen nog
// wat het doel ís en wat er gemeten is.

// ── Het doel, op één plek ───────────────────────────────────────
//
// Er stonden drie gewichtsdoelen tegelijk in de app: 57 kg in
// gc_weight_phase, 55 kg in haar future-self tekst, en 50–55 kg in wat
// ze zei. Dat is dezelfde fout als de tien racetijden, maar dan over
// haar lichaam. Hier staat er één.
export const STANDAARD_DOEL = {
  // 163 cm. Bij 55 kg is dat BMI 20,7: slank en gezond. Bij 50 kg is het
  // 18,8 — vlak boven de grens van ondergewicht, en dan is er geen marge
  // meer voor botdichtheid, hormonale functie en herstel. Daarom 55 als
  // doel en 53 als bodem: onder 53 is een ander gesprek, geen volgende
  // stap.
  lengteCm: 163,
  doelKg: 55,
  bodemKg: 53,
  // Haar keuze: gewicht eerst, kracht beschermen.
  volgorde: 'gewicht_eerst_kracht_beschermen',
  // Maximaal tempo. Sneller dan dit kost spiermassa, ook mét kracht.
  maxKgPerWeek: 0.25,
  // De voorwaarden waaronder het tekort mag doorlopen.
  krachtPerWeek: 2,
  eiwitGPerKg: 1.6,
  // ── Het figuur, en waarom het hier staat ────────────────────
  //
  // "Rank, slank en sterk." Het getal op de weegschaal zegt alleen het
  // eerste deel; of het derde er nog is, staat in deze twee maten. Zij
  // noemde ze zelf: dij 52 cm en arm 27 cm, en de toets is dat die
  // blijven staan terwijl het gewicht zakt. Zakken ze mee, dan is het
  // tekort te groot of de kracht te weinig — en dan stopt het tekort,
  // niet de kracht.
  dijCm: 52,
  armCm: 27,
};

export function loadDoel() {
  try {
    const rauw = JSON.parse(localStorage.getItem(DOEL_KEY) || 'null');
    return rauw ? { ...STANDAARD_DOEL, ...rauw } : { ...STANDAARD_DOEL };
  } catch { return { ...STANDAARD_DOEL }; }
}

export function saveDoel(doel) {
  const net = { ...STANDAARD_DOEL, ...doel };
  localStorage.setItem(DOEL_KEY, JSON.stringify(net));
  return net;
}

export function bmi(kg, lengteCm) {
  if (!kg || !lengteCm) return null;
  return +(kg / ((lengteCm / 100) ** 2)).toFixed(1);
}

// ── Hoeveel krachtsessies in de laatste weken? ──────────────────
//
// Uit haar dagboeken én uit Strava samen. Een krachtsessie die in Strava
// staat maar niet in het dagboek is net zo goed gedaan, en andersom.
export function krachtPerWeek({ currentDate = todayLocal(), logs = {}, weken = 2 } = {}) {
  const vanaf = addDays(currentDate, -(weken * 7 - 1));
  const dagen = new Set();
  for (const [datum, log] of Object.entries(logs || {})) {
    if (datum < vanaf || datum > currentDate) continue;
    if (log?.strength_done) dagen.add(datum);
  }
  for (const w of loadWorkouts()) {
    if (!w?.date || w.date < vanaf || w.date > currentDate) continue;
    const soort = String(w.activityType || '').toLowerCase();
    if (soort.includes('weight') || soort.includes('kracht') || soort === 'strength') {
      dagen.add(w.date);
    }
  }
  return { sessies: dagen.size, perWeek: +(dagen.size / weken).toFixed(1), vanaf, dagen: [...dagen] };
}

// ── Eiwit: gehaald of niet ──────────────────────────────────────
//
// Zij vinkt drie eiwitmomenten per dag af (eiwit_0/1/2). Dat is geen
// grammen, en het hoeft ook niet: drie momenten gehaald is in de praktijk
// het verschil tussen genoeg en niet genoeg. Waar wél grammen staan,
// tellen die.
export function eiwitBeeld({ currentDate = todayLocal(), logs = {}, dagen = 14,
  gewichtKg = null, doel = null } = {}) {
  const d = doel || loadDoel();
  const vanaf = addDays(currentDate, -(dagen - 1));
  let ingevuld = 0; let gehaald = 0; let grammenDagen = 0; let grammenSom = 0;
  for (const [datum, log] of Object.entries(logs || {})) {
    if (datum < vanaf || datum > currentDate) continue;
    const momenten = [log?.eiwit_0, log?.eiwit_1, log?.eiwit_2];
    const gezet = momenten.filter(x => x != null).length;
    if (gezet) {
      ingevuld += 1;
      if (momenten.filter(Boolean).length >= 3) gehaald += 1;
    }
    const g = Number(log?.protein_day ?? log?.protein);
    if (Number.isFinite(g) && g > 0) { grammenDagen += 1; grammenSom += g; }
  }
  const nodigG = gewichtKg ? Math.round(gewichtKg * d.eiwitGPerKg) : null;
  return {
    dagenGemeten: ingevuld,
    dagenGehaald: gehaald,
    deel: ingevuld ? +(gehaald / ingevuld).toFixed(2) : null,
    gemiddeldeGrammen: grammenDagen ? Math.round(grammenSom / grammenDagen) : null,
    nodigG,
    // Zonder metingen weet niemand iets. Dat is geen "voldoende".
    bekend: ingevuld >= Math.ceil(dagen / 3) || grammenDagen >= 3,
  };
}

// ── Het gewichtsverloop ─────────────────────────────────────────
function gewichtReeks({ logs = {}, currentDate = todayLocal(), dagen = 42 } = {}) {
  const vanaf = addDays(currentDate, -(dagen - 1));
  return Object.entries(logs || {})
    .filter(([d, l]) => d >= vanaf && d <= currentDate && Number(l?.weight) > 0)
    .map(([d, l]) => ({ datum: d, kg: Number(l.weight) }))
    .sort((a, b) => a.datum.localeCompare(b.datum));
}

function gemiddelde(xs) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

export function gewichtTrend({ logs = {}, currentDate = todayLocal() } = {}) {
  const reeks = gewichtReeks({ logs, currentDate, dagen: 42 });
  if (reeks.length < 4) {
    return { known: false, why: 'Minder dan vier wegingen in zes weken — te weinig om een tempo uit te lezen.' };
  }
  const helft = Math.floor(reeks.length / 2);
  const oud = gemiddelde(reeks.slice(0, helft).map(r => r.kg));
  const nieuw = gemiddelde(reeks.slice(-helft).map(r => r.kg));
  const dagenTussen = Math.max(1,
    (new Date(reeks[reeks.length - 1].datum) - new Date(reeks[0].datum)) / 86400000);
  const perWeek = ((nieuw - oud) / (dagenTussen / 2)) * 7;
  return {
    known: true,
    nu: +nieuw.toFixed(1),
    perWeek: +perWeek.toFixed(2),
    metingen: reeks.length,
    reeks,
  };
}
