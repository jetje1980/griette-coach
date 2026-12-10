// Trainingsfrequentie en rustdagen — de poort vóór elk hardloopadvies.
//
// Uitgangspunt: een goede hersteldag is niet automatisch een hardloopdag.
// Deze module beantwoordt eerst de vraag "mag er vandaag überhaupt
// gelopen worden?" en pas daarna kijkt de rest van de coach naar wélke
// sessie dat zou zijn. Zonder deze poort adviseerde de coach elke groene
// ochtend opnieuw een run, ongeacht hoeveel er die week al gelopen was.
//
// Vijf mogelijke besluiten:
//   RUN_TODAY          hardlopen is vrijgegeven
//   STRENGTH_TODAY     lopen zit op slot, kracht kan wel
//   ACTIVE_RECOVERY    wandelen/mobiliteit — geen trainingsprikkel
//   FULL_REST          niets vandaag
//   WAIT_FOR_RESPONSE  de vertraagde respons van de vorige sessie is nog
//                      niet bekend; wachten is hier de beslissing

import { loadWorkouts, toleranceFor, workoutWasHeavy } from './workouts';
import { exertionalResponse, readSymptoms, RED_FLAG_IDS } from './symptoms';
import { loadStrengthSessions } from './data/strengthSchema';
import { goalTarget } from './goals';
// Alleen de weekgrens komt uit datetime; addDays en daysBetween staan
// hieronder lokaal en blijven zoals ze zijn — ze worden elders uit dit
// bestand geïmporteerd.
import { startOfWeek, loadWeekStart, WEEK_START_LABELS } from './datetime';
import { trendalarmen } from './trendalarm';

// ── Kaders ──────────────────────────────────────────────────────
// Minimaal één volledige niet-loopdag tussen twee runs. Bij long COVID
// verschijnt de rekening pas 24–48u later; twee opeenvolgende loopdagen
// betekent dat de tweede sessie plaatsvindt vóór het oordeel over de
// eerste binnen is.
export const MIN_REST_DAYS_BETWEEN_RUNS = 1;

// Zonder eigen doel: 3 loopdagen per week — het kader van het T1–T35-schema.
export const DEFAULT_RUN_DAYS_PER_WEEK = 3;

// Volume mag met hooguit een tiende per week groeien, en alleen als er
// niets anders tegelijk omhoog gaat.
export const MAX_WEEKLY_VOLUME_GROWTH = 0.10;

// ...maar alleen als de sprong ook in absolute zin iets voorstelt. Onder
// deze grens is het verschil kleiner dan de variatie tussen twee sessies.
export const MIN_MEANINGFUL_GROWTH_MIN = 10;

// ── Datumhulp ───────────────────────────────────────────────────
export function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function daysBetween(fromStr, toStr) {
  const a = new Date(fromStr + 'T12:00:00');
  const b = new Date(toStr + 'T12:00:00');
  return Math.round((b - a) / 86400000);
}

function isRun(w) {
  return w.activityType === 'run' || w.activityType == null;
}

function num(v) {
  const n = parseFloat(v);
  return isNaN(n) ? 0 : n;
}

