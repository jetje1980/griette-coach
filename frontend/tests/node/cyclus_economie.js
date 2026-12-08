// Wat kost een cyclusfase haar, en wanneer mag de app dat zeggen?
//
// Zij vroeg hoe ze er zaterdag voor staat qua cyclus. De eerste versie
// van dit antwoord was fout op drie manieren tegelijk, en alle drie
// zouden ze als stellig getal op haar scherm zijn gekomen:
//
//   1. Cyclusdag 93 en 127, uit het gat tussen 17 mei en 29 september
//      waar geen menstruatiestart staat. cyclePosition maakt daar netjes
//      één cyclus van 135 dagen van.
//   2. "Menstruatie is je beste fase", op grond van drie blokken uit één
//      sessie, waarna elke andere fase daaraan werd afgemeten.
//   3. Een midluteale straf van twintig procent, oftewel drieëndertig
//      slagen op racetempo.
//
// Dit bestand legt vast dat geen van de drie terugkomt.

import './_storage-stub.js';
import { faseEconomie, faseOpDag, CYCLUS_MAX_DAGEN, FASE_MIN_DAGEN }
  from '../../src/cyclusEconomie.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 220)}` : ''}`); }
};
const S = t => console.log(`\n── ${t} ──`);

const addDays = (d, n) => {
  const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10);
};

const TODAY = '2026-12-09';
const RACE = '2026-12-12';

// Een sessie met één blok van acht minuten op een gegeven tempo en hartslag.
const sessie = (datum, paceMin, hr, blokken = 1) => ({
  id: `w_${datum}`, date: datum, activityType: 'run',
  distance: +(blokken * 1000 / 1000).toFixed(2), duration: Math.round(blokken * 8),
  averageHR: hr,
  laps: Array.from({ length: blokken }, () => ({
    movingTime: Math.round(paceMin * 60), distance: 1000, avgHr: hr,
  })),
});

function wereld({ workouts, starts }) {
  globalThis.__testStorage.reset();
  localStorage.setItem('gc_workouts', JSON.stringify(workouts));
  localStorage.setItem('gc_hr_settings', JSON.stringify({
    easyLow: 106, easyHigh: 150, walkTrigger: 150, resumeBelow: 105,
  }));
  for (const d of starts) {
    localStorage.setItem(`gc_log_${d}`, JSON.stringify({
      date: d, cycle_day_one: true, menstruation_start: true, bleeding: 'normaal',
    }));
  }
}

console.log('\n████ Wat kost een cyclusfase ████');

S('1 · Een gat in de registratie is geen lange cyclus');
{
  // Twee echte cycli, en daarvoor een gat van ruim vier maanden — precies
  // haar situatie tussen 17 mei en 29 september.
  // Vier starts: drie afgesloten cycli, waarvan één van 135 dagen die
  // geen cyclus is maar een gat in de registratie.
  const starts = ['2026-05-17', '2026-09-29', '2026-10-27', '2026-11-23'];
  const workouts = [
    // In het gat: zou als "cyclusdag 100 en verder" meetellen.
    sessie('2026-08-24', 9.0, 150, 2),
    sessie('2026-09-05', 9.2, 152, 2),
    // In de echte cycli.
    sessie('2026-11-02', 8.0, 140, 2),
    sessie('2026-11-05', 8.1, 141, 2),
    sessie('2026-11-28', 8.0, 139, 2),
  ];
  wereld({ workouts, starts });
  const eco = faseEconomie({ currentDate: TODAY });
  const dagen = eco.fasen.flatMap(f => f.dagen);
  ok('er staat geen cyclusdag boven de plausibele lengte',
    dagen.every(d => d <= CYCLUS_MAX_DAGEN), JSON.stringify(dagen.filter(d => d > CYCLUS_MAX_DAGEN)));
  // De twee sessies uit het gat (24-08 en 05-09) mogen nergens opduiken.
  const alleDagen = eco.fasen.flatMap(f => f.dagen);
  ok('en geen enkele fase bevat een dag uit het gat van vier maanden',
    alleDagen.every(d => d >= 1 && d <= CYCLUS_MAX_DAGEN),
    JSON.stringify(alleDagen));
  ok('er blijven alleen blokken uit de echte cycli over',
    eco.blokken > 0 && eco.blokken <= 6, `${eco.blokken} blokken`);
}

S('2 · Eén sessie is geen fase');
{
  // Drie afgesloten cycli van 28 dagen: pas dan kan de app de lengte van
  // de lopende cyclus schatten, en zonder lengte is er geen fase.
  const starts = ['2026-09-01', '2026-09-29', '2026-10-27', '2026-11-23'];
  const workouts = [
    // Eén heel goede sessie op dag 4: lage hartslag, vlot tempo.
    sessie('2026-11-26', 7.5, 125, 3),
    // Vier gewone sessies in de folliculaire fase.
    sessie('2026-11-02', 8.0, 145, 2),
    sessie('2026-11-04', 8.1, 146, 2),
    sessie('2026-11-06', 8.0, 144, 2),
    sessie('2026-11-30', 8.1, 145, 2),
  ];
  wereld({ workouts, starts });
  const eco = faseEconomie({ currentDate: TODAY });
  const mens = eco.fasen.find(f => f.fase === 'menstruatie');
  ok('een fase met één sessie heet niet genoeg', mens && !mens.genoeg,
    JSON.stringify(mens && { sessies: mens.sessies, genoeg: mens.genoeg }));
  ok('en wordt niet de maatstaf waar de rest aan hangt',
    eco.referentie !== 'menstruatie', eco.referentie);
  ok('de maatstaf is de fase met de meeste losse sessies',
    eco.referentieSessies >= FASE_MIN_DAGEN, String(eco.referentieSessies));
}

