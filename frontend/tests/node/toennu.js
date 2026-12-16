// Toen & Nu: zou deze module het patroon hebben gezien dat gemist werd?
//
// ─────────────────────────────────────────────────────────────────
// DE TOETS DIE ERTOE DOET
//
// In de geschiedenis van deze gebruiker zit een periode waarin haar tempo
// gelijk bleef terwijl haar hartslag bij dat tempo maand na maand opliep,
// en waarin haar rusthartslag in iets meer dan een jaar flink steeg. Het
// is toen niet opgemerkt — niet door haar, niet door haar coach, niet
// door de app. Pas een jaar later viel het op, bij het teruglezen van de
// gegevens.
//
// Deze suite stelt één vraag: als deze module er toen was geweest, had
// hij dan iets gezegd? En net zo belangrijk: zwijgt hij in de gevallen
// waarin er niets aan de hand is, en zegt hij "onvoldoende gegevens"
// wanneer hij te weinig heeft?
//
// Een alarm dat altijd afgaat is geen alarm. Een alarm dat nooit afgaat
// ook niet.
//
// De getallen in de testgevallen hieronder zijn nagebouwd, niet haar
// echte metingen: die horen bij de persoonsgegevens en staan in het
// privé-archief, niet in deze repository.
// ─────────────────────────────────────────────────────────────────

import './_storage-stub.js';
import { toenNu, alleVensters, hartslagBijTempo, tempoBijHartslag,
  veldTrend, duurvermogen, omstandigheden,
  STAAT, VENSTERS, MIN_METINGEN, BAND_BREEDTE } from '../../src/toennu.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 240)}` : ''}`); }
};

const addDays = (d, n) => {
  const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10);
};

// Een looptraining op een datum. Tempo in min/km, hartslag in slagen.
function loop(logs, datum, tempo, hr, km = 6) {
  logs[datum] = { ...(logs[datum] || {}), date: datum,
    run_distance_km: km, run_minutes: Math.round(tempo * km * 10) / 10,
    run_hr_avg: hr };
}

console.log('\n████ Toen & Nu ████\n');

// ── 1 · Het patroon dat gemist werd ─────────────────────────────
console.log('── 1 · Het geval waar dit voor gebouwd is ──');
{
  const EIND = '2023-12-31';
  const logs = {};
  // Het referentievenster: een rustig tempo bij een hartslag die daarbij
  // hoort.
  for (let i = 0; i < 10; i++) {
    const d = addDays('2023-11-07', i * 2);
    loop(logs, d, 6.62 + (i % 3) * 0.04, 150 + (i % 3));
  }
  // Het huidige venster: hetzelfde tempo, acht slagen hoger.
  for (let i = 0; i < 10; i++) {
    const d = addDays('2023-12-05', i * 2);
    loop(logs, d, 6.60 + (i % 3) * 0.04, 158 + (i % 3));
  }

  const h = hartslagBijTempo({ logs, currentDate: EIND, dagen: 28 });
  ok('het tempo was in beide vensters vergelijkbaar',
    Math.abs((h.tempoNu || 0) - (h.tempoToen || 0)) < 0.1,
    `${h.tempoNu} vs ${h.tempoToen}`);
  ok('de hartslag bij dat tempo is gestegen',
    h.verschil != null && h.verschil >= 6, String(h.verschil));
  ok('en dat wordt niet "stabiel" genoemd',
    h.staat === STAAT.MOGELIJK_VERMOEID, h.staat);
  ok('met vermelding van hoeveel metingen eronder liggen',
    h.nN >= MIN_METINGEN && h.toenN >= MIN_METINGEN, `${h.nN} / ${h.toenN}`);
  ok('en van de drempel die gehaald moest worden',
    Number.isFinite(h.drempel), String(h.drempel));

  // De rusthartslag kroop in dezelfde periode omhoog.
  for (let i = 0; i < 28; i++) {
    const d = addDays('2023-11-06', i);
    logs[d] = { ...(logs[d] || {}), hr_rest: 48 + (i % 3) };
  }
  for (let i = 0; i < 28; i++) {
    const d = addDays('2023-12-04', i);
    logs[d] = { ...(logs[d] || {}), hr_rest: 52 + (i % 3) };
  }

  const t = toenNu({ logs, currentDate: EIND, dagen: 28 });
  ok('twee signalen wijzen dezelfde kant op',
    t.signalen.filter(s => s.staat === STAAT.MOGELIJK_VERMOEID).length >= 2,
    JSON.stringify(t.signalen.map(s => [s.id, s.staat])));
  ok('het eindoordeel is een verslechterende trend',
    t.staat === STAAT.VERSLECHTEREND, t.staat);
  ok('er staat een waarschuwing bij', !!t.waarschuwing, String(t.waarschuwing));

  // Dit is de kern van haar opdracht: vaststellen zonder te verklaren.
  ok('maar geen oorzaak', t.oorzaak === null, JSON.stringify(t.oorzaak));
  const alles = JSON.stringify(t);
  ok('nergens long covid als verklaring', !/covid/i.test(alles));
  ok('nergens de cyclus als verklaring', !/cyclus veroorzaakt|door je cyclus/i.test(alles));
  ok('en geen voorspelling', !/je gaat|wordt het|verwacht .* in \d{4}/i.test(alles));
}

