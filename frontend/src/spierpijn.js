// ── Welke spiergroep doet nog pijn, en wat mag er dan? ──────────
//
// WAAROM DIT BESTAAT
//
// Twee regels van Cathelijne die de app wel kón weten maar niet las:
//
//   "Geen krachttraining op een spiergroep die nog spierpijn heeft."
//   "Geen zware beentraining op de dag voor een duurloop."
//
// Zij vulde spierpijn al elke dag in (`muscle_type`), en de app wist al
// welke krachtsessie zij deed (`gc_strength_sessions`, met programma A of
// B). Alleen legde niemand die twee naast elkaar. Het gevolg: na een
// zware beensessie op dinsdag stond woensdag opnieuw "Benen zwaar", en
// dan doet zij het niet — terecht — en heet dat in de app een gemiste
// sessie.
//
// ─────────────────────────────────────────────────────────────────
// HOE DIT WEET WÉLKE SPIERGROEP
//
// Het veld `muscle_type` zegt of er spierpijn is, niet waar. Daar is ook
// geen veld voor, en er komt er geen: dat is een extra vraag per dag en
// die haalt zij niet. Dus wordt de plek afgeleid uit wat zij deed:
//
//   • de laatste krachtsessie binnen drie dagen → die kant is de pijn.
//     Programma A is benen en achterkant, B is unilateraal en romp.
//   • geen krachtsessie, maar wel een loop binnen drie dagen → benen.
//   • geen van beide → onbekend, en dan zegt deze module dat ook in
//     plaats van een kant te kiezen.
//
// Dat is een gevolgtrekking en geen meting, en daarom staat bij elk
// antwoord waar het op rust.

import { todayLocal, addDays, daysBetween } from './datetime';
import { loadWorkouts } from './workouts';
import { readSymptoms } from './symptoms';
import { loadStrengthSessions, PROGRAM_SIDE } from './data/strengthSchema';

// Gewone spierpijn zit er 24 tot 72 uur. Daarna is wat er nog zit geen
// spierpijn meer maar iets anders, en dat is niet aan deze module.
export const DOMS_DAGEN = 3;

export const KANT_LABEL = { A: 'benen en achterkant', B: 'romp en unilateraal' };

export function spierpijnBeeld({ currentDate = todayLocal(), logs = {},
  sessions = null, workouts = null } = {}) {
  const log = logs?.[currentDate] || {};
  const s = readSymptoms(log);

  if (!s.muscle.present) {
    return { pijn: false, kant: null, type: 'none', mag: ['A', 'B'],
      vermijd: null, bron: null,
      waarom: 'Geen spierpijn ingevuld vandaag.' };
  }

  // Diffuus of grieperig is geen spierpijn van een spiergroep. Dat is een
  // systemisch signaal, en daar gaat restday.js over — hier betekent het
  // alleen: geen van beide zware sessies.
  if (s.muscle.type === 'diffuse') {
    return { pijn: true, kant: null, type: 'diffuse', mag: [], vermijd: 'beide',
      bron: null,
      waarom: 'Diffuse spierpijn met een grieperig gevoel hoort niet bij één '
        + 'spiergroep. Dan geen zware kracht, ook niet op de andere kant.' };
  }

  const vanaf = addDays(currentDate, -DOMS_DAGEN);
  const recent = (sessions || loadStrengthSessions())
    .filter(x => x?.date && x.date >= vanaf && x.date <= currentDate)
    .sort((a, b) => b.date.localeCompare(a.date));
  const laatste = recent.find(x => PROGRAM_SIDE[x.program]);

  if (laatste) {
    const kant = PROGRAM_SIDE[laatste.program];
    const ander = kant === 'A' ? 'B' : 'A';
    const dagen = daysBetween(laatste.date, currentDate);
    return {
      pijn: true, kant, type: 'doms', mag: [ander], vermijd: kant,
      bron: laatste.date,
      waarom: `Je deed ${dagen === 0 ? 'vandaag' : dagen === 1 ? 'gisteren'
        : `${dagen} dagen terug`} programma ${kant} (${KANT_LABEL[kant]}) en `
        + `hebt spierpijn. Dus vandaag ${ander} (${KANT_LABEL[ander]}), niet `
        + 'dezelfde spiergroep nog een keer.',
    };
  }

  const loop = (workouts || loadWorkouts())
    .filter(x => x?.date && (x.activityType === 'run' || x.activityType == null)
      && x.date >= vanaf && x.date <= currentDate)
    .sort((a, b) => b.date.localeCompare(a.date))[0];

  if (loop) {
    return {
      pijn: true, kant: 'A', type: 'doms', mag: ['B'], vermijd: 'A',
      bron: loop.date,
      waarom: `Spierpijn na je loop van ${loop.date.slice(5)}. Dat zit in je `
        + 'benen, dus vandaag romp en niet nog een keer benen.',
    };
  }

  return {
    pijn: true, kant: null, type: 'doms', mag: ['A', 'B'], vermijd: null,
    bron: null,
    waarom: 'Je hebt spierpijn, maar er staat geen krachtsessie of loop in de '
      + 'afgelopen drie dagen — dus weet ik niet welke spiergroep. Kies zelf '
      + 'de kant die niet zeurt.',
  };
}

// ── Geen zware benen de dag voor een duurloop ───────────────────
//
// Dezelfde regel, andere richting: niet "wat deed pijn" maar "wat komt
// er morgen". Zware beenkracht geeft 24 tot 72 uur spierpijn, en een
// duurloop op zulke benen meet niets en kost wel.
export function krachtKeuze({ spierpijn = null, morgenDuurloop = false,
  voorkeur = 'A' } = {}) {
  const p = spierpijn || { pijn: false, mag: ['A', 'B'], vermijd: null };

  if (p.type === 'diffuse') {
    return { kant: null, licht: true,
      waarom: p.waarom };
  }
  if (morgenDuurloop && voorkeur === 'A') {
    return { kant: 'B', licht: false,
      waarom: 'Morgen staat je langste loop. Zware benen vandaag kosten je die '
        + 'loop, dus vandaag romp en achterkant.' };
  }
  if (p.vermijd && p.vermijd === voorkeur) {
    return { kant: p.vermijd === 'A' ? 'B' : 'A', licht: false, waarom: p.waarom };
  }
  return { kant: voorkeur, licht: false, waarom: null };
}
