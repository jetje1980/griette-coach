// Wat de coach te zien krijgt, en waarom precies dat.
//
// ─────────────────────────────────────────────────────────────────
// WAT DE AUDIT VOND
//
// Van dertig gemeten datavelden bereikten er twaalf de coachprompt niet. Acht
// opslagsleutels werden tijdens het opbouwen van de context nooit gelezen:
// krachtsessies, lichaamsdoelen, foto-observaties, cyclushistorie,
// seizoensfocus, de levendlijst, de overrides en het adaptieve logboek.
//
// Het gevolg was niet dat de coach fout rekende, maar dat hij hele domeinen
// niet kende. Over kracht kon hij niets zeggen omdat er niets over kracht in
// stond. Dat leest van buiten als een coach die kracht onbelangrijk vindt.
//
// Dit bestand is de enige plek waar context wordt samengesteld. Eén builder,
// zodat "wat weet de coach" één antwoord heeft in plaats van vier (§9).
//
// ─────────────────────────────────────────────────────────────────
// DRIE REGELS
//
// 1. Alles komt uit de tijdlijn. Geen tweede leespad, dus geen bron die stil
//    achterloopt na een correctie of backfill (§6, §43).
//
// 2. Onbekend is een waarde. Waar niets is ingevuld staat dat er, met zoveel
//    woorden. Afwezigheid van data mag nooit als groen gelezen worden (§44).
//
// 3. Samenvatten mag, weglaten niet. De coach krijgt trends in plaats van
//    duizend regels, maar krijgt er altijd bij te horen dát er historie is en
//    hoeveel (§10).
// ─────────────────────────────────────────────────────────────────

import { todayLocal, addDays } from './datetime';
import {
  timeline, series, latest, rollingMean, trend, completeness, DOMAIN,
} from './timeline';
import {
  classifyChange, recompositionSignal, personalBandwidth,
  hormonalPattern, comparableCycleDays, activeMilestone, reviewDue, CHANGE,
} from './bodyReview';
import { convergentFindings, loadAnalyses } from './photoAnalysis';
import { weeklyLimiter, LIMITER_NL } from './limiter';
import { longCovidRisk, attributeSymptoms, peseState } from './pese';
import { cycleIntelligence, PATTERN_CONFIDENCE } from './cyclePatterns';
import { trainingBalance, progressionProposal, compositionGuard, RISK } from './progression';
import { coachDecision, decisionAsText } from './decision';
import { economyReading } from './economyReading';
import { economyAnalysis, analysisAsText } from './economyAnalysis';
import { intensityDistribution, distributionReading, distributionAsText }
  from './intensityDistribution';
import { challengeAsText } from './challenge75';
import { sessionContextFor, contextLines } from './sessionContext';
import { earlyWarnings, continuityTrend } from './runningHistory';

// Alle daglogs uit de opslag, in de vorm { datum: log }.
function daglogsUitOpslag(asOf) {
  const uit = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('gc_log_')) continue;
      const l = lees(k, null);
      if (l?.date && l.date <= asOf) uit[l.date] = l;
    }
  } catch { /* opslag niet beschikbaar */ }
  return uit;
}

function lees(key, terug) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    return v ?? terug;
  } catch { return terug; }
}

const rond = (x, n = 1) => (x == null ? null : +Number(x).toFixed(n));

// ── De context ──────────────────────────────────────────────────
export function buildCoachContext({ asOf = todayLocal(), horizon = 120, logs = null } = {}) {
  const sinds = addDays(asOf, -horizon);
  const alles = timeline({ asOf });
  // De responslaag leest daglogs per datum. Waar de aanroeper ze niet
  // meegeeft, worden ze uit de opslag gehaald — dezelfde bron, alleen een
  // andere vorm dan de tijdlijn.
  const daglogs = logs || daglogsUitOpslag(asOf);

  return {
    asOf,
    // De 75-dagenuitdaging als tekstblok. Null zolang zij niet gestart is;
    // dan staat er niets over in de prompt in plaats van een leeg kopje.
    challenge: (() => {
      try { return challengeAsText({ currentDate: asOf }); } catch { return null; }
    })(),
    body: bodyContext(asOf),
    training: trainingContext(asOf),
    strength: strengthContext(asOf),
    recovery: recoveryContext(asOf),
    cycle: cycleContext(asOf),
    goals: goalContext(asOf),
    context: overigContext(asOf),
    // De longitudinale laag. Dit is het verschil tussen een coach die weet
    // hoe je er vandaag bij zit en een coach die weet wat er over weken aan
    // het gebeuren is — en het is de laag waardoor veranderde historie tot
    // een ander advies leidt in plaats van tot dezelfde tekst.
    longitudinal: longitudinalContext(asOf),
    // Fase 2B: de cyclus die geleerd wordt in plaats van aangenomen, de
    // Long-COVID-laag die met de actuele respons meebeweegt, en de vraag of
    // er te veel of juist te weinig gevraagd wordt.
    cycleIntelligence: cycleIntelligence({ asOf }),
    risk: longCovidRisk({ logs: daglogs, currentDate: asOf }),
    attribution: attributeSymptoms({ logs: daglogs, currentDate: asOf }),
    limiter: weeklyLimiter({ logs: daglogs, currentDate: asOf }),
    balance: trainingBalance({ logs: daglogs, currentDate: asOf }),
    progression: progressionProposal({ logs: daglogs, currentDate: asOf }),
    guard: compositionGuard({ logs: daglogs, currentDate: asOf }),
    // Het besluit als object. Fase 2C: de coach krijgt eerst een
    // gestructureerd besluit en schrijft daar de mensentaal omheen, zodat
    // de tekst niet iets anders kan beweren dan wat er berekend is.
    decision: coachDecision({ logs: daglogs, currentDate: asOf }),
    completeness: completeness({ asOf }),
    // Zodat de coach wéét dat er historie is, ook als hij hem niet meekrijgt.
    history: {
      firstObservation: alles.length ? alles[0].observedAt : null,
      totalObservations: alles.length,
      window: { from: sinds, to: asOf },
      note: alles.length
        ? `Er zijn ${alles.length} waarnemingen vanaf ${alles[0].observedAt}. Vraag om oudere context als dat nodig is.`
        : 'Nog geen waarnemingen.',
    },
  };
}