// ── 2 · Een rustige periode geeft geen alarm ────────────────────
console.log('\n── 2 · Geen alarm zonder reden ──');
{
  const EIND = '2026-12-10';
  const logs = {};
  for (let i = 0; i < 20; i++) {
    const d = addDays('2026-10-16', i * 2 + 1);
    // Kleine schommeling rond hetzelfde punt: ruis, geen trend.
    loop(logs, d, 6.9 + (i % 4) * 0.05, 148 + (i % 4));
    logs[d].hr_rest = 58 + (i % 3);
    logs[d].weight = 70 + (i % 3) * 0.1;
  }
  const t = toenNu({ logs, currentDate: EIND, dagen: 28 });
  ok('een rustige periode heet stabiel',
    [STAAT.STABIEL, STAAT.PROGRESSIE].includes(t.staat), t.staat);
  ok('en krijgt geen waarschuwing', t.waarschuwing === null,
    String(t.waarschuwing));
}

// ── 3 · Verbetering wordt verbetering genoemd ───────────────────
console.log('\n── 3 · Vooruitgang ──');
{
  const EIND = '2026-12-10';
  const logs = {};
  // Toen: 7:10 bij 155. Nu: hetzelfde tempo bij 147.
  for (let i = 0; i < 10; i++) {
    loop(logs, addDays('2026-10-16', i * 2), 7.15 + (i % 3) * 0.04, 154 + (i % 3));
  }
  for (let i = 0; i < 10; i++) {
    loop(logs, addDays('2026-11-14', i * 2), 7.13 + (i % 3) * 0.04, 146 + (i % 3));
  }
  const h = hartslagBijTempo({ logs, currentDate: EIND, dagen: 28 });
  ok('een lagere hartslag bij hetzelfde tempo heet progressie',
    h.staat === STAAT.PROGRESSIE, `${h.staat} (${h.verschil})`);
}

// ── 4 · Te weinig is te weinig ──────────────────────────────────
console.log('\n── 4 · Onvoldoende gegevens, en dat zeggen ──');
{
  const EIND = '2026-12-10';
  const logs = {};
  // Drie trainingen per venster: onder de grens.
  for (let i = 0; i < 3; i++) loop(logs, addDays('2026-10-20', i * 3), 7.0, 150);
  for (let i = 0; i < 3; i++) loop(logs, addDays('2026-11-20', i * 3), 7.0, 158);
  const h = hartslagBijTempo({ logs, currentDate: EIND, dagen: 28 });
  ok('met drie metingen per venster geen oordeel',
    h.staat === STAAT.ONVOLDOENDE, `${h.staat} (${h.nN}/${h.toenN})`);
  ok('de grens ligt op vier', MIN_METINGEN === 4, String(MIN_METINGEN));

  const t = toenNu({ logs, currentDate: EIND, dagen: 28 });
  ok('en het eindoordeel ook', t.staat === STAAT.ONVOLDOENDE, t.staat);

  const leeg = toenNu({ logs: {}, currentDate: EIND, dagen: 28 });
  ok('een lege app zegt hetzelfde', leeg.staat === STAAT.ONVOLDOENDE, leeg.staat);
  ok('en claimt nergens stabiliteit',
    leeg.signalen.every(s => s.staat === STAAT.ONVOLDOENDE),
    JSON.stringify(leeg.signalen.map(s => s.staat)));
}

