// De vier trendalarmen: tellen ze op wat haar coach zei op te tellen?
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DEZE SUITE BESTAAT
//
// Dit zijn de enige regels in de app die eindigen met "bel je arts". Een
// alarm dat te vroeg afgaat leert haar het weg te klikken, en een alarm
// dat te laat afgaat heeft geen bestaansrecht. Dus staat hier bij elke
// grens zowel de dag ervoor als de dag erna.
//
// Drie fouten die deze suite afdwingt en die een naïeve optelling wél
// zou maken:
//
//   1. Dagen tellen in plaats van meldingen. Vier dagen griep is één
//      melding, niet vier. Zonder dat verschil gaat alarm 1 af bij elke
//      gewone verkoudheid.
//   2. Een hartslag die oploopt omdat zij harder liep. Dat is geen
//      signaal maar een trainingskeuze. Alleen blokken in dezelfde
//      tempoband mogen meedoen.
//   3. Haar eigen lezing overstemmen. Schreef zij haar hoofdpijn aan
//      migraine of haar cyclus toe, dan is het niet de training. Dat is
//      dezelfde regel als in verdragen.js, en daar viel zij eerder over.

import './_storage-stub.js';
import { trendalarmen, ziekteEpisodes, klachtenNaTraining, slaapWeek,
  easyHartslagPerWeek, slechteNacht, GRENS } from '../../src/trendalarm.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 240)}` : ''}`); }
};
const S = t => console.log(`\n── ${t} ──`);

const addDays = (d, n) => {
  const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10);
};
const TODAY = '2026-12-20';
const id = a => a.map(x => x.id);

// Een loopblok van een paar minuten op een gegeven tempo en hartslag.
const run = (datum, paceMin, hr, minuten = 5) => ({
  id: `w_${datum}_${hr}`, date: datum, activityType: 'run',
  distance: (minuten / paceMin), duration: minuten, averageHR: hr,
  laps: [{ moving_time: minuten * 60,
    distance: (minuten / paceMin) * 1000, average_heartrate: hr }],
});

// ─────────────────────────────────────────────────────────────────
S('1 · Alarm 1: drie meldingen, geen drie dagen');

{
  // Eén griep van vier dagen. Eén melding.
  const logs = {};
  for (let i = 0; i < 4; i++) {
    logs[addDays(TODAY, -(10 + i))] = { infection_type: 'cold' };
  }
  const e = ziekteEpisodes({ currentDate: TODAY, logs });
  ok('vier dagen griep achter elkaar is één episode', e.length === 1,
    JSON.stringify(e));
  ok('en die episode weet dat hij vier dagen duurde', e[0]?.dagen === 4,
    JSON.stringify(e));
  const a = trendalarmen({ currentDate: TODAY, logs, workouts: [] });
  ok('dus gaat het alarm niet af', !id(a.alarmen).includes('herhaalde_ziekte'),
    JSON.stringify(id(a.alarmen)));
}

{
  // Drie losse meldingen, ruim uit elkaar.
  const logs = {
    [addDays(TODAY, -2)]: { migraine: true },
    [addDays(TODAY, -12)]: { infection_type: 'cold' },
    [addDays(TODAY, -24)]: { migraine_type: 'with_aura' },
  };
  const a = trendalarmen({ currentDate: TODAY, logs, workouts: [] });
  ok('drie losse meldingen in vier weken is wél een alarm',
    id(a.alarmen).includes('herhaalde_ziekte'), JSON.stringify(id(a.alarmen)));
  const alarm = a.alarmen.find(x => x.id === 'herhaalde_ziekte');
  ok('en het alarm noemt de datums zodat zij het kan nalopen',
    /12-18|12-08|11-26/.test(alarm?.basis || ''), alarm?.basis);
  ok('met het advies om contact op te nemen',
    /arts|revalidatieteam/.test(alarm?.advies || ''), alarm?.advies);
  ok('en het is een artsalarm', alarm?.arts === true, String(alarm?.arts));
  ok('maar het verbiedt niets voor vandaag', alarm?.beperkt == null,
    String(alarm?.beperkt));
}

