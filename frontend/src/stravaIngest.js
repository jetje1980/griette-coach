// Strava-activiteiten doortrekken naar het eigen trainingsmodel.
//
// Tot nu toe schreef de sync alleen naar `workout_imports` op de server.
// Niets las die tabel terug, dus een run die via Strava binnenkwam bestond
// nergens in de app: niet in `gc_workouts`, niet als `run_done`. De
// weekkalender bleef daardoor "Gepland" tonen op een dag waarop je
// aantoonbaar gelopen had.
//
// Deze module leest `workout_imports` rechtstreeks — de tabel heeft RLS op
// `auth.uid() = user_id`, dus de browser ziet uitsluitend eigen rijen — en
// zet elke activiteit om in één WorkoutResult.
//
// Idempotent op twee manieren:
//   1. het id is afgeleid van het Strava-id, dus opnieuw inlezen werkt bij
//      zonder een tweede regel te maken;
//   2. staat er al een handmatige registratie op diezelfde dag, dan wordt
//      die verrijkt in plaats van gedupliceerd — en nooit overschreven waar
//      je zelf iets hebt ingevuld.

import { supabase, getUserId } from './supabase';
import { loadWorkouts, saveWorkout, computePace } from './workouts';
import { segmentsFromStreams, toLaps } from './streamSegments';
import { paceBreakdown } from './pace';
import { store } from './store';
import { todayLocal, addDays, localDayOf } from './datetime';
import { strava } from './integrations';

const RUN_TYPES = new Set(['Run', 'TrailRun', 'VirtualRun']);
const WALK_TYPES = new Set(['Walk', 'Hike']);
// Kracht en zwemmen komen sinds 19 dec mee: zij wilde dat haar
// krachtwerk meetelt in herstel en kracht (krachtBronnen leest het al uit
// gc_workouts). 'Workout' blijft buiten: dat is bij haar een losse
// registratie zonder inhoud (15 min, 's nachts) en geen training.
const STRENGTH_TYPES = new Set(['WeightTraining', 'Crossfit']);
const SWIM_TYPES = new Set(['Swim']);

export function activityKind(type) {
  if (RUN_TYPES.has(type)) return 'run';
  if (WALK_TYPES.has(type)) return 'walk';
  if (STRENGTH_TYPES.has(type)) return 'strength';
  if (SWIM_TYPES.has(type)) return 'swim';
  return 'other';
}

// Ruwe Strava-payload → de velden die de app gebruikt.
// start_date_local draagt een misleidende 'Z' maar is lokale tijd; de eerste
// tien tekens zijn dus rechtstreeks de kalenderdag, zonder omrekening.
export function normalizeActivity(row) {
  const a = row?.payload || {};
  const distM = Number(a.distance) || null;
  const movingS = Number(a.moving_time) || null;
  const local = String(a.start_date_local || a.start_date || '');
  const date = localDayOf(local);
  if (!date) return null;

  const distance = distM ? +(distM / 1000).toFixed(2) : null;
  const duration = movingS ? +(movingS / 60).toFixed(1) : null;

  return {
    externalId: String(row.external_id),
    externalUrl: row.external_url || `https://www.strava.com/activities/${row.external_id}`,
    name: a.name || null,
    stravaType: a.sport_type || a.type || null,
    activityType: activityKind(a.sport_type || a.type),
    date,
    startedAt: local || null,
    distance,
    duration,
    averagePace: computePace(distance, duration),
    averageHR: a.average_heartrate != null ? Math.round(Number(a.average_heartrate)) : null,
    maxHR: a.max_heartrate != null ? Math.round(Number(a.max_heartrate)) : null,
    elevation: a.total_elevation_gain != null ? Number(a.total_elevation_gain) : null,
    cadence: a.average_cadence != null ? Number(a.average_cadence) : null,
    // Ronden en splits komen pas mee na een detail-aanroep; zonder die
    // twee zijn loop- en wandelblokken niet van elkaar te scheiden.
    laps: Array.isArray(a.__laps) ? a.__laps : null,
    splits: Array.isArray(a.__splits) ? a.__splits : null,
  };
}