// ── De lange lijn ───────────────────────────────────────────────
// Vijf vragen die alleen over weken te beantwoorden zijn:
//   wat beperkt me nu · is deze verandering echt · verlies ik weefsel of vet ·
//   herhaalt dit zich met mijn cyclus · loopt er een doel en is het toe aan
//   herziening.
//
// Elk antwoord draagt zijn eigen zekerheid mee. Waar de data te dun is staat
// er wat er nog nodig is, niet een voorzichtig geformuleerde gok.
function longitudinalContext(asOf) {
  const verandering = {};
  for (const m of ['weight', 'waist', 'navel']) {
    verandering[m] = classifyChange(m, { asOf });
  }
  const doel = activeMilestone({ asOf });
  const analyses = loadAnalyses().filter(a => a.to <= asOf);

  return {
    change: verandering,
    bandwidth: {
      weight: personalBandwidth('weight', { asOf }),
      waist: personalBandwidth('waist', { asOf }),
    },
    recomposition: recompositionSignal({ asOf }),
    hormonalPattern: {
      weight: hormonalPattern('weight', { asOf }),
    },
    sameCycleDay: {
      weight: comparableCycleDays('weight', { asOf }),
    },
    milestone: doel,
    review: reviewDue({ asOf }),
    photoVision: {
      count: analyses.filter(a => a.method === 'visual').length,
      last: analyses.find(a => a.method === 'visual') || null,
      convergent: convergentFindings({ asOf }),
    },
  };
}

// ── Lichaam ─────────────────────────────────────────────────────
function bodyContext(asOf) {
  const gew = latest('weight', { asOf });
  const taille = latest('waist', { asOf });
  const navel = latest('navel', { asOf });

  return {
    weight: {
      last: gew?.value ?? null,
      lastDate: gew?.observedAt ?? null,
      mean7: rollingMean('weight', 7, { asOf }),
      mean28: rollingMean('weight', 28, { asOf }),
      trend28: trend('weight', 28, { asOf }),
      // Het 7-daags gemiddelde is de maat, niet de losse weging. Dat staat
      // hier expliciet omdat de coach anders op ruis reageert (§3).
      note: 'Beoordeel gewicht op het 7-daags gemiddelde, niet op één weging.',
    },
    waist: maatBlok('waist', asOf, taille),
    navel: maatBlok('navel', asOf, navel),
    hip: maatBlok('hip', asOf, latest('hip', { asOf })),
    chest: maatBlok('chest', asOf, latest('chest', { asOf })),
    arm: maatBlok('arm', asOf, latest('arm', { asOf })),
    thigh: maatBlok('thigh', asOf, latest('thigh', { asOf })),
    photos: fotoBlok(asOf),
  };
}

function maatBlok(metric, asOf, laatste) {
  if (!laatste) {
    return { last: null, known: false,
      note: `Nog geen ${metric === 'navel' ? 'navelomtrek' : metric} gemeten.` };
  }
  // Het voorbehoud hangt aan de oudste meting, niet aan de nieuwste — en juist
  // die oude punten dragen de trend. Een trend die begint bij een waarde
  // waarvan niemand meer weet waar hij gemeten is, hoort dat te zeggen.
  const alle = series(metric, { asOf });
  const onzeker = alle.find(o => o.meta?.note);

  return {
    last: laatste.value,
    lastDate: laatste.observedAt,
    known: true,
    trend28: trend(metric, 28, { asOf }),
    trend84: trend(metric, 84, { asOf }),
    certainty: laatste.certainty,
    caveat: onzeker
      ? `${onzeker.meta.note} (${onzeker.observedAt}: ${onzeker.value} cm)`
      : null,
  };
}

function fotoBlok(asOf) {
  const foto = series('photo_observation', { asOf });
  if (!foto.length) {
    return { count: 0, known: false,
      note: 'Nog geen progressiefoto-observaties vastgelegd.' };
  }
  const laatste = foto[foto.length - 1];
  return {
    count: foto.length,
    known: true,
    lastDate: laatste.observedAt,
    lastFields: laatste.meta?.fields || [],
    lastNote: typeof laatste.value === 'string' ? laatste.value : null,
    // Foto's zijn kwalitatief. Dit staat erbij zodat er geen percentages uit
    // gefantaseerd worden (§14).
    instruction: 'Beoordeel foto\'s kwalitatief: silhouet, taille, buikprofiel, tonus. Nooit een vetpercentage of aantal kilo\'s vet uit een foto afleiden.',
  };
}

// ── Hardlopen ───────────────────────────────────────────────────
function trainingContext(asOf) {
  const runs = timeline({ asOf, domains: DOMAIN.TRAINING })
    .filter(o => o.meta?.workoutId)
    // Dit is het hardloopblok: kracht en zwemmen uit Strava horen hier niet.
    .filter(o => ['run', 'walk'].includes(o.meta?.activityType || 'run'));
  const perSessie = new Map();
  for (const o of runs) {
    const id = o.meta.workoutId;
    if (!perSessie.has(id)) {
      perSessie.set(id, { id, date: o.observedAt, type: o.meta.activityType });
    }
    perSessie.get(id)[o.metric] = o.value;
  }
  const sessies = [...perSessie.values()].sort((a, b) => a.date.localeCompare(b.date));
  const laatste3 = sessies.slice(-3);

  const dagen = series('run_done', { asOf, since: addDays(asOf, -27) }).length;

  // De omstandigheden per sessie. Zonder cyclusdag, slaap, ondergrond en haar
  // eigen opmerking is "trager bij dezelfde hartslag" een getal zonder
  // betekenis — en ging de coach er toch iets over zeggen.
  const logs = daglogsUitOpslag(asOf);
  const duur = continuityTrend(earlyWarnings({ logs, currentDate: asOf }).rows || []);
  const lezing = economyReading({ logs, currentDate: asOf,
    continuityGrowing: duur.growing, continuityFrom: duur.fromMin, continuityTo: duur.toMin });

  return {
    sessionCount: sessies.length,
    last3: laatste3.map(s => {
      const ctx = sessionContextFor(s.date, { logs, asOf });
      return {
        date: s.date, distanceKm: s.distance ?? null, durationMin: s.duration ?? null,
        avgHr: s.avg_hr ?? null, maxHr: s.max_hr ?? null, rpe: s.rpe ?? null,
        legs: s.legs ?? null, couldDoMore: s.could_do_more ?? null,
        cycleDay: ctx.cycleDay, contextLines: contextLines(ctx), ownNote: ctx.note,
      };
    }),
    economy: lezing.available ? {
      level: lezing.level, label: lezing.label, detail: lezing.detail,
      question: lezing.vraag || null,
      confounders: (lezing.confounders?.items || []).map(c => c.tekst),
      ownReadings: (lezing.confounders?.notes || []).map(n => `${n.date}: "${n.note}"`),
    } : { level: 'geen', note: lezing.note || 'nog geen economievergelijking mogelijk' },
    // De volledige weging: meting, vorm van de sessies, omstandigheden, haar
    // eigen lezing, en het advies dat daaruit volgt. Zonder dit gaf het model
    // advies over een getal in plaats van over een situatie.
    economyAnalysis: (() => {
      try { return economyAnalysis({ logs, currentDate: asOf }); } catch { return null; }
    })(),
    // De intensiteitsverdeling: welk deel van de loopminuten onder VT1 lag.
    // Voor duuropbouw de eerste maat, en hij ontbrak volledig.
    distribution: (() => {
      try { return intensityDistribution({ currentDate: asOf }); } catch { return null; }
    })(),
    get distributionReading() {
      try { return distributionReading(this.distribution); } catch { return null; }
    },
    runDays28: dagen,
    // Zwemmen en fietsen zijn ook belasting, ook al zijn ze geen looptraining.
    swimMin28: series('swim_duration', { asOf, since: addDays(asOf, -27) })
      .reduce((a, o) => a + (o.value || 0), 0),
    bikeMin28: series('bike_duration', { asOf, since: addDays(asOf, -27) })
      .reduce((a, o) => a + (o.value || 0), 0),
    known: sessies.length > 0,
    note: sessies.length ? null : 'Nog geen geregistreerde loopsessies.',
  };
}