// ── 5 · Alleen vergelijkbare metingen ───────────────────────────
console.log('\n── 5 · Appels met appels ──');
{
  const EIND = '2026-12-10';
  const logs = {};
  // Toen: rustige duurlopen. Nu: dezelfde duurlopen plus vier intervallen
  // op 5:20 met hartslag 175. Die mogen het oordeel niet kleuren.
  for (let i = 0; i < 8; i++) {
    loop(logs, addDays('2026-10-16', i * 3), 7.0 + (i % 2) * 0.05, 149 + (i % 2));
  }
  for (let i = 0; i < 8; i++) {
    loop(logs, addDays('2026-11-14', i * 2), 7.0 + (i % 2) * 0.05, 149 + (i % 2));
  }
  for (let i = 0; i < 4; i++) {
    loop(logs, addDays('2026-11-15', i * 3), 5.2, 175, 4);
  }
  const h = hartslagBijTempo({ logs, currentDate: EIND, dagen: 28 });
  ok('vier intervallen maken van een stabiele periode geen alarm',
    h.staat === STAAT.STABIEL, `${h.staat} (${h.verschil})`);
  ok('de tempoband is drie kwartier per kilometer breed',
    BAND_BREEDTE === 0.75, String(BAND_BREEDTE));
}

// ── 6 · Omstandigheden erbij, niet als verklaring ───────────────
console.log('\n── 6 · Context zonder conclusie ──');
{
  const EIND = '2026-12-10';
  const logs = {};
  for (let i = 0; i < 10; i++) {
    const d = addDays('2026-11-14', i * 2);
    loop(logs, d, 7.0, 152);
    if (i < 3) logs[d].headache_severity = 3;
    if (i >= 3 && i < 6) logs[d].sleep_hours = 5.2;
  }
  const o = omstandigheden({ logs, currentDate: EIND, dagen: 28 });
  ok('hoofdpijndagen worden genoemd', o.some(x => /hoofdpijn/.test(x)),
    JSON.stringify(o));
  ok('korte nachten ook', o.some(x => /onder zes uur/.test(x)), JSON.stringify(o));
  ok('maar nergens als oorzaak',
    !o.some(x => /daardoor|dus|verklaart|komt door/i.test(x)), JSON.stringify(o));

  // Meetkwaliteit: trainingen zonder hartslag horen vermeld.
  const zonder = { ...logs };
  zonder['2026-12-01'] = { date: '2026-12-01', run_distance_km: 5, run_minutes: 35 };
  const o2 = omstandigheden({ logs: zonder, currentDate: EIND, dagen: 28 });
  ok('een training zonder hartslag wordt gemeld',
    o2.some(x => /zonder hartslag/.test(x)), JSON.stringify(o2));
}

// ── 7 · Drie vensters ───────────────────────────────────────────
console.log('\n── 7 · Zeven, achtentwintig, negentig ──');
{
  const EIND = '2026-12-10';
  const logs = {};
  for (let i = 0; i < 60; i++) {
    loop(logs, addDays('2026-06-20', i * 3), 7.0 + (i % 3) * 0.04, 150 + (i % 3));
  }
  const v = alleVensters({ logs, currentDate: EIND });
  ok('er zijn drie vensters', v.length === 3, String(v.length));
  ok('en dat zijn 7, 28 en 90 dagen',
    JSON.stringify(v.map(x => x.dagen)) === JSON.stringify(VENSTERS),
    JSON.stringify(v.map(x => x.dagen)));
  const week = v.find(x => x.dagen === 7);
  ok('zeven dagen levert zelden een oordeel op',
    week.staat === STAAT.ONVOLDOENDE, week.staat);
  const kwartaal = v.find(x => x.dagen === 90);
  ok('negentig dagen wel', kwartaal.staat !== STAAT.ONVOLDOENDE, kwartaal.staat);
}