// Alle geïmporteerde activiteiten van de ingelogde gebruiker.
export async function fetchStravaImports({ sinceDays = 180, limit = 300 } = {}) {
  const userId = await getUserId();
  if (!userId) return { ok: false, reason: 'niet ingelogd', activities: [] };

  const since = addDays(todayLocal(), -sinceDays);
  const { data, error } = await supabase
    .from('workout_imports')
    .select('external_id, external_url, payload')
    .eq('user_id', userId)
    .eq('external_provider', 'strava')
    .order('imported_at', { ascending: false })
    .limit(limit);

  if (error) return { ok: false, reason: error.message, activities: [] };

  const activities = (data || [])
    .map(normalizeActivity)
    .filter(a => a && a.date >= since)
    .sort((a, b) => a.date.localeCompare(b.date));   // oud → nieuw

  return { ok: true, activities };
}

// Welke geplande sessie hoort bij deze run? Eerst wat er al vastligt in de
// daglog, dan wat er voor die dag gepland stond, en anders de eerstvolgende
// sessie in het schema gerekend tot díe datum — zodat inlezen met
// terugwerkende kracht dezelfde nummering oplevert als live registreren.
function resolveSessionNr(date, logs, alreadyAssigned) {
  const log = logs?.[date];
  if (log?.run_session) return Number(log.run_session);

  try {
    const plan = JSON.parse(localStorage.getItem(`gc_day_plan_${date}`) || '{}');
    if (plan.runSession) return Number(plan.runSession);
  } catch { /* geen dagplan */ }

  const doneBefore = [
    ...Object.values(logs || {})
      .filter(l => l.run_done && l.run_session && l.date && l.date < date)
      .map(l => Number(l.run_session)),
    ...alreadyAssigned.filter(x => x.date < date).map(x => x.nr),
  ];
  const highest = doneBefore.length ? Math.max(...doneBefore) : 0;
  // Niet meer afgetopt op de lengte van het oude schema: er is geen laatste
  // sessie meer om tegenaan te lopen. Het nummer is nog slechts een
  // volgnummer voor historie, geen plek in een wachtrij.
  return highest + 1;
}

// Alleen aanvullen wat leeg is; wat jij zelf hebt ingevuld blijft staan.
function fillGaps(existing, incoming, fields) {
  const patch = {};
  for (const f of fields) {
    const cur = existing[f];
    if ((cur == null || cur === '') && incoming[f] != null) patch[f] = incoming[f];
  }
  return patch;
}

const ENRICH_FIELDS = ['distance', 'duration', 'averagePace', 'averageHR',
  'maxHR', 'elevation', 'cadence', 'startedAt', 'laps', 'splits'];