{
  // Vier weken is 28 dagen, vandaag meegerekend: dag −0 tot en met −27.
  // Die grens staat hier omdat hij anders stilletjes een dag opschuift en
  // een alarm dan een dag te lang blijft staan.
  const logs = {
    [addDays(TODAY, -2)]: { migraine: true },
    [addDays(TODAY, -12)]: { migraine: true },
    [addDays(TODAY, -27)]: { migraine: true },
  };
  ok('een melding van 27 dagen terug telt nog mee',
    ziekteEpisodes({ currentDate: TODAY, logs }).length === 3,
    String(ziekteEpisodes({ currentDate: TODAY, logs }).length));
  const buiten = { ...logs };
  delete buiten[addDays(TODAY, -27)];
  buiten[addDays(TODAY, -28)] = { migraine: true };
  ok('en van 28 dagen terug niet meer',
    ziekteEpisodes({ currentDate: TODAY, logs: buiten }).length === 2,
    String(ziekteEpisodes({ currentDate: TODAY, logs: buiten }).length));
}

// ─────────────────────────────────────────────────────────────────
S('2 · Alarm 2: oplopende hartslag bij gelijk tempo');

{
  // Drie weken, hetzelfde tempo, hartslag 140 → 145 → 150.
  const workouts = [];
  const hrs = [140, 145, 150];
  for (let w = 0; w < 3; w++) {
    const basis = addDays(TODAY, -(14 - w * 7));
    workouts.push(run(basis, 8.0, hrs[w]));
    workouts.push(run(addDays(basis, 3), 8.1, hrs[w]));
  }
  const r = easyHartslagPerWeek({ currentDate: TODAY, workouts });
  ok('de drie weken zijn te vergelijken', r.known === true, r.why);
  ok('en de hartslag per week klopt',
    JSON.stringify(r.perWeek.map(x => x.hr)) === '[140,145,150]',
    JSON.stringify(r.perWeek.map(x => x.hr)));
  const a = trendalarmen({ currentDate: TODAY, logs: {}, workouts });
  ok('het alarm gaat af', id(a.alarmen).includes('easy_hr_stijgt'),
    JSON.stringify(id(a.alarmen)));
  const alarm = a.alarmen.find(x => x.id === 'easy_hr_stijgt');
  ok('en het noemt de drie getallen', /140 → 145 → 150/.test(alarm?.kop || ''),
    alarm?.kop);
  ok('het zegt de intensiteit omlaag te zetten',
    /intensiteit/.test(alarm?.advies || ''), alarm?.advies);
  ok('en dat werkt door in wat vandaag mag', a.geenIntensiteit === true,
    String(a.geenIntensiteit));
}

{
  // Dezelfde drie weken, maar zij liep elke week hárder. Dan zegt een
  // hogere hartslag niets — en de blokken vallen buiten één band.
  const workouts = [
    run(addDays(TODAY, -14), 9.5, 140), run(addDays(TODAY, -11), 9.5, 140),
    run(addDays(TODAY, -7), 8.0, 145), run(addDays(TODAY, -4), 8.0, 145),
    run(addDays(TODAY, -2), 6.5, 150), run(addDays(TODAY, -1), 6.5, 150),
  ];
  const a = trendalarmen({ currentDate: TODAY, logs: {}, workouts });
  ok('harder lopen met een hogere hartslag is geen alarm',
    !id(a.alarmen).includes('easy_hr_stijgt'), JSON.stringify(id(a.alarmen)));
}

{
  // Eén slag per week omhoog: binnen de ruis, dus geen alarm.
  const workouts = [];
  const hrs = [140, 141, 142];
  for (let w = 0; w < 3; w++) {
    const basis = addDays(TODAY, -(14 - w * 7));
    workouts.push(run(basis, 8.0, hrs[w]));
  }
  const a = trendalarmen({ currentDate: TODAY, logs: {}, workouts });
  ok(`twee slagen over drie weken blijft onder de grens van ${GRENS.HR_MIN_STIJGING}`,
    !id(a.alarmen).includes('easy_hr_stijgt'), JSON.stringify(id(a.alarmen)));
}

