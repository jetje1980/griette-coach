// ── Science2Move: het plan, zoals het er staat ──────────────────
//
// HAAR OPDRACHT, LETTERLIJK
//
// "Nee, we gebruiken de Science2Move-trainingen. Enige wat de app doet
// is de progressie monitoren en aangeven als het patroon over langere
// periode neerwaarts gaat in plaats van progressie."
//
// Dat is een smallere en duidelijkere opdracht dan wat ik aan het bouwen
// was. Ik had een laag willen maken die de dosis aanpast; die hoeft er
// niet te zijn. Het plan is het plan.
//
// Ik heb haar wél verteld wat ik in de getallen zag — de eerste sessie
// vraagt 37 minuten aaneengesloten waar haar langste blok tien minuten
// is, en 23 van de 48 looptrainingen zijn intensief. Zij heeft dat
// gehoord en kiest dit. Daarmee is het haar beslissing en niet meer de
// mijne, en deze module voert hem uit.
//
// ─────────────────────────────────────────────────────────────────
// WAT DEZE MODULE DOET EN NIET DOET
//
// Doet:   het plan van een dag of een week teruggeven, letterlijk.
// Doet:   zeggen wanneer iets onbekend is — 45 van de 48 looptrainingen
//         hebben geen uitgewerkte intervalstappen en alle 31
//         krachttrainingen hebben geen oefeningen. Dat blijft onbekend.
// Doet niet: de dosis aanpassen, vervangen, uitstellen of inhalen.
// Doet niet: een eigen sessie verzinnen op een dag die het plan dekt.
//
// Het plan zelf staat niet in deze code maar in haar eigen opslag
// (gc_s2m_plan, gc_s2m_details). Twee redenen: het is haar gekochte
// schema en dus niet iets om in een repository te zetten, en het hoort
// bij haar gegevens en niet bij de app.

import { todayLocal, addDays, daysBetween, NL_DAYS_SHORT, dayOfWeek } from './datetime';

export const PLAN_KEY = 'gc_s2m_plan';
export const DETAIL_KEY = 'gc_s2m_details';
export const TEKST_KEY = 'gc_s2m_teksten';
export const START_KEY = 'gc_s2m_start';
export const KRACHT_KEY = 'gc_s2m_kracht';

// De ankers van het plan. Die staan hier los van haar eigen zones, en
// dat is met opzet: het plan rekent met drempelhartslag 148, haar
// CPET-fietstest gaf VT2 156 en de app meet zelf een werkdrempel rond
// 158. Drie verschillende getallen voor drie verschillende dingen.
// Samenvoegen zou betekenen dat één van de drie stil verandert.
export const PLAN_DREMPEL_HR = 148;
export const PLAN_DREMPEL_TEMPO_MS = 2.68224;      // 6:12/km

const lees = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    return v && typeof v === 'object' ? v : null;
  } catch { return null; }
};

// ── Het blok verschuiven zonder het plan te veranderen ──────────
//
// Zij heeft haar halvemarathonblok uitgesteld. Het stond op maandag
// 14 december en begint nu op donderdag 17 december.
//
// De voor de hand liggende ingreep is de datums in gc_s2m_plan drie
// dagen opschuiven. Dat mag hier niet. Dat bestand draagt zijn eigen
// waarschuwing — "onveranderlijk origineel - niet aanpassen;
// aanpassingen horen in de uitvoeringsplanning" — en daar is reden voor:
// zodra ik de bron herschrijf weet niemand meer wat Science2Move
// oorspronkelijk voorschreef, en een tweede uitstel zou rekenen op een
// al verschoven basis. Fouten stapelen dan op zonder spoor.
//
// Dus staat de verschuiving apart, als één datum in gc_s2m_start, en
// wordt hij pas bij het lezen toegepast. Het origineel blijft het
// origineel, de app ziet alleen de verschoven versie, en nog een keer
// uitstellen is één datum veranderen.
//
// Het is een verschuiving in hele dagen en niet in weken, dus het
// weekritme kantelt mee: wat op maandag stond staat nu op donderdag, en
// de lange duurloop van zaterdag valt voortaan op dinsdag. Dat is haar
// keuze geweest, met dat gevolg erbij genoemd. De volgorde van de
// sessies en de rustdagen ertussen blijven precies zoals Science2Move ze
// bedoeld heeft; alleen de weekdag waarop ze vallen verandert.
export function verschuiving(plan = null) {
  const start = lees(START_KEY)?.start;
  const van = (plan || lees(PLAN_KEY))?.bronperiode?.van;
  if (!start || !van) return 0;
  const n = daysBetween(van, start);
  return Number.isFinite(n) ? n : 0;
}

function schuifPlan(p) {
  const n = verschuiving(p);
  if (!n || !p) return p;
  return {
    ...p,
    verschovenDagen: n,
    origineleBronperiode: p.bronperiode || null,
    bronperiode: p.bronperiode
      ? { van: addDays(p.bronperiode.van, n), tot: addDays(p.bronperiode.tot, n) }
      : p.bronperiode,
    items: (p.items || []).map(it => ({
      ...it, datum: addDays(it.datum, n), origineleDatum: it.datum,
    })),
  };
}

