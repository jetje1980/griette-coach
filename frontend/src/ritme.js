// ── Mijn Ritme: tellen wat er was, nooit wat er ontbrak ─────────
//
// WAT ZIJ VROEG (addendum V4, VERLANGEN)
//
// "Een visueel weekoverzicht met uitgevoerde activiteiten, krachttraining,
// bewust herstel en rustdagen. Geen gebroken streaks, achterstanden of
// inhaalverplichtingen. Toon cumulatieve aantallen en actieve weken die
// nooit worden teruggezet naar nul. Beloon geen extra belasting om een
// reeks te behouden."
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DIT NAAST groenedag.js STAAT EN HEM NIET VERVANGT
//
// reeks() in groenedag.js telt de húidige reeks. Die kan breken, en dat
// hoort ook: hij beantwoordt "loopt het nu". Dit bestand beantwoordt een
// andere vraag — "wat heb ik bij elkaar gelopen" — en het antwoord daarop
// kan per definitie niet omlaag.
//
// Dat verschil is niet cosmetisch. De 75-dagenkaart toonde "48 van 75 ·
// 15 afgerond" op Vandaag, en in diezelfde periode zakte haar uitvoering
// van drie keer per week naar één. Een zichtbaar tekort werkte bij haar
// averechts. Deze module kan geen tekort produceren: er zit geen doel in,
// alleen een optelling.
//
// WAAROM EEN RUSTDAG MEETELT
//
// Zij vroeg om "bewust herstel en rustdagen" in het weekoverzicht. Een
// rustdag is in haar schema geen gat maar een geplande dag — Science2Move
// heeft er 32 van de 111. Een overzicht dat rust als leegte tekent, maakt
// van het volgen van je schema een reeks mislukkingen.
//
// WAAROM ER GEEN "DEZE WEEK NOG TWEE TE GAAN" IN STAAT
//
// "Beloon geen extra belasting om een reeks te behouden." Elke zin die
// vertelt hoeveel er nog moet, is een uitnodiging om op een slechte dag
// tóch te gaan. Dat is precies het mechanisme dat haar eerder een zware
// wedstrijdafstand op een veel te hoge hartslag liet lopen, vlak voordat
// het misging.
// ─────────────────────────────────────────────────────────────────

import { todayLocal, addDays } from './datetime';
import { bodemGehaald, plusGehaald } from './groenedag';

// Hoe ver terug we tellen. Haar geschiedenis begint in 2022; 1500 dagen
// dekt dat met marge en houdt de lus eindig.
export const MAX_TERUG = 1500;

// Wat een dag kan zijn. Meerdere kunnen tegelijk waar zijn; de kleur van
// het blokje volgt de eerste die past, in deze volgorde.
export const DAGSOORT = {
  LOOP: 'loop',
  KRACHT: 'kracht',
  HERSTEL: 'herstel',
  RUST: 'rust',
  LEEG: 'leeg',
};

// ── Noem een dag waarop zij woog geen "bewust herstel" ──────────
//
// Dat stond er eerst, en op haar scherm kleurden daardoor vier van de
// vijf dagen als herstel terwijl zij alleen op de weegschaal had gestaan.
// Een label dat meer claimt dan er gebeurd is, maakt de hele week
// onbetrouwbaar: als "bewust herstel" niets betekent, wat betekent
// "hardlopen" dan nog.
//
// Wat deze dag is: zij heeft iets gemeten. Dat is genoeg om te tellen —
// het is de bodem van de groene dag — maar het heet wat het is.
export const DAGLABEL = {
  [DAGSOORT.LOOP]: 'hardlopen',
  [DAGSOORT.KRACHT]: 'kracht',
  [DAGSOORT.HERSTEL]: 'gemeten',
  [DAGSOORT.RUST]: 'rustdag',
  [DAGSOORT.LEEG]: 'niets genoteerd',
};