// De hoofdroutine. Levert een verslag terug in plaats van stil te falen,
// zodat de UI kan tonen wat er precies gebeurd is.
export async function ingestStravaWorkouts({ logs = {}, sinceDays = 180 } = {}) {
  const res = await fetchStravaImports({ sinceDays });
  if (!res.ok) return { ok: false, reason: res.reason, added: 0, enriched: 0, skipped: 0, retyped: 0, dates: [] };

  const existing = loadWorkouts();
  const byExternal = new Map(
    existing.filter(w => w.externalId).map(w => [String(w.externalId), w]));

  let added = 0, enriched = 0, skipped = 0, retyped = 0;
  const touched = [];
  const assigned = [];       // sessienummers die we in deze ronde uitdelen
  const demoted = [];        // dagen waarvan een 'run' een wandeling bleek

  for (const act of res.activities) {
    // Alleen wat de coach als training telt; ritjes en losse 'Workout'-
    // registraties laten we met rust. Kracht en zwemmen komen wel mee; de
    // hardlooplogica leest via loadLoopWorkouts en ziet ze niet.
    if (act.activityType === 'other') { skipped++; continue; }

    const already = byExternal.get(act.externalId);
    if (already) {
      // Al bekend. Alleen aanvullen als er velden leeg staan.
      const patch = fillGaps(already, act, ENRICH_FIELDS);
      // Het activiteitstype is een feit van Strava, geen inschatting van ons:
      // een sessie die daar Walk of Hike heet, hoort niet in het hardloop-
      // model thuis. Eerder verkeerd opgeslagen types worden hier alsnog
      // rechtgezet — tenzij jij hem zelf hebt omgezet.
      if (!already.activityTypeUser && already.activityType !== act.activityType) {
        patch.activityType = act.activityType;
        retyped++;
        if (act.activityType !== 'run') demoted.push(act.date);
      }
      if (Object.keys(patch).length) {
        saveWorkout({ ...already, ...patch });
        enriched++;
        touched.push(act.date);
      } else {
        skipped++;
      }
      if (act.activityType === 'run') {
        assigned.push({ date: act.date, nr: Number(already.plannedSessionId) || 0 });
      }
      continue;
    }

    // Handmatige registratie op dezelfde dag en van hetzelfde type?
    // Dan is dat dezelfde training — koppelen, niet verdubbelen.
    const manual = existing.find(w =>
      !w.externalId && w.date === act.date && (w.activityType || 'run') === act.activityType);

    if (manual) {
      const patch = fillGaps(manual, act, ENRICH_FIELDS);
      saveWorkout({
        ...manual, ...patch,
        externalId: act.externalId,
        externalUrl: act.externalUrl,
        source: manual.source === 'manual' ? 'manual+strava' : manual.source,
      });
      byExternal.set(act.externalId, manual);
      enriched++;
      touched.push(act.date);
      if (act.activityType === 'run') {
        assigned.push({ date: act.date, nr: Number(manual.plannedSessionId) || 0 });
      }
      continue;
    }

    const sessionNr = act.activityType === 'run'
      ? resolveSessionNr(act.date, logs, assigned) : null;

    const workout = saveWorkout({
      id: `strava_${act.externalId}`,
      date: act.date,
      activityType: act.activityType,
      source: 'strava',
      externalId: act.externalId,
      externalUrl: act.externalUrl,
      externalName: act.name,
      startedAt: act.startedAt,
      plannedSessionId: sessionNr,
      distance: act.distance,
      duration: act.duration,
      averagePace: act.averagePace,
      averageHR: act.averageHR,
      maxHR: act.maxHR,
      elevation: act.elevation,
      cadence: act.cadence,
      // Meetdata van een horloge, geen AI-extractie: geen bevestiging nodig.
      // Wat er níet in staat is hoe het voelde — RPE, benen en of je meer
      // gekund had blijven leeg tot je ze zelf invult.
      confirmedByUser: true,
      completedAsPlanned: null,
      rpe: null, legs: null, couldDoMore: null,
    });
    byExternal.set(act.externalId, workout);
    added++;
    touched.push(act.date);
    if (act.activityType === 'run') assigned.push({ date: act.date, nr: sessionNr });
  }

  // Daglogs bijwerken: een geregistreerde run betekent run_done op die dag.
  // Zonder deze stap blijft de rest van de coach denken dat er niet gelopen is.
  const logUpdates = [];

  // Andersom ook: was een sessie eerder als run geboekt en blijkt het een
  // wandeling, dan mag run_done die dag niet blijven staan — anders telt een
  // wandeling stilzwijgend mee als hardlooptraining. Alleen als er die dag
  // werkelijk geen run meer over is.
  const runDates = new Set(loadWorkouts()
    .filter(w => w.activityType === 'run' || w.activityType == null).map(w => w.date));
  for (const d of new Set(demoted)) {
    if (runDates.has(d)) continue;
    if (!logs?.[d]?.run_done) continue;
    logUpdates.push({ date: d, run_done: false, run_session: null });
  }
  for (const a of assigned) {
    const log = logs?.[a.date] || {};
    const needsDone = !log.run_done;
    const needsSession = a.nr && Number(log.run_session) !== a.nr;
    if (needsDone || needsSession) {
      logUpdates.push({ date: a.date, run_done: true, ...(a.nr ? { run_session: a.nr } : {}) });
    }
  }
  for (const u of logUpdates) {
    const { date, ...fields } = u;
    try { await store.saveLog(date, fields); } catch { /* lokaal blijft staan */ }
  }

  return {
    ok: true, added, enriched, skipped, retyped,
    logUpdates: logUpdates.length,
    dates: [...new Set(touched)].sort(),
    total: res.activities.length,
  };
}