// ── Belastingsbeeld ─────────────────────────────────────────────
// Alles wat de poort nodig heeft, in één opzoekslag. Dagen zonder
// registratie tellen als rustdagen — dat is de veilige aanname niet, maar
// wel de eerlijke: er is geen bewijs van belasting.
export function trainingLoad(logs, currentDate) {
  const workouts = loadWorkouts().filter(w => w.date && w.date <= currentDate);
  const runs = workouts.filter(isRun);

  const win = (n) => {
    const from = addDays(currentDate, -(n - 1));
    return (arr) => arr.filter(w => w.date >= from && w.date <= currentDate);
  };
  const in7 = win(7), in28 = win(28), in14 = win(14);

  const runs7 = in7(runs);
  const runs28 = in28(runs);
  const runs14 = in14(runs);

  // Belasting van vóór deze week, als vergelijkingsbasis voor groei.
  const prior4wFrom = addDays(currentDate, -34);
  const prior4wTo = addDays(currentDate, -7);
  const priorRuns = runs.filter(w => w.date >= prior4wFrom && w.date <= prior4wTo);
  const priorWeeks = 4;

  const last = runs[0] || null;   // loadWorkouts sorteert nieuw → oud
  const daysSinceLastRun = last ? daysBetween(last.date, currentDate) : null;

  // Uren sinds de laatste run: alleen echt bekend als er een tijdstip is.
  // Anders rekenen we met het middaguur, en zeggen we dat er geschat is.
  const hoursSinceLastRun = (() => {
    if (!last) return null;
    const stamp = last.startedAt || last.startTime || null;
    if (stamp) {
      const h = (new Date(currentDate + 'T12:00:00') - new Date(stamp)) / 3600000;
      return h >= 0 ? Math.round(h) : null;
    }
    return daysSinceLastRun != null ? daysSinceLastRun * 24 : null;
  })();
  const hoursAreEstimated = !(last?.startedAt || last?.startTime);

  const strength = loadStrengthSessions()
    .filter(s => s.date && s.date <= currentDate)
    .sort((a, b) => b.date.localeCompare(a.date));
  const strength7 = strength.filter(s => s.date >= addDays(currentDate, -6));
  const lastStrength = strength[0] || null;
  const daysSinceStrength = lastStrength ? daysBetween(lastStrength.date, currentDate) : null;

  // Loopdagen, niet loopsessies: twee runs op één dag is één belaste dag.
  const runDays = (arr) => new Set(arr.map(w => w.date)).size;
  const weekBegin = startOfWeek(currentDate);

  const sum = (arr, f) => arr.reduce((s, w) => s + f(w), 0);

  // ── Aantal dagen in de afgelopen 7 waarop iets belastends stond ──
  //
  // Hier hoort een keuze en geen reparatie. Haar circuit van acht
  // minuten uit de 75-dagen-challenge staat hier bewust NIET bij, en dat
  // is het enige punt in de app waar die bron niet meetelt.
  //
  // De reden: deze teller dient één regel — zeven dagen achter elkaar
  // belast, dan is een echte rustdag de training. Het circuit is met
  // opzet dagelijks en met opzet klein. Telde het mee, dan zou zij
  // vanaf dag zeven van haar challenge permanent "geen rustdag" hebben
  // en zou de poort haar blijven blokkeren voor acht minuten
  // bandwerk — dat is de regel misbruiken tegen de bedoeling in.
  //
  // Elders telt het circuit wél mee, want daar is de vraag "doe je
  // kracht" en niet "heb je rust gehad". Zie krachtBronnen.js.
  const loadedDays = new Set([
    ...runs7.map(w => w.date),
    ...strength7.map(s => s.date),
    ...Object.values(logs || {})
      .filter(l => l.date >= addDays(currentDate, -6) && l.date <= currentDate &&
        (l.run_done || l.strength_done || l.core_done))
      .map(l => l.date),
  ]);

  return {
    lastRun: last,
    lastRunDate: last?.date || null,
    daysSinceLastRun,
    hoursSinceLastRun,
    hoursAreEstimated,

    runDays7: runDays(runs7),
    runDays14: runDays(runs14),

    // ── De kalenderweek, naast het rollende venster ────────────
    //
    // Twee tellingen die niet door elkaar mogen lopen:
    //
    //   runDays7          rollend venster van zeven dagen. Dit is de maat
    //                     voor belasting: je lichaam weet niet dat het
    //                     zondag is.
    //   runDaysThisWeek   de loopdagen in de week zoals zij hem plant. Dit
    //                     is de maat voor een weekplafond, want een plafond
    //                     per week is een planningsafspraak.
    //
    // Het plafond gebruikte het rollende venster. Daardoor stond op haar
    // eerste trainingsdag — zondag — de teller al op drie en gaf de poort
    // "al 3 loopdagen in 7 dagen", terwijl haar nieuwe week net begon.
    weekStart: weekBegin,
    weekStartLabel: WEEK_START_LABELS[loadWeekStart()],
    runDaysThisWeek: runDays(runs.filter(w => w.date >= weekBegin && w.date <= currentDate)),
    runMinThisWeek: Math.round(sum(runs.filter(w => w.date >= weekBegin && w.date <= currentDate),
      w => num(w.duration))),
    runSessions7: runs7.length,
    runKm7: +sum(runs7, w => num(w.distance)).toFixed(1),
    runMin7: Math.round(sum(runs7, w => num(w.duration))),
    runKm28: +sum(runs28, w => num(w.distance)).toFixed(1),
    runMin28: Math.round(sum(runs28, w => num(w.duration))),

    // Gemiddelde week uit de vier weken vóór deze — de vergelijkingsbasis
    baselineRunMinPerWeek: priorRuns.length
      ? Math.round(sum(priorRuns, w => num(w.duration)) / priorWeeks) : null,
    baselineRunKmPerWeek: priorRuns.length
      ? +(sum(priorRuns, w => num(w.distance)) / priorWeeks).toFixed(1) : null,
    baselineRunDaysPerWeek: priorRuns.length
      ? +(runDays(priorRuns) / priorWeeks).toFixed(1) : null,

    strengthDays7: new Set(strength7.map(s => s.date)).size,
    daysSinceStrength,
    lastStrength,

    restDays7: Math.max(0, 7 - loadedDays.size),
    loadedDays7: loadedDays.size,

    // Zware sessies in de afgelopen week
    heavySessions7: runs7.filter(workoutWasHeavy).length,

    // Hoe zijn de laatste runs verdragen?
    tolerance14: runs14.map(w => ({ date: w.date, verdict: toleranceFor(w, logs) })),
  };
}