{
  // Een week zonder loop in de band: niets te vergelijken, dus zwijgen.
  const workouts = [
    run(addDays(TODAY, -14), 8.0, 140),
    run(addDays(TODAY, -2), 8.0, 150),
  ];
  const r = easyHartslagPerWeek({ currentDate: TODAY, workouts });
  ok('een lege middenweek maakt de reeks onbruikbaar', r.known === false, r.why);
  const a = trendalarmen({ currentDate: TODAY, logs: {}, workouts });
  ok('en dan gaat het alarm niet af op twee weken',
    !id(a.alarmen).includes('easy_hr_stijgt'), JSON.stringify(id(a.alarmen)));
}

{
  // Hartslag die zakt: dat is het goede nieuws en geen alarm.
  const workouts = [];
  const hrs = [150, 145, 140];
  for (let w = 0; w < 3; w++) {
    workouts.push(run(addDays(TODAY, -(14 - w * 7)), 8.0, hrs[w]));
  }
  const a = trendalarmen({ currentDate: TODAY, logs: {}, workouts });
  ok('een dalende hartslag is nooit een alarm',
    !id(a.alarmen).includes('easy_hr_stijgt'), JSON.stringify(id(a.alarmen)));
}

// ─────────────────────────────────────────────────────────────────
S('3 · Alarm 3: klachten na het trainen');

{
  const loop1 = addDays(TODAY, -8);
  const loop2 = addDays(TODAY, -3);
  const workouts = [run(loop1, 8, 140), run(loop2, 8, 140)];
  const logs = {
    [addDays(loop1, 1)]: { headache_severity: 2 },
    [addDays(loop2, 1)]: { symptom_exhaustion: true },
  };
  const t = klachtenNaTraining({ currentDate: TODAY, logs, workouts });
  ok('twee klachten binnen twee dagen na een loop', t.length === 2,
    JSON.stringify(t));
  ok('en elke treffer weet na welke loop hij kwam',
    t.every(x => x.loop === loop1 || x.loop === loop2), JSON.stringify(t));
  const a = trendalarmen({ currentDate: TODAY, logs, workouts });
  ok('het alarm gaat af', id(a.alarmen).includes('klachten_na_training'),
    JSON.stringify(id(a.alarmen)));
  const alarm = a.alarmen.find(x => x.id === 'klachten_na_training');
  ok('en het zegt het volume omlaag te zetten, niet het tempo',
    /volume/.test(alarm?.advies || ''), alarm?.advies);
  ok('dat werkt door in wat vandaag mag', a.minderVolume === true,
    String(a.minderVolume));
}

{
  // Zij schreef het zelf aan haar cyclus toe. Dan is het niet de training.
  // Dit is haar 17 november, en precies waar zij over viel.
  const loop = addDays(TODAY, -5);
  const workouts = [run(loop, 8, 140), run(addDays(TODAY, -9), 8, 140)];
  const logs = {
    [addDays(loop, 1)]: { headache_severity: 3,
      feeling_causes: ['cyclus', 'migraine'] },
    [addDays(TODAY, -8)]: { headache_severity: 3,
      feeling_causes: ['cyclus'] },
  };
  const t = klachtenNaTraining({ currentDate: TODAY, logs, workouts });
  ok('wat zij aan haar cyclus toeschreef telt niet als klacht na trainen',
    t.length === 0, JSON.stringify(t));
}

{
  // Lichte hoofdpijn hoort bij haar en is geen signaal.
  const loop = addDays(TODAY, -5);
  const workouts = [run(loop, 8, 140), run(addDays(TODAY, -9), 8, 140)];
  const logs = {
    [addDays(loop, 1)]: { headache_severity: 1 },
    [addDays(TODAY, -8)]: { headache_severity: 1 },
  };
  ok('hoofdpijn van ernst 1 telt niet mee',
    klachtenNaTraining({ currentDate: TODAY, logs, workouts }).length === 0,
    JSON.stringify(klachtenNaTraining({ currentDate: TODAY, logs, workouts })));
}

{
  // Hoofdpijn op een dag zonder loop ervoor: geen klacht na trainen.
  const logs = {
    [addDays(TODAY, -4)]: { headache_severity: 3 },
    [addDays(TODAY, -6)]: { headache_severity: 3 },
  };
  ok('zonder loop in de twee dagen ervoor telt het niet',
    klachtenNaTraining({ currentDate: TODAY, logs, workouts: [] }).length === 0,
    'er stond geen loop');
}