// ── Kracht ──────────────────────────────────────────────────────
// Dit hele blok ontbrak. gc_strength_sessions werd nooit gelezen bij het
// opbouwen van de context, dus over kracht kon de coach niets zeggen.
function strengthContext(asOf) {
  const volume = series('strength_volume', { asOf });
  const lifts = series('strength_lift', { asOf });

  if (!volume.length && !lifts.length) {
    return { known: false, sessions: 0,
      note: 'Geen krachtdata beschikbaar. Dat is iets anders dan geen kracht getraind.' };
  }

  const laatste28 = volume.filter(o => o.observedAt >= addDays(asOf, -27));
  const perOefening = new Map();
  for (const l of lifts) {
    if (!l.meta?.exercise || l.value == null) continue;
    const k = l.meta.exercise;
    const vorige = perOefening.get(k);
    if (!vorige || l.observedAt >= vorige.date) {
      perOefening.set(k, { date: l.observedAt, weight: l.value,
        sets: l.meta.sets, reps: l.meta.reps });
    }
  }

  // De lessen: duur, RPE en weerstand. Negen van haar elf sessies zijn
  // lessen zonder oefeningenlijst; die leverden hiervoor alleen een volume
  // van nul op en waren dus niet te onderscheiden van niets gedaan.
  const lessen = series('strength_duration', { asOf })
    .filter(o => o.observedAt >= addDays(asOf, -27));
  const rpes = series('strength_rpe', { asOf })
    .filter(o => o.observedAt >= addDays(asOf, -27));
  const gedaan = series('strength_done', { asOf })
    .filter(o => o.observedAt >= addDays(asOf, -27));

  return {
    known: true,
    sessions: volume.length,
    // Op strength_done en niet op het volume: een les met alleen
    // lichaamsgewicht heeft volume nul en bestond zo niet.
    sessions28: Math.max(laatste28.length, gedaan.length),
    perWeek28: rond(Math.max(laatste28.length, gedaan.length) / 4, 1),
    volumeTrend28: trend('strength_volume', 28, { asOf }),
    classMinutes28: lessen.reduce((a, o) => a + (o.value || 0), 0),
    classSessions28: lessen.length,
    avgClassRpe28: rpes.length
      ? rond(rpes.reduce((a, o) => a + o.value, 0) / rpes.length, 1) : null,
    lastClass: lessen.length ? lessen[lessen.length - 1] : null,
    lastSession: gedaan.length ? gedaan[gedaan.length - 1].observedAt
      : (volume.length ? volume[volume.length - 1].observedAt : null),
    topLifts: [...perOefening.entries()].slice(0, 8)
      .map(([naam, v]) => ({ exercise: naam, weight: v.weight, sets: v.sets, reps: v.reps, date: v.date })),
    note: laatste28.length >= 8
      ? 'Twee of meer krachtprikkels per week — dat is het doel.'
      : `${laatste28.length} krachtsessies in vier weken; het doel is 2–3 per week.`,
  };
}

// ── Herstel ─────────────────────────────────────────────────────
function recoveryContext(asOf) {
  const pem = series('symptom_pem', { asOf, since: addDays(asOf, -83) });
  const laatstePem = pem.length ? pem[pem.length - 1].observedAt : null;

  return {
    sleep: {
      mean7: rollingMean('sleep_hours', 7, { asOf }),
      quality7: rollingMean('sleep_quality', 7, { asOf }),
      trend28: trend('sleep_hours', 28, { asOf }),
    },
    hrRest: {
      last: latest('hr_rest', { asOf })?.value ?? null,
      mean7: rollingMean('hr_rest', 7, { asOf }),
      trend28: trend('hr_rest', 28, { asOf }),
    },
    // HRV naast de rusthartslag: twee metingen van hetzelfde systeem.
    // Samen gelezen zeggen ze meer dan elk apart — wijzen ze dezelfde
    // kant op, dan is het beeld eenduidig.
    hrv: {
      last: latest('hrv', { asOf })?.value ?? null,
      mean7: rollingMean('hrv', 7, { asOf }),
      trend28: trend('hrv', 28, { asOf }),
    },
    energy: { mean7: rollingMean('energy', 7, { asOf }) },
    steps7: rollingMean('steps', 7, { asOf }),
    pem: {
      lastDate: laatstePem,
      count84: pem.length,
      freeWeeks: laatstePem
        ? Math.floor((new Date(asOf) - new Date(laatstePem)) / (7 * 86400000))
        : null,
      // De kernregel uit §29: geschiedenis is een risicofactor, geen
      // permanente rem. Wat telt is de respons van nú.
      instruction: 'Long COVID is een historische en dynamische risicofactor, geen permanente primaire limiter. De 24–48u-respons op de laatste sessies bepaalt hoeveel bescherming nodig is.',
    },
  };
}