// ── Wat was deze dag? ───────────────────────────────────────────
//
// Eén log per dag, en daaruit volgt wat er gebeurd is. Een dag zonder log
// is 'leeg' en niet 'gemist': wij weten alleen dat er niets is genoteerd.
// Dat onderscheid is de hele toon van dit scherm.
export function dagSoort(log, plan = null) {
  if (!log && !plan) return DAGSOORT.LEEG;
  const l = log || {};
  const gelopen = Number(l.run_distance_km) > 0 || Number(l.run_minutes) > 0
    || l.activity === 'run' || !!l.run_done;
  if (gelopen) return DAGSOORT.LOOP;
  const kracht = !!l.strength_done || Number(l.strength_minutes) > 0
    || l.activity === 'strength';
  if (kracht) return DAGSOORT.KRACHT;
  // Gemeten: zij heeft iets vastgelegd zonder te trainen — gewogen,
  // rusthartslag, batterij. Dat is de bodem van de groene dag.
  if (bodemGehaald(l).groen) return DAGSOORT.HERSTEL;
  // Een geplande rustdag is een dag met een opdracht, niet zonder.
  if (plan === 'Day Off') return DAGSOORT.RUST;
  return DAGSOORT.LEEG;
}

const TELT_ALS_ACTIEF = [DAGSOORT.LOOP, DAGSOORT.KRACHT, DAGSOORT.HERSTEL];

// Maandag als eerste dag: dat is hoe zij haar week leest, en het is hoe
// het schema van Science2Move is ingedeeld.
export function weekStart(datum) {
  const d = new Date(`${datum}T12:00:00`);
  const dag = (d.getDay() + 6) % 7;      // 0 = maandag
  return addDays(datum, -dag);
}

// ── De optelling ────────────────────────────────────────────────
//
// Alles wat hier uit komt kan alleen groeien. Er zit geen doel in, geen
// deler, geen percentage en geen vergelijking met vorige week.
export function ritme({ currentDate = todayLocal(), logs = {},
  planSoort = null } = {}) {
  const dagen = [];
  const weken = new Map();            // weekstart -> aantal actieve dagen

  let d = currentDate;
  for (let i = 0; i < MAX_TERUG; i++) {
    const log = logs?.[d];
    const plan = planSoort ? planSoort(d) : null;
    const soort = dagSoort(log, plan);
    dagen.push({ datum: d, soort });
    if (TELT_ALS_ACTIEF.includes(soort)) {
      const w = weekStart(d);
      weken.set(w, (weken.get(w) || 0) + 1);
    }
    d = addDays(d, -1);
  }

  const tel = s => dagen.filter(x => x.soort === s).length;
  const groeneDagen = TELT_ALS_ACTIEF.reduce((s, k) => s + tel(k), 0);

  return {
    // Cumulatief, en per definitie niet omlaag te krijgen.
    groeneDagen,
    loopdagen: tel(DAGSOORT.LOOP),
    krachtdagen: tel(DAGSOORT.KRACHT),
    hersteldagen: tel(DAGSOORT.HERSTEL),
    rustdagen: tel(DAGSOORT.RUST),
    // Een week telt als actief zodra er één dag in zit. Niet "een volle
    // week" — dat zou een norm zijn, en een norm maakt van de rest een
    // tekort.
    actieveWeken: weken.size,
    // Nieuwste eerst, want zo kijk je naar een overzicht.
    dagen,
  };
}

// ── De week in beeld ────────────────────────────────────────────
//
// Zeven blokjes, maandag tot zondag, met wat die dag was. Geen vinkjes en
// kruisjes: een kruisje is een oordeel over een dag die misschien precies
// goed was.
export function week({ currentDate = todayLocal(), logs = {},
  planSoort = null, weekVan = null } = {}) {
  const start = weekStart(weekVan || currentDate);
  const uit = [];
  for (let i = 0; i < 7; i++) {
    const datum = addDays(start, i);
    const log = logs?.[datum];
    const plan = planSoort ? planSoort(datum) : null;
    uit.push({
      datum,
      soort: dagSoort(log, plan),
      label: DAGLABEL[dagSoort(log, plan)],
      isVandaag: datum === currentDate,
      // Een dag die nog moet komen is geen lege dag. Zonder dit verschil
      // ziet haar week er op maandagochtend uit als zes mislukkingen.
      toekomst: datum > currentDate,
      plus: log ? plusGehaald(log) : false,
    });
  }
  return { start, dagen: uit };
}