{
  // Misselijkheid: het nieuwe veld doet mee.
  const loop = addDays(TODAY, -3);
  const workouts = [run(loop, 8, 140), run(addDays(TODAY, -7), 8, 140)];
  const logs = {
    [loop]: { symptom_nausea: true },
    [addDays(TODAY, -6)]: { symptom_nausea: true },
  };
  const t = klachtenNaTraining({ currentDate: TODAY, logs, workouts });
  ok('misselijkheid telt mee, zoals haar coach zei', t.length === 2,
    JSON.stringify(t));
  ok('en staat met die naam in het alarm',
    /misselijkheid/.test(trendalarmen({ currentDate: TODAY, logs, workouts })
      .alarmen.find(x => x.id === 'klachten_na_training')?.kop || ''),
    JSON.stringify(t));
}

// ─────────────────────────────────────────────────────────────────
S('4 · Alarm 4: slecht slapen');

{
  ok('slecht ingevuld is een slechte nacht',
    slechteNacht({ sleep_quality: 0 }) === true);
  ok('matig ook', slechteNacht({ sleep_quality: 1 }) === true);
  ok('goed niet', slechteNacht({ sleep_quality: 2 }) === false);
  ok('onder zes uur is ook een slechte nacht, ook bij "goed"',
    slechteNacht({ sleep_quality: 2, sleep_hours: 5.5 }) === true);
  // Niet ingevuld is niet slecht. Een app die zwijgen als slecht leest,
  // straft haar voor een dag waarop ze niets heeft bijgehouden.
  ok('niet ingevuld is niets', slechteNacht({ energy: 2 }) === null);
  ok('en een leeg dagboek ook', slechteNacht(undefined) === null);
}

{
  const logs = {};
  for (let i = 0; i < 7; i++) {
    logs[addDays(TODAY, -i)] = { sleep_quality: i < 4 ? 0 : 2 };
  }
  const w = slaapWeek({ currentDate: TODAY, logs });
  ok('vier slechte nachten worden geteld', w.slecht === 4, JSON.stringify(w));
  ok('en dat is nog geen alarm',
    !id(trendalarmen({ currentDate: TODAY, logs, workouts: [] }).alarmen)
      .includes('slecht_slapen'), 'vier is onder de grens');

  logs[addDays(TODAY, -4)] = { sleep_quality: 1 };
  const a = trendalarmen({ currentDate: TODAY, logs, workouts: [] });
  ok('vijf wel', id(a.alarmen).includes('slecht_slapen'),
    JSON.stringify(id(a.alarmen)));
  const alarm = a.alarmen.find(x => x.id === 'slecht_slapen');
  ok('dit alarm stuurt haar niet naar de arts', alarm?.arts === false,
    String(alarm?.arts));
  ok('maar verbiedt intensiteit en de avond',
    a.geenIntensiteit === true && a.geenAvond === true,
    `${a.geenIntensiteit} / ${a.geenAvond}`);
  ok('en het zegt dat slaap hier de training is',
    /slaap is hier de training/i.test(alarm?.advies || ''), alarm?.advies);
}

// ─────────────────────────────────────────────────────────────────
S('5 · Stilte als er niets is');

{
  const logs = {};
  for (let i = 0; i < 30; i++) {
    logs[addDays(TODAY, -i)] = { sleep_quality: 2, sleep_hours: 7.5, energy: 2 };
  }
  const a = trendalarmen({ currentDate: TODAY, logs, workouts: [] });
  ok('een maand zonder klachten geeft geen enkel alarm', a.alarmen.length === 0,
    JSON.stringify(id(a.alarmen)));
  ok('en legt niets op', !a.geenIntensiteit && !a.geenAvond && !a.minderVolume
    && !a.naarDeArts, JSON.stringify(a));
}

{
  const a = trendalarmen({ currentDate: TODAY, logs: {}, workouts: [] });
  ok('een leeg dagboek geeft geen alarm', a.alarmen.length === 0,
    JSON.stringify(id(a.alarmen)));
}

console.log(`\n${'█'.repeat(54)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(54)}`);
process.exit(fail ? 1 : 0);