// ── Weekplafond ─────────────────────────────────────────────────
export function runDayCeiling() {
  const g = parseFloat(goalTarget('RUN', 'run_days_week', DEFAULT_RUN_DAYS_PER_WEEK));
  return !g || isNaN(g) ? DEFAULT_RUN_DAYS_PER_WEEK : Math.max(1, Math.min(6, g));
}

// ── Mag de frequentie omhoog? ───────────────────────────────────
// Een groene ochtend is nadrukkelijk géén grond om vaker te gaan lopen.
// Verhogen mag alleen na twee volle weken waarin élke sessie goed werd
// verdragen en er geen PEM-signaal was.
export function frequencyVerdict(load, logs, currentDate) {
  const ceiling = runDayCeiling();
  // Het plafond geldt per week zoals zij hem plant, niet per rollend
  // venster. Zie de toelichting bij runDaysThisWeek in trainingLoad().
  const current = load.runDaysThisWeek ?? load.runDays7;
  const blockers = [];

  const poor14 = load.tolerance14.filter(t => t.verdict === 'poor').length;
  const pending14 = load.tolerance14.filter(t => t.verdict === 'pending').length;
  const good14 = load.tolerance14.filter(t => t.verdict === 'good').length;

  const pem14 = Object.values(logs || {}).filter(l =>
    l.date >= addDays(currentDate, -13) && l.date <= currentDate &&
    (l.symptom_pem || l.recovery_check === 'bad' || l.training_recovery === 2)).length;

  if (current >= ceiling) {
    blockers.push(`weekplafond bereikt (${current}/${ceiling} loopdagen deze week, geteld vanaf ${load.weekStartLabel || 'maandag'})`);
  }
  if (poor14 > 0) blockers.push(`${poor14} sessie${poor14 > 1 ? 's' : ''} slecht verdragen in 14 dagen`);
  if (pem14 > 0) blockers.push(`${pem14} PEM-signaal${pem14 > 1 ? 'en' : ''} in 14 dagen`);
  if (good14 < 4) blockers.push(`nog te weinig goed verdragen sessies (${good14} in 14 dagen, 4 nodig)`);
  if (pending14 > 1) blockers.push(`${pending14} sessies wachten nog op een herstelcheck`);

  return {
    current, ceiling,
    canRaise: blockers.length === 0 && current < ceiling,
    blockers,
    why: blockers.length === 0
      ? 'Twee weken schone tolerantie zonder PEM — een extra loopdag is verdedigbaar.'
      : `Frequentie blijft op ${Math.min(current || ceiling, ceiling)} loopdagen: ${blockers[0]}.`,
  };
}

// ── Eén knop tegelijk ───────────────────────────────────────────
// Frequentie, volume en intensiteit mogen nooit in dezelfde week samen
// omhoog. Volume gaat voor — dat is wat het T-schema doet. Intensiteit
// pas als volume stabiel is, frequentie als laatste.
export function progressionLevers(load, logs, currentDate, freq) {
  const poor14 = load.tolerance14.filter(t => t.verdict === 'poor').length;
  const clean = poor14 === 0 && load.heavySessions7 === 0;

  const volumeHeadroom = load.baselineRunMinPerWeek
    ? load.runMin7 < load.baselineRunMinPerWeek * (1 + MAX_WEEKLY_VOLUME_GROWTH)
    : true;

  const levers = { volume: false, intensity: false, frequency: false };
  let chosen = null, reason;

  if (!clean) {
    reason = poor14 > 0
      ? 'Een slecht verdragen sessie in de afgelopen twee weken — deze week gaat niets omhoog.'
      : 'Een zware sessie deze week — eerst laten landen, niets verhogen.';
  } else if (volumeHeadroom) {
    levers.volume = true; chosen = 'volume';
    reason = load.baselineRunMinPerWeek
      ? `Volume mag deze week naar hooguit ${Math.round(load.baselineRunMinPerWeek * (1 + MAX_WEEKLY_VOLUME_GROWTH))} min (nu ${load.runMin7}).`
      : 'Volume is de knop waar we deze fase aan draaien.';
  } else if (freq.canRaise) {
    levers.frequency = true; chosen = 'frequency';
    reason = 'Volume zit op het weekplafond; een extra loopdag is de volgende stap.';
  } else {
    reason = `Volume zit al op het weekplafond (${load.runMin7} min deze week) en frequentie mag nog niet omhoog — deze week consolideren.`;
  }

  return { levers, chosen, reason, cleanRecord: clean };
}