// ── Cyclus en perimenopauze ─────────────────────────────────────
function cycleContext(asOf) {
  // Dezelfde start kan uit twee bronnen komen — de daglog en de
  // cyclushistorie. Ontdubbelen op datum, anders ontstaat er een cyclus van
  // nul dagen tussen twee registraties van hetzelfde moment.
  const startObs = series('menstruation_start', { asOf });
  const perDatum = new Map();
  for (const o of startObs) {
    const bestaand = perDatum.get(o.observedAt);
    // De registratie mét lengte wint: die draagt meer informatie.
    if (!bestaand || (o.meta?.cycleLength != null && bestaand.meta?.cycleLength == null)) {
      perDatum.set(o.observedAt, o);
    }
  }
  const uniek = [...perDatum.values()].sort((a, b) => a.observedAt.localeCompare(b.observedAt));
  const starts = uniek.map(o => o.observedAt);
  const laatste = starts.length ? starts[starts.length - 1] : null;
  const dag = laatste
    ? Math.floor((new Date(asOf) - new Date(laatste)) / 86400000) + 1 : null;

  // Cycluslengtes uit de werkelijke starts, niet uit een aanname van 28 dagen.
  const lengtes = [];
  for (let i = 1; i < starts.length; i++) {
    lengtes.push(Math.round((new Date(starts[i]) - new Date(starts[i - 1])) / 86400000));
  }
  // Staat er een lengte bij een geregistreerde start, dan telt die mee. Met
  // één start zijn er nog geen intervallen om zelf te rekenen, en dan is haar
  // eigen opgave het enige wat er is.
  const gemeld = uniek.map(o => o.meta?.cycleLength).filter(n => typeof n === 'number');
  const bron = lengtes.length ? lengtes : gemeld;
  const gemiddeld = bron.length
    ? Math.round(bron.reduce((a, b) => a + b, 0) / bron.length) : null;
  const spreiding = lengtes.length >= 2
    ? Math.max(...lengtes) - Math.min(...lengtes) : null;

  const signaal = (m) => {
    const s = series(m, { asOf, since: addDays(asOf, -13) });
    return s.length ? s[s.length - 1].value : null;
  };

  return {
    known: !!laatste,
    lastPeriodStart: laatste,
    cycleDay: dag,
    observedLengths: lengtes.length ? lengtes : gemeld,
    meanLength: gemiddeld,
    spread: spreiding,
    // Geen fase-etiket zonder onderbouwing. Bij perimenopauze is een cyclus
    // vaak onregelmatig, en dan is "dag 21 dus luteaal" een verzinsel (§24).
    phase: fase(dag, gemiddeld, spreiding),
    signals: {
      bloating: signaal('bloating'),
      puffiness: signaal('puffiness'),
      breastTenderness: signaal('breast_tenderness'),
      cravings: signaal('cravings'),
      hotFlashes: signaal('hot_flashes'),
      nightSweats: signaal('night_sweats'),
      heavyLegs: signaal('heavy_legs'),
      mood: signaal('mood'),
    },
    instruction: laatste
      ? 'Gebruik cyclus als contextmodifier, nooit als diagnose. Hormonale schommeling is geen vettoename en geen Long-COVID-terugval.'
      : 'Geen cyclusdata bekend. Benoem dat als onbekend in plaats van het weg te laten.',
  };
}

function fase(dag, gemiddeld, spreiding) {
  if (dag == null) return { label: 'onbekend', certainty: 'geen data' };
  if (dag <= 5) return { label: 'menstruatie', certainty: 'hoog' };
  // Zonder een stabiele cycluslengte is elke fase-uitspraak een gok.
  if (gemiddeld == null || (spreiding != null && spreiding > 7)) {
    return { label: 'onbekend', certainty: 'laag',
      why: spreiding != null && spreiding > 7
        ? `Je cycluslengte varieert ${spreiding} dagen; een fase-indeling zou schijnzekerheid zijn.`
        : 'Te weinig menstruatiedata om een fase te bepalen.' };
  }
  if (dag < gemiddeld * 0.45) return { label: 'folliculair', certainty: 'matig' };
  if (dag < gemiddeld * 0.6) return { label: 'rond ovulatie', certainty: 'laag' };
  return { label: 'luteaal', certainty: 'matig' };
}

// ── Doelen ──────────────────────────────────────────────────────
function goalContext(asOf) {
  const body = lees('gc_goals', []).filter(g => g?.enabled !== false);
  const races = lees('gc_race_goals', []).filter(g => g?.enabled !== false);
  const gew = rollingMean('weight', 7, { asOf });

  return {
    body: body.map(g => ({
      id: g.id, name: g.name || g.metric, domain: g.domain || null,
      metric: g.metric || null, target: g.target_value ?? null,
      targetDate: g.target_date || null,
    })),
    races: races.map(g => ({
      id: g.id, name: g.name, distanceKm: g.distanceKm,
      targetTimeSec: g.targetTimeSec ?? null, date: g.date,
    })),
    weightMilestone: gewichtsMijlpaal(gew),
    focus: lees('gc_executive_focus', null),
  };
}

// 55 kg is een beslismoment, geen tussenstation. En 50 kg wordt nooit vanzelf
// het volgende doel (§20).
function gewichtsMijlpaal(mean7) {
  if (mean7 == null) return { known: false, note: 'Nog geen 7-daags gewichtsgemiddelde.' };
  if (mean7 <= 55.5) {
    return {
      known: true, current: mean7, milestone: 55,
      state: 'EVALUATIEPUNT',
      instruction: 'Het 7-daags gemiddelde nadert 55 kg. Dat is een expliciet evaluatiemoment: beoordeel eerst lichaam, prestatie en herstel samen, en adviseer daarna stabiliseren, rustig door naar 52–53 kg, of stoppen met afvallen. Activeer 50 kg nooit automatisch.',
    };
  }
  return {
    known: true, current: mean7, milestone: 55,
    toGo: rond(mean7 - 55, 1),
    state: 'ONDERWEG',
    instruction: 'Streeftempo is 0,2–0,3 kg per week. Stilstand met kleinere taille, betere foto\'s of stijgende kracht telt als recompositie en is geen mislukking.',
  };
}

// ── Overige context ─────────────────────────────────────────────
function overigContext(asOf) {
  const laat = (m) => {
    const s = series(m, { asOf, since: addDays(asOf, -6) });
    return s.length ? s[s.length - 1].value : null;
  };
  const notities = series('notes', { asOf, since: addDays(asOf, -13) })
    .map(o => `${o.observedAt}: ${o.value}`).slice(-5);

  return {
    stressRecent: laat('stress_high'),
    alcoholRecent: laat('alcohol'),
    notes: notities,
    overrides: series('user_override', { asOf, since: addDays(asOf, -83) })
      .map(o => ({ date: o.observedAt, status: o.value, tegen: o.meta?.coachAdvies || null })),
  };
}