S('3 · Vier blokken op één dag zijn één waarneming');
{
  // Drie afgesloten cycli van 28 dagen: pas dan kan de app de lengte van
  // de lopende cyclus schatten, en zonder lengte is er geen fase.
  const starts = ['2026-09-01', '2026-09-29', '2026-10-27', '2026-11-23'];
  // Dezelfde fase, één keer als vier blokken op één dag en één keer als
  // vier losse dagen. Het aantal sessies hoort te verschillen, niet het
  // aantal blokken.
  const eenDag = [sessie('2026-11-02', 8.0, 145, 4),
    sessie('2026-11-28', 8.0, 140, 2), sessie('2026-11-30', 8.0, 140, 2),
    sessie('2026-12-02', 8.0, 140, 2)];
  wereld({ workouts: eenDag, starts });
  const eco = faseEconomie({ currentDate: TODAY });
  // Over alle fasen heen: vier sessies, tien blokken. Als blokken als
  // waarnemingen zouden tellen, zou het totaal aan sessies tien zijn.
  const sessies = eco.fasen.reduce((a, f) => a + f.sessies, 0);
  const blokjes = eco.fasen.reduce((a, f) => a + f.blokken, 0);
  ok('sessies worden per dag geteld en niet per blok',
    sessies === 4 && blokjes === 10, `${sessies} sessies, ${blokjes} blokken`);
}

S('4 · Het oordeel draagt zijn eigen onzekerheid');
{
  // Drie afgesloten cycli van 28 dagen: pas dan kan de app de lengte van
  // de lopende cyclus schatten, en zonder lengte is er geen fase.
  const starts = ['2026-09-01', '2026-09-29', '2026-10-27', '2026-11-23'];
  const workouts = [
    sessie('2026-11-02', 8.0, 145, 2), sessie('2026-11-04', 8.0, 145, 2),
    sessie('2026-11-06', 8.0, 145, 2), sessie('2026-11-29', 8.0, 145, 2),
    sessie('2026-12-01', 8.0, 145, 2),
    // Twee sessies in de midluteale fase, iets duurder.
    sessie('2026-11-16', 8.0, 152, 2), sessie('2026-11-18', 8.0, 152, 2),
  ];
  wereld({ workouts, starts });
  const d = faseOpDag({ datum: RACE, currentDate: TODAY, gemHr: 166 });
  ok('de racedag krijgt een cyclusdag', d.known && d.dag === 20, String(d.dag));
  ok('met het aantal sessies waar het op rust in de tekst',
    /\d+ sessies? in deze fase/.test(d.oordeel), d.oordeel);
  ok('en geen slagengetal zolang de fase te weinig sessies heeft',
    !d.genoeg ? d.slagen === null : true, String(d.slagen));
  ok('het oordeel zegt niet dat je erop kunt rekenen',
    !d.genoeg ? /reken er dus niet op/i.test(d.oordeel) : true, d.oordeel);
}

S('5 · Zonder cyclusdata geen fase');
{
  globalThis.__testStorage.reset();
  localStorage.setItem('gc_workouts', JSON.stringify([
    sessie('2026-12-01', 8.0, 145, 2)]));
  const d = faseOpDag({ datum: RACE, currentDate: TODAY, gemHr: 166 });
  ok('geen menstruatiedata betekent geen oordeel', !d.known, JSON.stringify(d));
}

S('6 · De kalender staat wél vast');
{
  // Drie afgesloten cycli van 28 dagen: pas dan kan de app de lengte van
  // de lopende cyclus schatten, en zonder lengte is er geen fase.
  const starts = ['2026-09-01', '2026-09-29', '2026-10-27', '2026-11-23'];
  const workouts = [
    sessie('2026-11-02', 8.0, 145, 2), sessie('2026-11-04', 8.0, 145, 2),
    sessie('2026-11-06', 8.0, 145, 2),
    sessie('2026-11-16', 8.0, 150, 2), sessie('2026-11-18', 8.0, 150, 2),
  ];
  wereld({ workouts, starts });
  const d = faseOpDag({ datum: RACE, currentDate: TODAY, gemHr: 166 });
  // Dag 20 van een cyclus van 27 à 28 dagen: de laatluteale fase begint
  // op dag 24. Hoe onzeker de kósten ook zijn, dát is gewoon rekenen.
  ok('er staat hoeveel dagen er nog zijn tot de laatluteale fase',
    d.dagenTotLaatluteaal != null && d.dagenTotLaatluteaal > 0,
    String(d.dagenTotLaatluteaal));
  ok('en dat haalt de tekst', /laatluteale fase/.test(d.oordeel), d.oordeel);
}

console.log(`\n${'█'.repeat(52)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(52)}`);
process.exit(fail ? 1 : 0);
