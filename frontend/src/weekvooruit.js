// ── De week vooruit ─────────────────────────────────────────────
//
// WAT ZIJ VROEG
//
// "Waar kan ik vooruit kijken naar welke hardlooptraining ik die week
// moet doen? En ons eerste hardloopdoel? Idem voor planning van kracht."
//
// Dat kon niet, en dat was een gat dat ik zelf maakte. Bij de
// herinrichting ging het weekscherm eruit en bleef het plan alleen
// zichtbaar via de racekaart — en die verschijnt pas zes weken voor een
// race en verdwijnt erna. Dus is er na zaterdag geen enkele plek waar
// staat wat deze week de bedoeling is.
//
// ─────────────────────────────────────────────────────────────────
// DE REGEL DIE VOORKOMT DAT DIT EEN TWEEDE PLANNER WORDT
//
// Staat er een raceplan, dan neemt deze module dát over. Hij rekent dan
// niets zelf. Alleen als er geen race is legt hij zelf het patroon.
//
// Zonder die regel zou er een tweede antwoord bestaan op "wat doe ik
// woensdag", en dat is precies de ziekte waar deze hele herinrichting
// over ging: tien racetijden op één scherm, acht modules die elk vonden
// dat zij het wisten.
//
// ─────────────────────────────────────────────────────────────────
// WAAR HET PATROON OP RUST ALS ER GEEN RACE IS
//
// Niet op een schema uit een boek maar op haar eigen cijfers:
//
//   • Het weekplafond komt uit restday.js — nu drie loopdagen. Dat is
//     geen ambitie maar wat haar herstel aankan.
//   • Nooit twee loopdagen op elkaar. Dat is strenger dan Cathelijne
//     (zij stond twee toe) en het is de regel die de app al overal
//     hanteert.
//   • Zondag is haar beste dag en zaterdag haar slechtste: 62% tegen
//     15% van wat ze wilde doen, bij exact dezelfde batterij. Dus staat
//     de langste loop op zondag en nooit iets op zaterdag.
//   • Kracht twee keer per week, afwisselend A en B, en niet de dag voor
//     de langste loop — twee regels van Cathelijne, en de kant komt uit
//     spierpijn.js.
//   • Een reis- of festivaldag uit haar mijlpalen maakt die dag een
//     wandeldag. Dan staat er niet iets wat toch niet gebeurt.

import { todayLocal, addDays, daysBetween, dayOfWeek, NL_DAYS_SHORT } from './datetime';
import { loadWorkouts } from './workouts';
import { runDayCeiling, trainingLoad } from './restday';
import { nextSession } from './coachPlan';
import { racePlan } from './racePlanDays';
import { spierpijnBeeld, krachtKeuze, KANT_LABEL } from './spierpijn';
import { maandBeeld } from './mijlpalen';
import { loadRaceGoals } from './raceGoalModel';

export const SOORT = {
  loop: { label: 'Hardlopen', kleur: 'var(--sage)' },
  kracht: { label: 'Kracht', kleur: 'var(--clay)' },
  wandelen: { label: 'Wandelen', kleur: 'var(--gold)' },
  rust: { label: 'Rust', kleur: 'var(--border)' },
};

// Zondag 0 ... zaterdag 6. Haar eigen volgorde van beste naar slechtste
// dag, gemeten over de afgelopen maanden: zondag voorop, zaterdag
// achteraan.
const LOOPDAGEN = [0, 2, 4];        // zo · di · do
const KRACHTDAGEN = [3, 5];         // wo · vr
const NOOIT = [6];                  // za

// ── Het eerste hardloopdoel ─────────────────────────────────────
//
// Eerst een echte race, want die heeft een datum en een tijd. Is er geen
// race, dan de eerstvolgende hardloopmijlpaal uit haar maandkaarten —
// "18 minuten aaneengesloten onder hartslag 140". Zonder dat tweede
// stond er na zaterdag niets meer, en een opbouw zonder doel is een
// reeks losse weken.
export function eersteDoel({ currentDate = todayLocal(), races = null } = {}) {
  const alle = races || (() => { try { return loadRaceGoals({ includeDisabled: false }); }
    catch { return []; } })();
  const race = alle
    .filter(r => r?.date && r.date >= currentDate)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  if (race) {
    return { soort: 'race', wat: race.name, datum: race.date,
      dagen: daysBetween(currentDate, race.date),
      detail: race.distanceKm ? `${race.distanceKm} km` : null };
  }

  const m = (() => { try { return maandBeeld({ currentDate }); }
    catch { return { known: false }; } })();
  const mijlpaal = (m.komend || [])
    .find(x => /minuten|km|loop|hartslag/i.test(x.wat || ''));
  if (mijlpaal) {
    return { soort: 'mijlpaal', wat: mijlpaal.wat, datum: mijlpaal.datum,
      dagen: mijlpaal.dagen, detail: null };
  }
  return { soort: null, wat: null,
    waarom: 'Nog geen race en geen hardloopmijlpaal in je maandkaarten.' };
}