// ── Wat de coach gebruikt, leesbaar ─────────────────────────────
// Dit voedt de "Gebruikte gegevens"-knop (§11). Geen prompt tonen, wel
// traceerbaarheid: welke getallen zaten erin en van wanneer.
export function usedData(ctx) {
  const r = [];
  const push = (label, waarde, wanneer = null) => {
    if (waarde === null || waarde === undefined) return;
    r.push({ label, value: String(waarde), when: wanneer });
  };

  push('7-daags gewichtsgemiddelde', ctx.body.weight.mean7 != null ? `${ctx.body.weight.mean7} kg` : null,
    ctx.body.weight.lastDate);
  if (ctx.body.weight.trend28?.available) {
    push('gewichtstrend 4 weken', `${ctx.body.weight.trend28.delta > 0 ? '+' : ''}${ctx.body.weight.trend28.delta} kg`);
  }
  if (ctx.body.waist.known) push('natuurlijke taille', `${ctx.body.waist.last} cm`, ctx.body.waist.lastDate);
  if (ctx.body.navel.known) push('navelomtrek', `${ctx.body.navel.last} cm`, ctx.body.navel.lastDate);
  if (ctx.body.navel.trend28?.available) {
    push('naveltrend 4 weken', `${ctx.body.navel.trend28.delta} cm`);
  }
  push('laatste loopsessies', ctx.training.last3.length
    ? ctx.training.last3.map(s => `${s.date.slice(5)} ${s.distanceKm ?? '?'} km`).join(' · ') : null);
  push('krachtsessies (4 wk)', ctx.strength.known ? `${ctx.strength.sessions28}` : null);
  push('slaap (7 dg gem.)', ctx.recovery.sleep.mean7 != null ? `${ctx.recovery.sleep.mean7} u` : null);
  push('rusthartslag (7 dg gem.)', ctx.recovery.hrRest.mean7 != null ? `${ctx.recovery.hrRest.mean7} bpm` : null);
  push('HRV (7 dg gem.)', ctx.recovery.hrv?.mean7 != null ? `${ctx.recovery.hrv.mean7} ms` : null);
  push('cyclusdag', ctx.cycle.cycleDay);
  push('cyclusfase', ctx.cycle.phase.label !== 'onbekend'
    ? `${ctx.cycle.phase.label} (${ctx.cycle.phase.certainty})` : 'onbekend');
  push('progressiefoto', ctx.body.photos.known ? `${ctx.body.photos.lastDate}` : null);
  push('laatste PEM-signaal', ctx.recovery.pem.lastDate || 'geen in 12 weken');
  // Fase 2B: de laag waar het besluit werkelijk uit volgt.
  if (ctx.limiter) {
    push('beperkende factor deze week',
      `${ctx.limiter.primaryLabel} (zekerheid ${ctx.limiter.confidence})`);
    if (ctx.limiter.secondary) push('daarachter', ctx.limiter.secondaryLabel);
  }
  if (ctx.risk) {
    push('PESE-status', `${ctx.risk.pese} · bescherming ${ctx.risk.protection}`);
    push('laatste PEM-signaal', ctx.risk.history.pemFreeDays != null
      ? `${ctx.risk.history.pemFreeDays} dagen geleden` : 'geen geregistreerd');
  }
  if (ctx.attribution) push('klachten toegeschreven aan', ctx.attribution.attribution);
  if (ctx.cycleIntelligence?.position?.known) {
    const p = ctx.cycleIntelligence.position;
    push('cyclusdag en fase', `dag ${p.day} · ${p.phase} (${p.certainty})`);
  }
  if (ctx.cycleIntelligence?.patterns?.known) {
    push('geleerde cycluspatronen', `${ctx.cycleIntelligence.patterns.patterns.length}`);
  }
  if (ctx.balance) push('belasting tegenover herstel', ctx.balance.risk);
  if (ctx.progression) {
    push('voorgestelde stap', ctx.progression.build
      ? `${ctx.progression.lever} — ${ctx.progression.step}` : 'geen opbouw deze week');
  }
  const lg = ctx.longitudinal;
  if (lg) {
    if (lg.bandwidth.weight.known) {
      push('jouw normale gewichtsschommeling', `±${lg.bandwidth.weight.band} kg (${lg.bandwidth.weight.n} metingen)`);
    }
    push('gewichtsverandering', lg.change.weight.verdict);
    if (lg.recomposition.signal !== 'GEEN_OORDEEL') push('lichaamssamenstelling', lg.recomposition.signal);
    if (lg.sameCycleDay.weight.known) {
      push('vergeleken met dezelfde cyclusdag',
        `${lg.sameCycleDay.weight.delta > 0 ? '+' : ''}${lg.sameCycleDay.weight.delta} kg`,
        `cyclusdag ${lg.sameCycleDay.weight.currentCycleDay}`);
    }
    if (lg.milestone) push('lopend tussendoel', `tot ${lg.milestone.until}`);
    push('visuele fotovergelijkingen', lg.photoVision.count
      ? `${lg.photoVision.count}${lg.photoVision.last ? ` · laatste ${lg.photoVision.last.to} (zekerheid ${lg.photoVision.last.confidence})` : ''}`
      : 'nog geen — er is nog niet werkelijk naar de beelden gekeken');
  }
  push('datadekking', `${Math.round(ctx.completeness.coverage * 100)}% · zekerheid ${ctx.completeness.confidence}`);

  return { items: r, missing: ctx.completeness.missing,
    missingLabels: ctx.completeness.missingLabels || ctx.completeness.missing };
}