// ── 8 · Duur en gewicht ─────────────────────────────────────────
console.log('\n── 8 · De overige signalen ──');
{
  const EIND = '2026-12-10';
  const logs = {};
  for (let i = 0; i < 8; i++) loop(logs, addDays('2026-10-16', i * 3), 7.0, 150, 5);
  for (let i = 0; i < 8; i++) loop(logs, addDays('2026-11-14', i * 3), 7.0, 150, 9);
  const d = duurvermogen({ logs, currentDate: EIND, dagen: 28 });
  ok('een langere langste training is vooruitgang',
    d.staat === STAAT.PROGRESSIE, `${d.staat} ${d.toen}→${d.nu}`);

  const g = {};
  for (let i = 0; i < 28; i++) g[addDays('2026-10-16', i)] = { weight: 72 + (i % 2) * 0.1 };
  for (let i = 0; i < 28; i++) g[addDays('2026-11-13', i)] = { weight: 70 + (i % 2) * 0.1 };
  const w = veldTrend({ logs: g, currentDate: EIND, dagen: 28, veld: 'weight',
    minVerschil: 0.8, omlaagIsBeter: true });
  ok('twee kilo eraf is vooruitgang', w.staat === STAAT.PROGRESSIE,
    `${w.staat} ${w.toen}→${w.nu}`);
  ok('en de spreiding staat erbij', Number.isFinite(w.spreidingNu),
    String(w.spreidingNu));

  // Het spiegelbeeld: sneller bij dezelfde hartslag.
  const s = {};
  for (let i = 0; i < 8; i++) loop(s, addDays('2026-10-16', i * 3), 7.4, 150);
  for (let i = 0; i < 8; i++) loop(s, addDays('2026-11-14', i * 3), 6.9, 150);
  const tb = tempoBijHartslag({ s: null, logs: s, currentDate: EIND, dagen: 28 });
  ok('sneller bij dezelfde hartslag is progressie',
    tb.staat === STAAT.PROGRESSIE, `${tb.staat} ${tb.toen}→${tb.nu}`);
}

// ── Trainingen uit gc_workouts tellen mee ───────────────────────
//
// Dit ging echt mis. De daglogboeken bevatten nooit run_distance_km of
// run_hr_avg — die velden worden nergens geschreven; wat Strava en
// TrainingPeaks binnenbrengen landt in gc_workouts. Daardoor stonden
// drie van de vijf signalen hier permanent op "onvoldoende gegevens",
// terwijl er honderden gemeten trainingen waren. Deze toets bewaakt dat
// de module nu uit de tijdlijn leest en niet weer in één la kijkt.
{
  const EIND2 = '2026-12-16';
  const workouts = [];
  // Zestien trainingen, hetzelfde tempo, oplopende hartslag — hetzelfde
  // patroon als hierboven, maar nu alleen in gc_workouts.
  for (let i = 0; i < 8; i++) {
    workouts.push({ id: `w_oud_${i}`, date: addDays('2026-10-17', i * 3),
      activityType: 'run', source: 'strava',
      distance: 6, duration: 42, averageHR: 150 });
  }
  for (let i = 0; i < 8; i++) {
    workouts.push({ id: `w_nieuw_${i}`, date: addDays('2026-11-19', i * 3),
      activityType: 'run', source: 'strava',
      distance: 6, duration: 42, averageHR: 162 });
  }
  localStorage.setItem('gc_workouts', JSON.stringify(workouts));

  const hb = hartslagBijTempo({ logs: {}, currentDate: EIND2, dagen: 28 });
  ok('een Strava-training zonder daglogboek telt mee',
    hb.staat !== STAAT.ONVOLDOENDE,
    `kreeg "${hb.staat}" met nN=${hb.nN} toenN=${hb.toenN} — gc_workouts werd niet gelezen`);
  ok('en hogere hartslag bij hetzelfde tempo wordt gezien',
    hb.staat === STAAT.MOGELIJK_VERMOEID,
    `kreeg "${hb.staat}", toen ${hb.toen} → nu ${hb.nu} bpm bij band ${hb.band}`);

  const dv = duurvermogen({ logs: {}, currentDate: EIND2, dagen: 28 });
  ok('en de langste training komt er ook uit',
    dv.staat !== STAAT.ONVOLDOENDE,
    `kreeg "${dv.staat}" — duurvermogen zag geen enkele training`);

  // Twee trainingen op één dag mogen niet worden opgeteld: dan ontstaat
  // een tempo dat zij nooit gelopen heeft.
  localStorage.setItem('gc_workouts', JSON.stringify([
    ...workouts,
    { id: 'w_dubbel_a', date: '2026-12-01', activityType: 'run',
      distance: 5, duration: 35, averageHR: 150 },
    { id: 'w_dubbel_b', date: '2026-12-01', activityType: 'run',
      distance: 3, duration: 21, averageHR: 150 },
  ]));
  const dv2 = duurvermogen({ logs: {}, currentDate: EIND2, dagen: 28 });
  ok('twee trainingen op één dag worden niet opgeteld',
    dv2.nu == null || dv2.nu <= 42,
    `langste training kwam uit op ${dv2.nu} min; 35 + 21 = 56 zou optellen zijn`);

  localStorage.removeItem('gc_workouts');
}