// ── De poort ────────────────────────────────────────────────────
// coach = het resultaat van computeHeadCoach (decision + adaptiveState).
export function restDayDecision({ log = {}, logs = {}, currentDate, coach = {},
  alarm = undefined }) {
  // ── De trendalarmen: grenzen, geen blokkades ──────────────────
  //
  // Cathelijne's trendalarmen zeggen alle vier iets anders dan "niet
  // lopen". Ze zeggen: minder hard, minder lang, niet in de avond. Dus
  // horen ze niet bij de blockers — dan zou lopen op slot gaan terwijl
  // haar coach juist zegt dat rustig lopen mag — maar bij de grenzen.
  //
  // En ze staan hier, in restDayDecision, omdat dit de plek is waar
  // zowel Vandaag als de racekaart hun poort ophalen. Eén bron: zou ik
  // ze in het Vandaag-scherm zetten, dan staat er morgen een
  // intervalsessie op de racekaart terwijl Vandaag zegt dat intensiteit
  // uit staat. Dat is precies de fout die deze hele herinrichting moest
  // opruimen.
  const grenzen = (() => {
    if (alarm === null) return { geenIntensiteit: false, geenAvond: false,
      minderVolume: false, alarmen: [] };
    try {
      const a = alarm || trendalarmen({ currentDate, logs });
      return {
        geenIntensiteit: !!a.geenIntensiteit,
        geenAvond: !!a.geenAvond,
        minderVolume: !!a.minderVolume,
        naarDeArts: !!a.naarDeArts,
        alarmen: a.alarmen || [],
      };
    } catch {
      return { geenIntensiteit: false, geenAvond: false, minderVolume: false,
        alarmen: [] };
    }
  })();

  const load = trainingLoad(logs, currentDate);
  const freq = frequencyVerdict(load, logs, currentDate);
  const levers = progressionLevers(load, logs, currentDate, freq);

  const blockers = [];   // waarom vandaag geen run
  const released = [];   // wat een run juist vrijgeeft
  let action = 'RUN_TODAY';
  let earliestRunDate = currentDate;
  // ── Nooit eerder vrij dan de strengste blokkade ───────────────
  //
  // Elke tak hieronder zette deze datum met een gewone toewijzing, dus won
  // de laatste tak die toevallig langsliep — niet de blokkade die het
  // langst geldt. Golden er twee tegelijk (bijvoorbeeld "één volle rustdag"
  // tot dinsdag en het weekplafond tot zondag), dan kon er "vrij vanaf
  // dinsdag" staan terwijl lopen tot zondag op slot bleef.
  //
  // Een vooruitblik die te vroeg belooft, is erger dan geen vooruitblik:
  // zij plant erop.
  //
  // En hij onthoudt WELKE blokkade de datum zette. Op haar scherm stond
  // "Gisteren gelopen — minstens één volle rustdag" terwijl de datum twee
  // dagen verderop lag: die kwam van een andere tak (zware sessie zonder
  // herstelcheck). De reden die je leest hoorde niet bij de datum die je
  // leest, en dus kon ze er niets mee. Nu staat erbij welke blokkade
  // bindend is en wat hem opheft — dat is het enige waar ze iets aan heeft.
  let bindend = null;
  const pasVrij = (datum, reden = null, opheffen = null) => {
    if (datum && datum > earliestRunDate) {
      earliestRunDate = datum;
      bindend = { date: datum, reason: reden, unlock: opheffen };
    }
  };

  const decision = coach.decision;
  const lastRun = load.lastRun;
  // De exertionele respons is preciezer dan de oude tolerantie: hij
  // onderscheidt hoofdpijn, diffuse spierpijn en rode vlaggen van gewone
  // spierpijn, en weet dat migraine geen PEM is.
  const lastResponse = lastRun
    ? exertionalResponse({ workoutDate: lastRun.date, logs, currentDate }) : null;
  const lastTol = lastResponse
    ? (lastResponse.status === 'good' ? 'good'
      : ['poor', 'red'].includes(lastResponse.status) ? 'poor' : 'pending')
    : (lastRun ? toleranceFor(lastRun, logs) : null);
  const lastHeavy = lastRun ? workoutWasHeavy(lastRun) : false;

  const symptomCount = [log.symptom_pem, log.symptom_exhaustion, log.symptom_breathless,
    log.symptom_brainfog, log.symptom_pain].filter(Boolean).length;

  // ── 1. Systemische stops ──────────────────────────────────────
  // Alarmsymptomen van vandaag zelf.
  //
  // Deze velden werden alleen gelezen als reactie op een vorige sessie. Wie ze
  // op een dag zonder recente training aanvinkt — borstklachten, neurologische
  // alarmsymptomen, een instortgevoel, koorts, hartkloppingen, koud zweet —
  // kreeg gewoon een looptraining voorgeschreven. Dat is nooit de bedoeling
  // geweest; het viel op toen de override-knop een harde stop nodig had en
  // bleek dat de coach zelf die stop niet had.
  //
  // Ziek of grieperig staat er bewust bij: er is geen apart ziektevakje, en dit
  // is het veld waarin dat terechtkomt.
  const alarmVandaag = readSymptoms(log).signs
    .filter(s => RED_FLAG_IDS.includes(s.id) || s.id === 'malaise');

  if (alarmVandaag.length) {
    action = 'FULL_REST';
    blockers.push(`${alarmVandaag.map(s => s.label.toLowerCase()).join(', ')} vandaag — geen belasting tot dit weg is`);
    pasVrij(addDays(currentDate, 2),
      `${alarmVandaag.map(s => s.label.toLowerCase()).join(', ')} vandaag`,
      'Zodra dit weg is en je een dag schoon bent, schuift deze datum naar voren.');
  } else if (lastResponse?.status === 'red') {
    action = 'FULL_REST';
    blockers.push(`Abnormale respons na je sessie van ${lastRun.date.slice(5)}: ${lastResponse.reason.toLowerCase()}`);
    pasVrij(addDays(currentDate, 3),
      `Abnormale respons na je sessie van ${lastRun.date.slice(5)}`, null);
  } else if (decision === 'RED' || log.symptom_pem || log.training_recovery === 2) {
    action = 'FULL_REST';
    blockers.push(log.symptom_pem || log.training_recovery === 2
      ? 'PEM-signaal vandaag — trainen verlengt de terugslag'
      : 'Coachbesluit staat op rood');
    pasVrij(addDays(currentDate, 2),
      log.symptom_pem || log.training_recovery === 2
        ? 'PEM-signaal vandaag' : 'Coachbesluit staat op rood', null);
  } else if (symptomCount >= 3) {
    action = 'FULL_REST';
    blockers.push(`${symptomCount} actieve symptomen — eerst omlaag, dan pas belasting`);
    pasVrij(addDays(currentDate, 2), `${symptomCount} actieve symptomen vandaag`,
      'Minder dan drie symptomen op een ochtend en deze datum schuift naar voren.');
  }

  // ── 2. Vertraagde respons nog onbekend ────────────────────────
  // Dit is de kern van de PEM-logica: de vorige sessie is pas beoordeeld
  // als het 24–48u-venster is gepasseerd én er iets is ingevuld.
  if (action === 'RUN_TODAY' && lastRun && load.daysSinceLastRun != null) {
    const answered = (() => {
      for (let i = 1; i <= 2; i++) {
        const l = logs?.[addDays(lastRun.date, i)];
        if (l && (l.recovery_check === 'good' || l.recovery_check === 'bad' ||
          l.training_recovery != null || l.energy != null)) return true;
      }
      return false;
    })();

    if (load.daysSinceLastRun === 0) {
      action = 'FULL_REST';
      blockers.push('Vandaag al gelopen — twee loopsessies op één dag doen we niet');
      pasVrij(addDays(currentDate, MIN_REST_DAYS_BETWEEN_RUNS + 1),
        'Vandaag al gelopen', null);
    } else if (lastTol === 'poor') {
      action = 'ACTIVE_RECOVERY';
      blockers.push(lastResponse?.reason
        ? `De run van ${lastRun.date.slice(5)} werd slecht verdragen. ${lastResponse.reason}`
        : `De run van ${lastRun.date.slice(5)} werd slecht verdragen — die telt als te zwaar`);
      pasVrij(addDays(currentDate, 2),
        `De run van ${lastRun.date.slice(5)} werd slecht verdragen`, null);
    } else if (load.daysSinceLastRun < 2 && !answered) {
      action = 'WAIT_FOR_RESPONSE';
      blockers.push(`Nog geen herstelcheck na de run van ${lastRun.date.slice(5)} — het 24–48u-venster is de meetlat, niet je ochtendgevoel`);
      pasVrij(addDays(lastRun.date, MIN_REST_DAYS_BETWEEN_RUNS + 1),
        `Nog geen herstelcheck na de run van ${lastRun.date.slice(5)}`,
        'Vul je herstelcheck in — dan telt de sessie en schuift deze datum naar voren.');
    } else if (load.daysSinceLastRun <= MIN_REST_DAYS_BETWEEN_RUNS) {
      action = lastHeavy ? 'ACTIVE_RECOVERY' : 'STRENGTH_TODAY';
      blockers.push(`Gisteren gelopen — minstens één volle rustdag tussen twee runs`);
      pasVrij(addDays(lastRun.date, MIN_REST_DAYS_BETWEEN_RUNS + 1),
        'Gisteren gelopen — minstens één volle rustdag tussen twee runs', null);
    } else if (lastHeavy && load.daysSinceLastRun < 3 && !answered) {
      action = 'WAIT_FOR_RESPONSE';
      blockers.push('Vorige sessie was zwaar en de respons is nog niet ingevuld');
      pasVrij(addDays(lastRun.date, 3),
        'Vorige sessie was zwaar en je herstelcheck staat nog open',
        'Vul je herstelcheck in. Valt die schoon uit, dan mag je een dag eerder — '
        + 'deze extra dag staat er alleen omdat de respons onbekend is.');
    }
  }

  // ── 3. Weekplafond ────────────────────────────────────────────
  //
  // Per kalenderweek, geteld vanaf de dag waarop zij haar week begint.
  // Hier stond het rollende venster van zeven dagen, en dat betekende dat
  // de eerste run van haar nieuwe week geblokkeerd werd door de runs van
  // de week ervoor. Zo is een weekplafond geen plafond maar een boete op
  // regelmatig lopen.
  // Let op de voorwaarde: deze toets liep alleen als er nog geen andere
  // blokkade was. Dat is precies waarom de vooruitblik te vroeg kon
  // beloven — hield een rustdag lopen vandaag al tegen, dan werd het
  // weekplafond niet eens meer bekeken en stond er "vrij vanaf dinsdag"
  // terwijl de week nog vol zat. Een blokkade die niet wordt geëvalueerd,
  // verdwijnt niet; hij wordt alleen onzichtbaar.
  const weekRunDays = load.runDaysThisWeek ?? load.runDays7;
  if (weekRunDays >= freq.ceiling) {
    if (action === 'RUN_TODAY') {
      action = load.daysSinceStrength == null || load.daysSinceStrength >= 2
        ? 'STRENGTH_TODAY' : 'ACTIVE_RECOVERY';
    }
    blockers.push(`Al ${weekRunDays} loopdagen deze week (vanaf ${load.weekStartLabel || 'maandag'}) — dat is het plafond van ${freq.ceiling}`);
    // Vrij zodra de nieuwe week begint.
    pasVrij(addDays(load.weekStart || currentDate, 7),
      `Al ${weekRunDays} loopdagen deze week — dat is het plafond van ${freq.ceiling}`,
      'De teller begint opnieuw zodra je nieuwe week ingaat.');
  }

  // ── 4. Weekvolume ─────────────────────────────────────────────
  // Ook deze toets loopt altijd, om dezelfde reden als hierboven.
  if (load.baselineRunMinPerWeek) {
    const cap = load.baselineRunMinPerWeek * (1 + MAX_WEEKLY_VOLUME_GROWTH);
    // Een tiende van een klein getal is geen prikkel maar ruis. Bij 21
    // minuten basis is 10% nog geen twee en een halve minuut; daarop de
    // week sluiten zou opbouw onmogelijk maken zonder ook maar iets over
    // belastbaarheid te zeggen. Boven de relatieve grens moet er dus ook
    // een absolute sprong zitten voordat dit een blokkade wordt.
    if (load.runMin7 >= cap && load.runMin7 - load.baselineRunMinPerWeek >= MIN_MEANINGFUL_GROWTH_MIN) {
      if (action === 'RUN_TODAY') action = 'ACTIVE_RECOVERY';
      // "deze week" stond hier, maar dit is het rollende venster van zeven
      // dagen — en dat is voor volume ook de juiste maat. Alleen de naam was
      // fout, en juist die naam maakte het verwarrend op de eerste dag van
      // haar nieuwe week.
      blockers.push(`${load.runMin7} min gelopen in de laatste zeven dagen tegen een basis van ${load.baselineRunMinPerWeek} min per week — meer dan 10% groei`);
      // ── Wanneer is deze blokkade werkelijk voorbij? ───────────
      //
      // Hier stond "over twee dagen". Dat was geen berekening maar een
      // gok, en hij kostte haar precies de dag waar ze om vroeg: na haar
      // loop van vrijdag zei de app "weer vrij vanaf maandag", terwijl de
      // telling op zondag al onder het plafond stond — de zware dag van 1
      // november valt dan uit het venster van zeven dagen. Een vooruitblik
      // die te láát belooft kost een loopdag, en dat is bij vijf weken tot
      // de race geen detail.
      //
      // Het venster rolt, dus de datum is uit te rekenen: loop de komende
      // dagen langs en kijk wanneer het zeven-daagse totaal onder het
      // plafond van díé dag zakt. Zonder nieuwe runs is dat exact; loopt ze
      // tussendoor, dan rekent de poort morgen gewoon opnieuw.
      const alleRuns = loadWorkouts().filter(isRun)
        .filter(w => w.date && w.date <= currentDate);
      const totaalTussen = (van, tot) => alleRuns
        .filter(w => w.date >= van && w.date <= tot)
        .reduce((s, w) => s + num(w.duration), 0);
      let volumeVrij = null;
      for (let i = 1; i <= 28 && !volumeVrij; i++) {
        const d = addDays(currentDate, i);
        const inVenster = totaalTussen(addDays(d, -6), d);
        const eerder = totaalTussen(addDays(d, -34), addDays(d, -7));
        const basis = eerder ? eerder / 4 : null;
        if (!basis || inVenster < basis * (1 + MAX_WEEKLY_VOLUME_GROWTH)
          || inVenster - basis < MIN_MEANINGFUL_GROWTH_MIN) volumeVrij = d;
      }
      pasVrij(volumeVrij || addDays(currentDate, 2),
        `${load.runMin7} min gelopen in de laatste zeven dagen tegen een basis van `
        + `${load.baselineRunMinPerWeek} min per week — meer dan 10% groei`,
        'Deze datum is uitgerekend, niet geschat: dan valt de zware dag uit het '
        + 'venster van zeven dagen en zakt de telling onder het plafond.');
    }
  }

  // ── 5. Stapeling zonder rustdag ───────────────────────────────
  if (action === 'RUN_TODAY' && load.restDays7 === 0) {
    action = 'FULL_REST';
    blockers.push('Zeven dagen achter elkaar belast — een echte rustdag is nu de training');
    pasVrij(addDays(currentDate, 1),
      'Zeven dagen achter elkaar belast — een echte rustdag is nu de training',
      'Eén dag waarop je niets registreert heft dit op.');
  }

  // ── 6. Coachkleur dempt af ────────────────────────────────────
  if (action === 'RUN_TODAY' && decision === 'BLUE') {
    action = 'ACTIVE_RECOVERY';
    blockers.push('Herstelkleur blauw — vandaag geen trainingsprikkel');
    pasVrij(addDays(currentDate, 1), 'Herstelkleur blauw — vandaag geen trainingsprikkel',
      'Een groene of oranje ochtend geeft lopen morgen weer vrij.');
  }
  if (action === 'RUN_TODAY' && log.day_capacity === 'herstel') {
    action = 'ACTIVE_RECOVERY';
    blockers.push('Je hebt vandaag zelf als hersteldag gemarkeerd — dat weegt zwaarder dan het schema');
    pasVrij(addDays(currentDate, 1),
      'Je hebt vandaag zelf als hersteldag gemarkeerd', null);
  }

  // Kracht alleen aanbieden als dat ook echt kan
  if (action === 'STRENGTH_TODAY') {
    if (load.daysSinceStrength != null && load.daysSinceStrength < 2) {
      action = 'ACTIVE_RECOVERY';
      blockers.push('Kracht was er ook al binnen twee dagen');
    } else if (decision === 'BLUE' || decision === 'RED') {
      action = 'ACTIVE_RECOVERY';
    }
  }

  // ── Wat een run vrijgeeft ─────────────────────────────────────
  if (action === 'RUN_TODAY') {
    if (load.daysSinceLastRun == null) released.push('Nog geen eerdere run geregistreerd');
    else released.push(`${load.daysSinceLastRun} dagen sinds je laatste run — genoeg tussenruimte`);
    if (lastTol === 'good') released.push('Vorige sessie goed verdragen in het 24–48u-venster');
    released.push(`${load.runDays7}/${freq.ceiling} loopdagen deze week — nog ruimte`);
    if (decision === 'GREEN') released.push('Ochtendsignalen groen');
    else if (decision === 'AMBER') released.push('Ochtendsignalen gemengd — lopen mag, maar korter');
  } else {
    released.push(`Minstens ${MIN_REST_DAYS_BETWEEN_RUNS} volle rustdag na een run`);
    released.push('Een ingevulde herstelcheck 24–48u na die run, zonder vertraagde klachten');
    released.push(`Onder ${freq.ceiling} loopdagen in de afgelopen 7 dagen`);
    released.push('Geen PEM-signaal en geen blauwe/rode ochtend');
  }

  const META = {
    RUN_TODAY: {
      emoji: '🏃', label: 'Hardlopen vandaag',
      headline: 'Lopen is vrijgegeven.',
      color: '#2A7A4F',
    },
    STRENGTH_TODAY: {
      emoji: '🏋️', label: 'Kracht vandaag',
      headline: 'Geen run, wel kracht — andere prikkel, andere hersteltijd.',
      color: '#7A5AA8',
    },
    ACTIVE_RECOVERY: {
      emoji: '🚶', label: 'Actief herstel',
      headline: 'Bewegen mag, belasten niet. Wandelen of mobiliteit.',
      color: '#2563AB',
    },
    FULL_REST: {
      emoji: '🛌', label: 'Volledige rust',
      headline: 'Vandaag is rust de training.',
      color: '#C4622D',
    },
    WAIT_FOR_RESPONSE: {
      emoji: '⏳', label: 'Wachten op je respons',
      headline: 'Ik wacht op je 24–48u-respons voordat ik de volgende sessie vrijgeef.',
      color: '#B5831A',
    },
  };

  const daysUntilRun = earliestRunDate > currentDate
    ? daysBetween(currentDate, earliestRunDate) : 0;

  return {
    action, ...META[action],
    blockers, released, grenzen,
    earliestRunDate: action === 'RUN_TODAY' ? currentDate : earliestRunDate,
    daysUntilRun,
    // De blokkade die de datum werkelijk zet, en wat hem opheft.
    binding: action === 'RUN_TODAY' ? null : bindend,
    load, frequency: freq, progression: levers,
    // Korte samenvatting voor de compacte kaart op Vandaag
    summary: action === 'RUN_TODAY'
      ? `${load.runDays7 + 1}e loopdag van maximaal ${freq.ceiling} deze week.`
      // De bindende reden, niet de eerste die toevallig in de lijst stond.
      : bindend?.reason || blockers[0] || META[action].headline,
  };
}

