// Kracht en zwemmen uit Strava, en waarom de hardlooplogica ze niet ziet.
//
// Op 19 december koos zij ervoor dat haar krachtsessies en zwembeurten uit
// Strava in de app komen. Tot dan sloeg de import alles over wat geen run
// of wandeling was. Het gevaar van meenemen: modules die gc_workouts
// lezen zonder op soort te filteren, zouden een krachtsessie van 28
// minuten als "laatste loopduur" zien, en 875 m zwemmen als kilometers.
// Deze suite bewaakt beide kanten.
import './_storage-stub.js';
import { activityKind } from '../../src/stravaIngest.js';
import { loadLoopWorkouts, workoutOn, isLoopOfWandel } from '../../src/workouts.js';
import { alleKracht } from '../../src/krachtBronnen.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ' — ' + String(e).slice(0, 240) : ''}`); }
};

console.log('\n── soorten uit Strava');
ok('Run blijft run', activityKind('Run') === 'run', `kreeg ${activityKind('Run')}`);
ok('Hike blijft wandeling', activityKind('Hike') === 'walk', `kreeg ${activityKind('Hike')}`);
ok('WeightTraining wordt kracht', activityKind('WeightTraining') === 'strength',
  `kreeg ${activityKind('WeightTraining')}`);
ok('Swim wordt zwemmen', activityKind('Swim') === 'swim', `kreeg ${activityKind('Swim')}`);
ok('losse Workout blijft buiten', activityKind('Workout') === 'other',
  `kreeg ${activityKind('Workout')}`);
ok('Ride blijft buiten', activityKind('Ride') === 'other', `kreeg ${activityKind('Ride')}`);

console.log('\n── de hardlooplogica ziet alleen lopen en wandelen');
globalThis.__testStorage.reset();
localStorage.setItem('gc_workouts', JSON.stringify([
  { id: 'r', date: '2026-12-17', activityType: 'run', distance: 2.56, duration: 26.7 },
  { id: 'k', date: '2026-12-18', activityType: 'strength', distance: null, duration: 28 },
  { id: 'z', date: '2026-12-18', activityType: 'swim', distance: 0.88, duration: 22.8 },
  { id: 'o', date: '2026-12-10' },
]));
const loop = loadLoopWorkouts().map(w => w.id).sort().join(',');
ok('loadLoopWorkouts geeft run en oude run zonder type', loop === 'o,r', `kreeg ${loop}`);
ok('workoutOn ziet op een kracht-en-zwemdag geen loopsessie',
  workoutOn('2026-12-18') === null, `kreeg ${JSON.stringify(workoutOn('2026-12-18'))}`);
ok('isLoopOfWandel: wandeling telt', isLoopOfWandel({ activityType: 'walk' }) === true);
ok('isLoopOfWandel: zwemmen telt niet', isLoopOfWandel({ activityType: 'swim' }) === false);

console.log('\n── kracht uit Strava telt mee als kracht');
const k = alleKracht({ currentDate: '2026-12-19', logs: {}, venster: 28 });
ok('de Strava-krachtsessie van 18 dec staat in de krachtlijst',
  k.dagen.includes('2026-12-18'), `dagen: ${JSON.stringify(k.dagen)}`);
ok('zwemmen telt niet als kracht',
  !k.sessies.some(s => s.date === '2026-12-18' && s.minuten === 22.8),
  `sessies: ${JSON.stringify(k.sessies)}`);

console.log(`\n${pass} goed, ${fail} fout`);
if (fail) process.exit(1);