// ── De week ─────────────────────────────────────────────────────
export function weekVooruit({ currentDate = todayLocal(), logs = {},
  workouts = null, dagen = 7, plan = null } = {}) {
  const w = workouts || loadWorkouts();
  const doel = eersteDoel({ currentDate });

  // ── Is er een raceplan? Dan is dát de week ──────────────────
  const rp = plan !== undefined && plan !== null ? plan : (() => {
    try {
      const race = loadRaceGoals({ includeDisabled: false })
        .filter(r => r?.date && r.date >= currentDate)
        .sort((a, b) => a.date.localeCompare(b.date))[0];
      if (!race) return null;
      const r = racePlan({ currentDate, logs, raceDate: race.date,
        raceName: race.name, raceKm: race.distanceKm,
        raceSec: race.targetTimeSec, raceTerrain: race.terrain });
      return r?.known === false ? null : r;
    } catch { return null; }
  })();

  if (rp?.days?.length) {
    const tot = addDays(currentDate, dagen - 1);
    const uit = rp.days
      .filter(d => d.date >= currentDate && d.date <= tot)
      .map(d => ({
        datum: d.date,
        dagnaam: NL_DAYS_SHORT[dayOfWeek(d.date)],
        soort: d.run ? 'loop' : (d.strength ? 'kracht' : 'rust'),
        wat: d.run?.description || d.strength?.naam || 'Rust',
        detail: d.run
          ? [d.run.minutes ? `${d.run.minutes} min` : null,
            d.run.hr ? `hartslag ${d.run.hr}` : null].filter(Boolean).join(' · ')
          : (d.strength?.waarom ? null : null),
        waarom: d.note || null,
        opSlot: !!d.gated,
      }));
    return { known: true, bron: 'raceplan', dagen: uit, doel,
      plafond: rp.gate?.ceiling ?? runDayCeiling(),
      uitleg: 'Deze week komt uit je raceplan. Zolang er een race staat is '
        + 'dat de enige planner — anders staan er twee.' };
  }

  // ── Geen race: zelf het patroon leggen ──────────────────────
  const plafond = runDayCeiling();
  const load = (() => { try { return trainingLoad(logs, currentDate); }
    catch { return { runDays7: 0 }; } })();

  const sessie = (() => {
    try {
      const s = nextSession({ log: logs?.[currentDate] || {}, logs, currentDate,
        ignoreGate: true });
      return s?.session || s || null;
    } catch { return null; }
  })();

  const pijn = (() => { try { return spierpijnBeeld({ currentDate, logs, workouts: w }); }
    catch { return null; } })();

  const maand = (() => { try { return maandBeeld({ currentDate }); }
    catch { return { known: false, komend: [] }; } })();
  const bijzonder = new Map((maand.komend || [])
    .filter(x => x.soort === 'reis' || x.soort === 'festival')
    .map(x => [x.datum, x]));

  const gelopen = new Set(w.filter(x => x?.date).map(x => x.date));
  const uit = [];
  let loopdagen = 0;
  let krachtKant = pijn?.vermijd === 'A' ? 'B' : 'A';

  for (let i = 0; i < dagen; i++) {
    const datum = addDays(currentDate, i);
    const dow = dayOfWeek(datum);
    const dagnaam = NL_DAYS_SHORT[dow];
    const feest = bijzonder.get(datum);

    if (feest) {
      uit.push({ datum, dagnaam, soort: 'wandelen',
        wat: 'Wandelen', detail: null,
        waarom: `${feest.wat} — op zo'n dag is wandelen de bodem, niet lopen.` });
      continue;
    }
    if (NOOIT.includes(dow)) {
      uit.push({ datum, dagnaam, soort: 'rust', wat: 'Rust', detail: null,
        waarom: 'Zaterdag is bij jou je slechtste dag: 15% van wat je wilde, '
          + 'tegen 62% op zondag. Daarom staat er niets.' });
      continue;
    }

    const gisteren = addDays(datum, -1);
    const gisterenLiep = gelopen.has(gisteren)
      || uit.some(x => x.datum === gisteren && x.soort === 'loop');

    if (LOOPDAGEN.includes(dow) && loopdagen < plafond && !gisterenLiep) {
      loopdagen += 1;
      const lang = dow === 0;
      uit.push({ datum, dagnaam, soort: 'loop',
        wat: sessie?.description || 'Rustige loop',
        detail: sessie?.minutes ? `${sessie.minutes} min` : null,
        waarom: lang ? 'Je langste loop van de week, op je beste dag.'
          : 'Frequentie boven duur: liever kort en vaker.' });
      continue;
    }

    if (KRACHTDAGEN.includes(dow)) {
      const morgenLang = dayOfWeek(addDays(datum, 1)) === 0;
      const keuze = krachtKeuze({ spierpijn: pijn, morgenDuurloop: morgenLang,
        voorkeur: krachtKant });
      krachtKant = keuze.kant === 'A' ? 'B' : 'A';
      uit.push({ datum, dagnaam, soort: 'kracht',
        wat: keuze.licht ? 'Kracht zonder gewicht'
          : `Kracht ${keuze.kant} — ${KANT_LABEL[keuze.kant]}`,
        detail: '20 min · 2 tot 3 oefeningen',
        waarom: keuze.waarom || 'Twee keer per week is genoeg om spiermassa '
          + 'te beschermen terwijl je afvalt.' });
      continue;
    }

    uit.push({ datum, dagnaam, soort: 'rust', wat: 'Rust', detail: null,
      waarom: loopdagen >= plafond
        ? `Je weekplafond staat op ${plafond} loopdagen; die zijn vergeven.`
        : gisterenLiep ? 'Gisteren gelopen — minstens één volle rustdag ertussen.'
          : null });
  }

  return { known: true, bron: 'patroon', dagen: uit, doel, plafond,
    loopdagenGepland: loopdagen, nuGelopen: load.runDays7 ?? 0,
    uitleg: `Geen race in beeld, dus dit is het vaste patroon: maximaal `
      + `${plafond} loopdagen, nooit twee op elkaar, de langste op zondag en `
      + 'niets op zaterdag. Komt er een race, dan neemt het raceplan dit over.' };
}