// De uitgewerkte intervalstappen hangen aan een datum, dus die schuiven
// mee. De hele map wordt opnieuw opgebouwd en niet sleutel voor sleutel
// verzet: bij drie dagen opschuiven wordt 16 december 19 december, en
// 19 december bestond al. Eén voor één verzetten zou de ene over de
// andere heen schrijven.
function schuifDetails(d, n) {
  if (!n || !d?.workouts) return d;
  const workouts = {};
  for (const [datum, w] of Object.entries(d.workouts)) {
    workouts[addDays(datum, n)] = w;
  }
  return { ...d, workouts };
}

export function loadPlan() { return schuifPlan(lees(PLAN_KEY)); }
export function loadDetails() { return schuifDetails(lees(DETAIL_KEY), verschuiving()); }
export function loadTeksten() { return lees(TEKST_KEY); }
export function loadOrigineelPlan() { return lees(PLAN_KEY); }

// ── De krachtdagen, die het plan leeg laat ──────────────────────
//
// Zij vroeg de core-oefeningen uit de WhatsApp van Cathelijne en uit
// TrainingPeaks aan het plan toe te voegen. Wat ik vond is belangrijker
// dan wat ze vroeg, dus eerst dat:
//
// Science2Move schrijft voor de 31 krachtdagen niets voor. Dat staat in
// twee exports (geen enkele Strength-rij heeft een omschrijving) en het
// trainingsregister zegt het zelf: "Kracht: het oorspronkelijke
// Science2Move-voorschrift ontbreekt." De WhatsApp-export heeft de
// oefeningen ook niet — 29 bijlagen zijn eruit gestript. Wat Cathelijne
// daar wél geeft zijn doseringsregels.
//
// De oefeningen komen dus uit de oefenbibliotheek achterin het
// trainingsregister, die is samengesteld uit haar historische
// TrainingPeaks-oefeningen van 2022 tot 2024. Dat is iets anders dan een
// voorschrift, en daarom draagt elke oefening haar brondatum en draagt
// het geheel een herkomst mee die het scherm móét tonen. De module mag
// niets verzinnen; dit verzint ook niets, maar het mag evenmin
// doorgaan voor Science2Move.
//
// Welk blok bij welke dag hoort staat in de bibliotheek zelf, op titel:
// "Core & flexibiliteit" is blok A, "Kracht- & coretraining" is blok B.
// Die koppeling hoort bij de gegevens en niet in deze code, zodat een
// volgend blok met andere titels niets aan de app verandert.
export function loadKracht() { return lees(KRACHT_KEY); }

export function krachtVoor(item, bib = null) {
  const k = bib || loadKracht();
  if (!k?.blokken || item?.soort !== 'Strength') return null;
  const code = k.koppeling?.[item?.titel] || null;
  const blok = code ? k.blokken[code] : null;
  if (!blok) return null;
  return {
    blok: code,
    titel: blok.titel,
    oefeningen: blok.oefeningen || [],
    later: k.blokken.later || null,
    regels: k.regels || [],
    herkomst: k.herkomst || null,
    waarschuwing: k.waarschuwing || null,
  };
}

// ── Hoe lang en hoe ver, in leesbare vorm ───────────────────────
//
// Het plan bewaart uren decimaal en meters, zoals de bron. Dat is juist
// om te bewaren en onleesbaar om te tonen, dus wordt het hier omgezet —
// op één plek, zodat er geen tweede plek komt die het anders afrondt.
export function minuten(item) {
  return item?.uren != null ? Math.round(item.uren * 60) : null;
}
export function km(item) {
  return item?.meters != null ? +(item.meters / 1000).toFixed(1) : null;
}
// Het tempo komt uit de brongetallen en niet uit de twee afgeronde
// weergavewaarden. Dat lijkt muggenziften en is het niet: 37 minuten
// gedeeld door 4,9 km geeft 7:33, terwijl de bron 0,6167 uur en 4934
// meter zegt en dat 7:30 is. Drie seconden per kilometer, ontstaan
// doordat ik twee afrondingen op elkaar stapelde — en zij loopt op
// tempo, dus dat verschil komt in haar benen terecht.
export function tempoPerKm(item) {
  if (item?.uren == null || !item?.meters) return null;
  const p = (item.uren * 60) / (item.meters / 1000);
  if (!Number.isFinite(p) || p <= 0) return null;
  const hele = Math.floor(p);
  const sec = Math.round((p - hele) * 60);
  return sec === 60 ? `${hele + 1}:00`
    : `${hele}:${String(sec).padStart(2, '0')}`;
}