// ── Weekkalender: runs én rustdagen naast elkaar ────────────────
// Toont wat er werkelijk gebeurd is, niet wat gepland stond.
export function weekCalendar(logs, currentDate, days = 14) {
  const workouts = loadWorkouts();
  const strength = loadStrengthSessions();
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(currentDate, -i);
    const run = workouts.find(w => w.date === date && isRun(w));
    const str = strength.find(s => s.date === date);
    const l = logs?.[date];
    let type = 'rest';
    if (run) type = 'run';
    else if (str || l?.strength_done) type = 'strength';
    else if (l?.core_done || (l?.training_zone && l.training_zone !== 'rust')) type = 'other';
    out.push({
      date,
      dow: ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'][new Date(date + 'T12:00:00').getDay()],
      type,
      minutes: run ? num(run.duration) : 0,
      km: run ? num(run.distance) : 0,
      tolerance: run ? toleranceFor(run, logs) : null,
      isToday: date === currentDate,
    });
  }
  return out;
}

// Langst verdragen run — de bovengrens die de racevoorspelling gebruikt.
export function longestToleratedRun(logs, currentDate = null) {
  const runs = loadWorkouts().filter(isRun);
  let best = null;
  for (const w of runs) {
    // De datum moet mee: een override telt pas als het 24–48u-venster voorbij
    // is, en zonder deze parameter zou hier de echte systeemdatum gelden.
    if (toleranceFor(w, logs, currentDate) !== 'good') continue;
    if (!best || num(w.distance) > num(best.distance)) best = w;
  }
  return best;
}

// Het aantal sessies waar de coach nog geen oordeel over heeft.
export function pendingResponses(logs, currentDate) {
  return loadWorkouts()
    .filter(w => isRun(w) && w.date <= currentDate && w.date >= addDays(currentDate, -6))
    .filter(w => toleranceFor(w, logs) === 'pending')
    .map(w => ({ date: w.date, sessionNr: w.plannedSessionId || null }));
}

// Hier stond het aantal sessies in het oude weekschema, als was dat het
// aantal trainingen dat een mens doet. De bibliotheek kent geen eindig
// aantal sessies meer: hij kent niveaus, en daar loop je niet doorheen maar
// omhoog. Wat hier overblijft is wat het werkelijk moest zijn — hoeveel
// loopdagen er in een week passen.
export const PLANNED_RUNS_PER_WEEK = 3;