// ── Het voorbehoud bij verschillende trainingsduur ──────────────
//
// Dit ging op haar scherm echt mis. In het oudere venster stonden
// rondjes van twintig tot dertig minuten, in het recente lopen van drie
// kwartier tot een uur. Bij hetzelfde tempo heeft een langere training
// een hogere gemiddelde hartslag — hartslagdrift, geen conditieverlies.
// Het scherm zei "verslechterende trend" en zweeg over de reden dat de
// trainingen zelf veranderd waren. Het oordeel mag blijven staan; wat
// erbij hoort is wat de lezer nodig heeft om het te wegen.
{
  const EIND3 = '2026-12-16';
  const w = [];
  // Toen: korte rondjes van 20 minuten, 2 km, tempo 10:00/km.
  for (let i = 0; i < 6; i++) {
    w.push({ id: `k${i}`, date: addDays('2026-10-17', i * 3), activityType: 'run',
      distance: 2, duration: 20, averageHR: 140 });
  }
  // Nu: hetzelfde tempo, maar een uur lang.
  for (let i = 0; i < 6; i++) {
    w.push({ id: `l${i}`, date: addDays('2026-11-19', i * 3), activityType: 'run',
      distance: 6, duration: 60, averageHR: 150 });
  }
  localStorage.setItem('gc_workouts', JSON.stringify(w));

  const hb = hartslagBijTempo({ logs: {}, currentDate: EIND3, dagen: 28 });
  ok('bij verschillende trainingsduur staat er een voorbehoud',
    typeof hb.voorbehoud === 'string' && /langer/.test(hb.voorbehoud),
    `kreeg ${JSON.stringify(hb.voorbehoud)} bij ${hb.duurToen} → ${hb.duurNu} min`);
  ok('en het noemt beide duren', /20/.test(hb.voorbehoud || '')
    && /60/.test(hb.voorbehoud || ''), `"${hb.voorbehoud}"`);
  ok('het oordeel zelf verandert er niet door',
    hb.staat === STAAT.MOGELIJK_VERMOEID,
    `kreeg "${hb.staat}" — het voorbehoud mag de meting niet wegpoetsen`);

  // Even lange trainingen: dan hoort er geen voorbehoud te staan, want
  // dan is er niets om voor te waarschuwen.
  const gelijk = [];
  for (let i = 0; i < 6; i++) {
    gelijk.push({ id: `g${i}`, date: addDays('2026-10-17', i * 3), activityType: 'run',
      distance: 4, duration: 40, averageHR: 140 });
  }
  for (let i = 0; i < 6; i++) {
    gelijk.push({ id: `h${i}`, date: addDays('2026-11-19', i * 3), activityType: 'run',
      distance: 4, duration: 40, averageHR: 150 });
  }
  localStorage.setItem('gc_workouts', JSON.stringify(gelijk));
  const hb2 = hartslagBijTempo({ logs: {}, currentDate: EIND3, dagen: 28 });
  ok('bij even lange trainingen staat er geen voorbehoud',
    hb2.voorbehoud === undefined,
    `kreeg "${hb2.voorbehoud}" terwijl beide vensters ${hb2.duurToen} en `
    + `${hb2.duurNu} min zijn`);

  localStorage.removeItem('gc_workouts');
}

console.log(`\n${'█'.repeat(54)}`);
console.log(`  ${pass} geslaagd, ${fail} mislukt`);
console.log('█'.repeat(54));
process.exit(fail ? 1 : 0);