// ── Ronden en splits lui aanvullen ──────────────────────────────
// De lijst-endpoint van Strava levert geen ronden. Zonder die ronden zijn
// loop- en wandelblokken niet te scheiden, en dan is er geen looptempo —
// alleen een sessietempo dat níet je hardloopsnelheid is.
//
// Daarom halen we ze na: alleen voor recente runs die ze nog missen, en
// hooguit een paar per keer, zodat de Strava-limieten ruim blijven.
export async function enrichRecentSegments({ limit = 3, sinceDays = 21 } = {}) {
  const userId = await getUserId();
  if (!userId) return { ok: false, reason: 'niet ingelogd', enriched: 0 };

  const since = addDays(todayLocal(), -sinceDays);
  const candidates = loadWorkouts().filter(w =>
    w.externalId && w.date >= since &&
    (w.activityType === 'run' || w.activityType == null) &&
    !(w.laps?.length) && !(w.splits?.length));

  if (!candidates.length) return { ok: true, enriched: 0, checked: 0 };

  let enriched = 0;
  const errors = [];
  for (const w of candidates.slice(0, limit)) {
    try {
      const d = await strava.detail(w.externalId);
      if (d?.error) { errors.push(d.error); continue; }
      const laps = Array.isArray(d.laps) ? d.laps : [];
      const splits = Array.isArray(d.splits) ? d.splits : [];
      if (!laps.length && !splits.length) continue;
      saveWorkout({ ...w, laps: laps.length ? laps : null, splits: splits.length ? splits : null });
      enriched++;
    } catch (e) { errors.push(e.message); }
  }
  return { ok: true, enriched, checked: Math.min(limit, candidates.length),
    remaining: Math.max(0, candidates.length - limit), errors };
}

// ── Blokken afleiden uit de streams ─────────────────────────────
// Voor sessies waarbij het horloge géén ronden heeft vastgelegd. Strava
// levert dan alleen kilometersplits, en daar zit lopen en wandelen dóór
// elkaar — het looptempo blijft leeg en de racevoorspelling valt terug op
// sessietempo. De streams bevatten wél per paar seconden de snelheid, de
// hartslag en meestal de cadans, en daaruit zijn de blokken alsnog af te
// leiden zonder dat er onderweg op een knop hoeft te worden gedrukt.
//
// De afgeleide blokken worden als `laps` bewaard met een merkteken, zodat
// altijd zichtbaar blijft dat ze berekend zijn en niet gemeten.
export async function deriveSegmentsFromStreams({ limit = 4, sinceDays = 120 } = {}) {
  const userId = await getUserId();
  if (!userId) return { ok: false, reason: 'niet ingelogd', derived: 0 };

  const since = addDays(todayLocal(), -sinceDays);
  const candidates = loadWorkouts().filter(w => {
    if (!w.externalId || w.date < since) return false;
    if (!(w.activityType === 'run' || w.activityType == null)) return false;
    if (w.streamsChecked) return false;              // niet twee keer proberen
    // Al bruikbare blokken? Dan is er niets af te leiden.
    const b = paceBreakdown(w);
    return b?.splitsOnly === true || !(w.laps?.length);
  });

  if (!candidates.length) return { ok: true, derived: 0, checked: 0 };

  let derived = 0, checked = 0;
  const notes = [];
  for (const w of candidates.slice(0, limit)) {
    checked++;
    try {
      const r = await strava.streams(w.externalId);
      if (!r?.available) {
        // Onthouden dat het niet lukt, anders vragen we het elke keer opnieuw.
        saveWorkout({ ...w, streamsChecked: true,
          streamsNote: r?.reason || 'geen streams beschikbaar' });
        notes.push(`${w.date}: ${r?.reason || 'geen streams'}`);
        continue;
      }
      const seg = segmentsFromStreams(r.streams);
      if (!seg.available) {
        saveWorkout({ ...w, streamsChecked: true, streamsNote: seg.reason,
          // Een doorlopende run is een uitkomst, geen mislukking.
          continuousRun: seg.uniform === true });
        notes.push(`${w.date}: ${seg.reason}`);
        continue;
      }
      const laps = toLaps(seg);
      saveWorkout({ ...w, laps, streamsChecked: true,
        segmentSource: 'streams', streamsNote: seg.note });
      derived++;
      notes.push(`${w.date}: ${seg.note}`);
    } catch (e) {
      notes.push(`${w.date}: ${e.message}`);
    }
  }
  return { ok: true, derived, checked, notes };
}