// ── Wat staat er op een dag ─────────────────────────────────────
export function planOp(datum, plan = null) {
  const p = plan || loadPlan();
  if (!p?.items) return null;
  const it = p.items.find(x => x.datum === datum);
  if (!it) return null;
  const teksten = loadTeksten();
  const details = loadDetails();
  return {
    ...it,
    minuten: minuten(it),
    km: km(it),
    tempo: tempoPerKm(it),
    // De toelichting van Science2Move bij dit sessietype, als die is
    // ingelezen. Zo niet: niets, en niet iets anders in de plaats.
    // Een regel in gc_s2m_teksten is een object ({tekst, coach?}), geen
    // kale string: de export heeft naast de omschrijving ook een veld voor
    // coachopmerkingen, dat bij haar plan overal leeg is maar bij een
    // volgend blok gevuld kan zijn. Hier alleen de omschrijving eruit.
    toelichting: (it.tekst != null && Array.isArray(teksten?.teksten))
      ? (teksten.teksten[it.tekst]?.tekst ?? null) : null,
    toelichtingCoach: (it.tekst != null && Array.isArray(teksten?.teksten))
      ? (teksten.teksten[it.tekst]?.coach ?? null) : null,
    // De uitgewerkte stappen, als die er voor deze dag zijn. Voor 45 van
    // de 48 looptrainingen is dat niet zo, en dan hoort hier onbekend te
    // staan en geen gereconstrueerde structuur.
    stappen: details?.workouts?.[datum]?.structuur ?? null,
    stappenBekend: !!details?.workouts?.[datum],
    anker: details?.workouts?.[datum]?.anker ?? null,
    drempelHr: details?.workouts?.[datum]?.drempel_hr ?? null,
    // Een tempogestuurde sessie (strides, intervallen) heeft geen
    // drempelhartslag maar een drempelsnelheid. Zonder dit veld kon het
    // scherm van een percentage geen tempo maken.
    drempelTempoMs: details?.workouts?.[datum]?.drempel_tempo_ms ?? null,
    // De oefeningen voor een krachtdag. Null op een loopdag, en null
    // zolang de bibliotheek niet is ingelezen. stappenBekend blijft
    // hierbij bewust false: Science2Move heeft voor deze dag niets
    // voorgeschreven, en dat verandert niet doordat er nu een
    // persoonlijke invulling naast ligt.
    kracht: krachtVoor(it),
  };
}

// ── De week, en wat eromheen bekend is ──────────────────────────
//
// Zij vroeg om vooruit te kunnen kijken naar de week. Dit is die week,
// uit het plan en niets anders.
export function planWeek({ currentDate = todayLocal(), dagen = 7,
  plan = null } = {}) {
  const p = plan || loadPlan();
  if (!p?.items) {
    return { known: false,
      waarom: 'Het Science2Move-schema is nog niet ingelezen.' };
  }
  const tot = addDays(currentDate, dagen - 1);
  const rij = [];
  for (let i = 0; i < dagen; i++) {
    const datum = addDays(currentDate, i);
    const it = planOp(datum, p);
    rij.push({
      datum,
      dagnaam: NL_DAYS_SHORT[dayOfWeek(datum)],
      isVandaag: datum === currentDate,
      plan: it,
    });
  }

  const bron = p.bronperiode || {};
  const voorStart = currentDate < (bron.van || '');
  const naEinde = currentDate > (bron.tot || '9999');

  return {
    known: true,
    dagen: rij,
    bronperiode: bron,
    // Eerlijk over de randen: vóór de startdatum dekt het plan niets en
    // na de einddatum is het uit. Het mag niet stil doorlopen of
    // herhalen. Beide randen komen uit bronperiode, en die is hierboven
    // al meeverschoven, dus ze noemen de datums die voor haar gelden en
    // niet die van het oorspronkelijke blok.
    voorStart,
    naEinde,
    rand: voorStart
      ? `Het schema begint op ${bron.van}. Tot die tijd staat er niets uit `
        + 'Science2Move.'
      : naEinde
        ? `Het schema liep tot ${bron.tot}. Daarna is er geen Science2Move meer; `
          + 'een volgende fase is een eigen keuze en geen automatisch vervolg.'
        : null,
    dagenTotStart: voorStart ? daysBetween(currentDate, bron.van) : null,
    dagenTotEinde: !naEinde && bron.tot ? daysBetween(currentDate, bron.tot) : null,
  };
}

// ── Wat het plan in totaal vraagt ───────────────────────────────
//
// Niet om af te rekenen maar om te kunnen zien waar je in de zestien
// weken zit. Zonder dit is elke dag een losse dag.
export function planVoortgang({ currentDate = todayLocal(), plan = null } = {}) {
  const p = plan || loadPlan();
  if (!p?.items) return { known: false };
  const alle = p.items;
  const gehad = alle.filter(x => x.datum < currentDate);
  const lopen = alle.filter(x => x.soort === 'Run');
  const lopenGehad = gehad.filter(x => x.soort === 'Run');
  const totaalMin = lopen.reduce((s, x) => s + (minuten(x) || 0), 0);
  const gehadMin = lopenGehad.reduce((s, x) => s + (minuten(x) || 0), 0);
  return {
    known: true,
    items: alle.length,
    gehad: gehad.length,
    teGaan: alle.length - gehad.length,
    loopdagen: lopen.length,
    loopdagenGehad: lopenGehad.length,
    loopminuten: totaalMin,
    loopminutenGehad: gehadMin,
    week: gehad.length ? Math.floor(gehad.length / 7) + 1 : 1,
    weken: Math.ceil(alle.length / 7),
  };
}