// ── Als tekst voor de prompt ────────────────────────────────────
export function contextAsText(ctx) {
  const L = [];
  const zeg = (s) => L.push(s);

  zeg(`PEILDATUM: ${ctx.asOf}`);
  zeg(`DATADEKKING: ${Math.round(ctx.completeness.coverage * 100)}% — zekerheid ${ctx.completeness.confidence}. ${ctx.completeness.note}`);
  zeg('');

  zeg('LICHAAM:');
  const w = ctx.body.weight;
  zeg(`  gewicht laatste: ${w.last ?? 'onbekend'} kg · 7-daags gemiddelde: ${w.mean7 ?? 'onbekend'} · 28-daags: ${w.mean28 ?? 'onbekend'}`);
  if (w.trend28?.available) {
    zeg(`  gewichtstrend 4 weken: ${w.trend28.delta > 0 ? '+' : ''}${w.trend28.delta} kg (${w.trend28.perWeek} kg/week, ${w.trend28.n} metingen)`);
  } else zeg(`  gewichtstrend 4 weken: ${w.trend28?.reason || 'onbekend'}`);
  for (const [naam, blok] of [['natuurlijke taille', ctx.body.waist], ['navelomtrek', ctx.body.navel],
    ['heup', ctx.body.hip], ['borst', ctx.body.chest], ['arm', ctx.body.arm], ['dij', ctx.body.thigh]]) {
    if (!blok.known) { zeg(`  ${naam}: onbekend`); continue; }
    const t = blok.trend28?.available ? ` · 4 weken ${blok.trend28.delta > 0 ? '+' : ''}${blok.trend28.delta} cm` : '';
    zeg(`  ${naam}: ${blok.last} cm (${blok.lastDate})${t}${blok.caveat ? ` — LET OP: ${blok.caveat}` : ''}`);
  }
  zeg(`  progressiefoto's: ${ctx.body.photos.known ? `${ctx.body.photos.count}, laatste ${ctx.body.photos.lastDate}` : 'geen'}`);
  if (ctx.body.photos.lastNote) zeg(`  laatste foto-observatie: ${ctx.body.photos.lastNote}`);
  zeg(`  ${ctx.body.photos.instruction}`);
  zeg('');

  zeg('HARDLOPEN:');
  if (ctx.training.known) {
    for (const s of ctx.training.last3) {
      // Max HR stond wel in de tijdlijn en niet in de prompt. Zonder die
      // waarde kan de coach niet zien of een "rustige" sessie ergens toch
      // door zone C is gegaan — en dat is precies wat je wilt weten.
      zeg(`  ${s.date}: ${s.distanceKm ?? '?'} km · ${s.durationMin ?? '?'} min · HR ${s.avgHr ?? '?'}${s.maxHr != null ? ` (max ${s.maxHr})` : ''} · RPE ${s.rpe ?? '?'}${s.legs ? ` · benen ${s.legs}` : ''}`);
      // De cyclusdag hoort bij de sessie, niet drie secties lager. Tempo bij
      // dezelfde hartslag beweegt mee met de fase, en een analyse die dat
      // niet naast elkaar zet, kan het ook niet meewegen.
      // De cyclusdag en haar eigen lezing krijgen hun eigen regel; die hier
      // nog eens meenemen levert dezelfde zin twee keer op.
      const rest = s.contextLines.filter(r => !/^cyclusdag|^eigen opmerking/.test(r));
      zeg(`    omstandigheden: ${s.cycleDay != null ? `cyclusdag ${s.cycleDay}` : 'cyclusdag onbekend'}` +
        `${rest.length ? ` · ${rest.join(' · ')}` : ''}`);
      if (s.ownNote) zeg(`    HAAR EIGEN LEZING van deze sessie: "${s.ownNote}"`);
    }
    zeg(`  loopdagen laatste 4 weken: ${ctx.training.runDays28}`);
    zeg(`  overige belasting 4 weken: zwemmen ${ctx.training.swimMin28} min · fietsen ${ctx.training.bikeMin28} min`);

    // ── Loopeconomie ───────────────────────────────────────────
    // Eén regel met het niveau, en daarna de hele weging in een eigen
    // sectie. Hier stond alleen die ene regel; daarmee kon het model zien
    // wát er stond maar niet waaróp het rustte, en dus ook geen advies
    // geven dat uit de factoren volgde.
    const E = ctx.training.economy;
    zeg(`  loopeconomie — lezing: ${E.level}${E.label ? ` (${E.label})` : ''}`);
    if (E.detail) zeg(`    ${E.detail}`);
    if (E.note) zeg(`    ${E.note}`);
    if (E.question) zeg(`    openstaande vraag aan haar: ${E.question}`);
    zeg('    REGEL: zeg NOOIT dat haar loopeconomie achteruitgaat op grond van één');
    zeg('    training of een totaalscore. Alleen bij lezing "achteruit" mag dat woord');
    zeg('    vallen. De volledige weging staat in de sectie LOOPECONOMIE — DIEPE');
    zeg('    ANALYSE hieronder; gebruik die en niet dit ene woord.');
  } else zeg(`  ${ctx.training.note}`);
  zeg('');

  // ── Hoe hard ze werkelijk loopt ───────────────────────────────
  // Vóór de economieanalyse, want als de verdeling omgekeerd is, is elke
  // uitspraak over economie een uitspraak over drempeltraining.
  if (ctx.training.distribution) {
    zeg(distributionAsText(ctx.training.distribution, ctx.training.distributionReading));
    zeg('');
  }

  // ── De diepe analyse van de loopeconomie ──────────────────────
  // Direct onder HARDLOPEN, want de uitspraak hangt aan die sessies. Dit is
  // het blok waarin elke kandidaat-verklaring een gewicht heeft gekregen —
  // ook de verklaringen die niet van toepassing bleken, want een factor die
  // stil wordt overgeslagen lijkt achteraf meegewogen.
  if (ctx.training.economyAnalysis) {
    zeg(analysisAsText(ctx.training.economyAnalysis));
    zeg('');
  }

  // ── De dagelijkse uitdaging ───────────────────────────────────
  // Vóór kracht, want dit is wat zij elke dag doet. En met de regels erbij,
  // zodat het model haar niet naar het circuit praat op een dag waarop haar
  // herstelrespons dat niet toelaat.
  if (ctx.challenge) {
    zeg(ctx.challenge);
    zeg('');
  }

  zeg('KRACHT:');
  if (ctx.strength.known) {
    zeg(`  ${ctx.strength.sessions28} sessies in 4 weken (${ctx.strength.perWeek28}/week) · laatste ${ctx.strength.lastSession}`);
    // De lessen apart benoemen: bij een les is de duur de belasting en niet
    // het volume, en zonder deze regel leek zo'n sessie leeg.
    if (ctx.strength.classSessions28) {
      zeg(`  waarvan ${ctx.strength.classSessions28} lessen, samen ${ctx.strength.classMinutes28} min`
        + (ctx.strength.avgClassRpe28 != null ? ` · gemiddelde RPE ${ctx.strength.avgClassRpe28}` : '')
        + '. Bij een les is de duur de belasting, niet het getilde gewicht.');
    }
    if (ctx.strength.volumeTrend28?.available) {
      zeg(`  volumetrend 4 weken: ${ctx.strength.volumeTrend28.delta > 0 ? '+' : ''}${ctx.strength.volumeTrend28.delta} kg`);
    }
    for (const l of ctx.strength.topLifts.slice(0, 5)) {
      zeg(`  ${l.exercise}: ${l.weight ?? '?'} kg ${l.sets ?? '?'}×${l.reps ?? '?'} (${l.date})`);
    }
    zeg(`  ${ctx.strength.note}`);
  } else zeg(`  ${ctx.strength.note}`);
  zeg('');

  zeg('HERSTEL:');
  zeg(`  slaap 7-daags: ${ctx.recovery.sleep.mean7 ?? 'onbekend'} u · kwaliteit ${ctx.recovery.sleep.quality7 ?? 'onbekend'}`);
  zeg(`  rusthartslag 7-daags: ${ctx.recovery.hrRest.mean7 ?? 'onbekend'} bpm`);
  // HRV erbij, met de waarschuwing die erbij hoort: absolute waarden
  // zeggen tussen mensen niets, alleen haar eigen verandering telt.
  zeg(`  HRV 7-daags: ${ctx.recovery.hrv?.mean7 ?? 'onbekend'}`
    + `${ctx.recovery.hrv?.mean7 != null ? ' ms' : ''}`
    + `${ctx.recovery.hrv?.trend28 != null ? ` (28 dg: ${ctx.recovery.hrv.trend28 > 0 ? '+' : ''}${ctx.recovery.hrv.trend28})` : ''}`
    + ' — alleen haar eigen verloop zegt iets, niet de absolute waarde');
  zeg(`  energie 7-daags: ${ctx.recovery.energy.mean7 ?? 'onbekend'}`);
  zeg(`  stappen 7-daags: ${ctx.recovery.steps7 ?? 'onbekend'}`);
  zeg(`  laatste PEM-signaal: ${ctx.recovery.pem.lastDate || 'geen in 12 weken'}${ctx.recovery.pem.freeWeeks != null ? ` (${ctx.recovery.pem.freeWeeks} weken geleden)` : ''}`);
  zeg(`  ${ctx.recovery.pem.instruction}`);
  zeg('');

  zeg('CYCLUS / PERIMENOPAUZE:');
  if (ctx.cycle.known) {
    zeg(`  laatste menstruatiestart: ${ctx.cycle.lastPeriodStart} · cyclusdag ${ctx.cycle.cycleDay}`);
    zeg(`  gemeten cycluslengtes: ${ctx.cycle.observedLengths.join(', ') || 'nog te weinig'}${ctx.cycle.meanLength ? ` · gemiddeld ${ctx.cycle.meanLength}` : ''}`);
    zeg(`  fase: ${ctx.cycle.phase.label} (zekerheid ${ctx.cycle.phase.certainty})${ctx.cycle.phase.why ? ` — ${ctx.cycle.phase.why}` : ''}`);
    const sig = Object.entries(ctx.cycle.signals).filter(([, v]) => v != null && v !== 0);
    zeg(`  signalen: ${sig.length ? sig.map(([k, v]) => `${k} ${v}`).join(', ') : 'geen gemeld'}`);
  } else zeg('  onbekend — geen menstruatiedata vastgelegd');
  zeg(`  ${ctx.cycle.instruction}`);
  zeg('');

  // Het besluit staat vóór alles. Wie eerst de gegevens leest en pas daarna
  // het besluit, gaat onderweg zijn eigen conclusie trekken.
  if (ctx.decision) {
    zeg(decisionAsText(ctx.decision));
    zeg('');
  }

  // ── Wat je deze week beperkt, en waarom precies dat ───────────
  // Deze sectie staat vóór alle andere. Een coach die eerst gewicht en
  // maten leest en dán pas ontdekt dat er een PEM-signaal ligt, heeft de
  // eerste helft van zijn redenering al op de verkeerde grond gebouwd.
  if (ctx.limiter) {
    const L = ctx.limiter;
    zeg('BEPERKENDE FACTOR DEZE WEEK:');
    zeg(`  primair: ${L.primary} — ${L.primaryLabel} (zekerheid ${L.confidence})`);
    if (L.secondary) zeg(`  secundair: ${L.secondary} — ${L.secondaryLabel}`);
    zeg(`  waarom: ${L.explanation}`);
    for (const sig of L.signals) zeg(`    · ${sig}`);
    if (L.secondaryExplanation) zeg(`  over de secundaire: ${L.secondaryExplanation}`);
    if (L.note) zeg(`  ${L.note}`);
    zeg('  Laat je advies van deze ene factor afhangen. Noem niet zeven dingen tegelijk.');
    zeg('');
  }

  // ── Long COVID: dynamisch, niet permanent ─────────────────────
  if (ctx.risk) {
    const R = ctx.risk;
    zeg('POST-EXERTIONELE BELASTBAARHEID:');
    zeg(`  ${R.principle}`);
    zeg(`  PESE-status: ${R.pese} · bescherming: ${R.protection} (zekerheid ${R.confidence})`);
    zeg(`  ${R.reason}`);
    zeg(`  advies vanuit deze laag: ${R.advice}`);
    zeg(`  geschiedenis: ${R.history.redResponsesYear} abnormale responsen in een jaar` +
      `${R.history.lastRedResponse ? `, laatste ${R.history.lastRedResponse}` : ''}` +
      `${R.history.pemFreeDays != null ? ` · laatste PEM-signaal ${R.history.pemFreeDays} dagen geleden` : ' · geen PEM-signaal geregistreerd'}`);
    for (const sig of R.signals) zeg(`    · ${sig}`);
    zeg('');
  }

  // ── Hormonaal of post-exertioneel? ────────────────────────────
  if (ctx.attribution) {
    const A = ctx.attribution;
    zeg('WAAR DE KLACHTEN VANDAAN LIJKEN TE KOMEN:');
    zeg(`  toeschrijving: ${A.attribution}`);
    zeg(`  ${A.explanation}`);
    if (A.shared.length) zeg(`  signalen die bij beide passen: ${A.shared.join(', ')}`);
    if (A.hormonalOnly.length) zeg(`  alleen hormonaal: ${A.hormonalOnly.join(', ')}`);
    zeg(`  vertraagde verslechtering: ${A.delayedWorsening ? 'ja' : 'nee'} · dagelijks functioneren aangetast: ${A.dailyFunctionImpaired ? 'ja' : 'nee'}`);
    if (A.note) zeg(`  ${A.note}`);
    zeg('  Hogere hartslag, slechtere slaap en meer vocht zijn zonder vertraagde verslechtering GEEN Long-COVID-terugval.');

    // Wat zij er zelf van zegt. Dit staat er nadrukkelijk als aparte stem,
    // zodat het model niet doet alsof de afleiding de enige bron is.
    const Z = A.selfReported;
    if (Z?.known) {
      zeg('');
      zeg('  WAT ZIJ ER ZELF VAN ZEGT (haar eigen toeschrijving, deze week):');
      if (Z.causes.length) zeg(`    zij wijst dit toe aan: ${Z.labels.join(', ')}`);
      else if (Z.unsure) zeg('    zij weet het zelf niet — vraag er niet naar door, werk met de data');
      if (Z.movement) {
        zeg(`    wat bewegen vandaag doet: ${Z.movement === 'helpt' ? 'het helpt / lucht op'
          : Z.movement === 'kost' ? 'het kost haar' : 'maakt niet veel uit'}`);
      }
      if (A.selfNote) zeg(`    ${A.selfNote}`);
      if (A.movementNote) zeg(`    ${A.movementNote}`);
      if (A.conflict) {
        zeg(`    LET OP — haar lezing en de data lopen uiteen: ${A.conflict}`);
        zeg('    Benoem dat verschil eerlijk. Overrule haar niet stilzwijgend en negeer de data niet.');
      }
      if (A.derivedAttribution !== A.attribution) {
        zeg(`    (uit de meetwaarden alleen zou hier "${A.derivedAttribution}" staan; haar eigen lezing heeft dat bijgesteld)`);
      }
    } else {
      zeg('  Zij heeft deze week nog niet zelf aangegeven waar de klachten vandaan komen.');
    }
    zeg('  Niet elke moeie dag is Long COVID. Een drukke week, een slechte nacht of');
    zeg('  een hormonale dip vragen om ander advies dan post-exertionele malaise:');
    zeg('  daar helpt rustig bewegen meestal juist, en stilliggen maakt het erger.');
    zeg('  Zeg dus expliciet welke van de twee je denkt dat dit is, en waarom.');
    zeg('');
  }

  // ── De cyclus, geleerd in plaats van aangenomen ───────────────
  if (ctx.cycleIntelligence) {
    const C = ctx.cycleIntelligence;
    zeg('CYCLUS — UIT HAAR EIGEN DATA:');
    zeg(`  ${C.headline}`);
    zeg(`  ${C.regularity.note}`);
    zeg('  Reken NIET met dag 14 als eisprong of dag 21 als luteaal. De fasen hierboven zijn afgeleid van haar werkelijke cycluslengtes.');
    if (C.patterns.known) {
      zeg(`  geleerde patronen (${C.patterns.patterns.length}):`);
      for (const p of C.patterns.patterns.slice(0, 5)) zeg(`    · ${p.note}`);
    } else {
      zeg(`  geleerde patronen: geen. ${C.patterns.note}`);
      zeg('    Doe geen uitspraak over "de luteale fase" die niet uit haar eigen herhaalde data komt.');
    }
    const r = C.ranges;
    const bekend = Object.entries(r).filter(([, v]) => v.known);
    if (bekend.length) {
      zeg('  persoonlijke fluctuatieranges:');
      for (const [, v] of bekend) zeg(`    · ${v.note}`);
    }
    if (C.narrative.known) {
      zeg(`  vergelijking met dezelfde cycluscontext: ${C.narrative.text}`);
    }
    zeg('');
  }

  // ── Te veel of te weinig? ─────────────────────────────────────
  if (ctx.balance) {
    zeg('BELASTING TEGENOVER HERSTEL:');
    zeg(`  richting: ${ctx.balance.risk} (zekerheid ${ctx.balance.confidence})`);
    zeg(`  ${ctx.balance.note}`);
    if (ctx.balance.weeklyMinutes?.length) {
      zeg(`  loopminuten per week (oud → nieuw): ${ctx.balance.weeklyMinutes.join(', ')}`);
    }
    if (ctx.balance.signals) for (const sig of ctx.balance.signals) zeg(`    · ${sig}`);
    if (ctx.balance.missing?.length) {
      zeg(`  ontbrekend voor dit oordeel: ${ctx.balance.missing.join(', ')}`);
    }
    zeg('  Chronisch dezelfde belasting voorschrijven terwijl het herstel ruim meegeeft is geen veiligheid maar ondertraining. Dat is óók een coachfout.');
    zeg('');
  }

  if (ctx.progression) {
    const P = ctx.progression;
    zeg('PROGRESSIEVOORSTEL:');
    if (P.build) {
      zeg(`  hefboom: ${P.lever} — ${P.step}`);
      zeg(`  waarom deze: ${P.why}`);
      if (P.alternatives?.length) {
        zeg(`  alternatieven (NIET tegelijk doen): ${P.alternatives.map(a => `${a.lever} (${a.step})`).join(' · ')}`);
      }
      zeg(`  ${P.rule}`);
    } else {
      zeg(`  geen opbouw deze week: ${P.reason}`);
      zeg(`  ${P.advice}`);
    }
    zeg('');
  }

  if (ctx.guard) {
    zeg('GRENS ROND LICHAAMSCOMPOSITIE:');
    zeg(`  ${ctx.guard.rule}`);
    zeg(`  nooit voorschrijven vanuit een gewichtsdoel: ${ctx.guard.forbidden.map(f => f.label).join(' · ')}`);
    if (ctx.guard.note) zeg(`  ${ctx.guard.note}`);
    zeg('');
  }

  // ── De lange lijn ─────────────────────────────────────────────
  // Deze sectie staat bewust vóór de doelen. Een doel dat je leest zonder te
  // weten wat je op dit moment beperkt, lees je als een opdracht in plaats
  // van als een richting.
  const lg = ctx.longitudinal;
  if (lg) {
    zeg('LANGE LIJN — WAT ER OVER WEKEN GEBEURT:');

    for (const [naam, m] of [['gewicht', 'weight'], ['taille', 'waist'], ['navel', 'navel']]) {
      const c = lg.change[m];
      zeg(`  ${naam}: ${c.verdict} (zekerheid ${c.confidence})`);
      for (const w of c.why) zeg(`    · ${w}`);
    }

    const bw = lg.bandwidth.weight;
    zeg(`  eigen bandbreedte gewicht: ${bw.known ? `±${bw.band} kg over ${bw.n} metingen` : bw.note}`);
    zeg('    Een verschil binnen die bandbreedte is ruis. Behandel het niet als vooruitgang of terugval.');

    if (lg.recomposition.note) zeg(`  lichaamssamenstelling: ${lg.recomposition.signal} — ${lg.recomposition.note}`);

    const hp = lg.hormonalPattern.weight;
    zeg(`  hormonaal patroon in gewicht: ${hp.note}`);
    const sc = lg.sameCycleDay.weight;
    zeg(`  vergelijking met dezelfde cyclusdag: ${sc.note}`);
    zeg('    Vergelijk bij voorkeur met dezelfde hormonale context, niet met vorige week.');

    if (lg.milestone) {
      zeg(`  lopend tussendoel: ${lg.milestone.from} → ${lg.milestone.until}`);
      for (const t of lg.milestone.targets || []) {
        zeg(`    ${t.label}: ${t.from ?? '?'} → ${t.to ?? t.direction ?? '?'}${t.unit ? ' ' + t.unit : ''}`);
      }
    }
    zeg(`  review: ${lg.review.reason}`);

    const pv = lg.photoVision;
    if (pv.count) {
      zeg(`  visuele fotovergelijkingen: ${pv.count} uitgevoerd, laatste ${pv.last?.to} (zekerheid ${pv.last?.confidence})`);
      if (pv.last?.summary) zeg(`    ${pv.last.summary}`);
      zeg(`    ${pv.convergent.note}`);
    } else {
      zeg('  visuele fotovergelijkingen: geen. Er is nog niet werkelijk naar de beelden gekeken.');
      zeg('    Baseer geen uitspraak over zichtbare verandering op opgeslagen tekstobservaties alsof het een vergelijking was.');
    }
    zeg('');
  }

  zeg('DOELEN:');
  for (const g of ctx.goals.body) zeg(`  lichaam: ${g.name}${g.target != null ? ` → ${g.target}` : ''}`);
  for (const g of ctx.goals.races) zeg(`  race: ${g.name} — ${g.distanceKm} km op ${g.date}`);
  if (ctx.goals.focus?.primaryFocus) zeg(`  focus dit seizoen: ${ctx.goals.focus.primaryFocus}`);
  const m = ctx.goals.weightMilestone;
  if (m.known) zeg(`  gewichtsmijlpaal: ${m.state} — ${m.instruction}`);
  zeg('');

  if (ctx.context.notes.length) {
    zeg('NOTITIES:');
    for (const n of ctx.context.notes) zeg(`  ${n}`);
    zeg('');
  }
  if (ctx.context.overrides.length) {
    zeg(`OVERRIDES (bewust tegen het advies in getraind): ${ctx.context.overrides.length} in 12 weken`);
    zeg('');
  }

  // Hoeveel historie is er? Dit stond in de context maar niet in de tekst.
  // Zonder dat getal weet de coach niet of "geen PEM in twaalf weken" op
  // twaalf weken data steunt of op drie dagen.
  if (ctx.history) {
    zeg(`HISTORIE: ${ctx.history.note}`);
    zeg('');
  }

  if (ctx.completeness.missing.length) {
    zeg(`ONBEKEND: ${ctx.completeness.missing.join(', ')}. Behandel dit als ontbrekende data, niet als "geen probleem". Benoem je zekerheid als die hierdoor beperkt is.`);
  }

  return L.join('\n');
}
