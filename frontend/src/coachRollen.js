// ── De rollenlaag: één vraag, één rol, één antwoord ─────────────
//
// Dit is de hele herinrichting in één bestand, en het is bewust dun.
//
// Het probleem was nooit dat de berekeningen fout waren. Ze klopten
// allemaal. Het probleem was dat er acht modules waren die elk een eigen
// antwoord gaven op dezelfde vraag, zonder van elkaar te weten — en dat
// de schermen die antwoorden allemaal tegelijk toonden. Op één tabblad
// stonden tien verschillende tijden voor dezelfde race.
//
// Dus herschrijf ik die acht modules niet. Ik zet er één plek voor waar
// de schermen mee praten. Wat daarachter klopt blijft bestaan en wordt
// hier geraadpleegd; wat onbereikbaar wordt kan weg. Dat is de enige
// manier waarop 97 modules en 35.000 regels veilig kleiner worden.
//
// De regel die alles bij elkaar houdt:
//
//   Een rol die de vraag van een andere rol beantwoordt, is een bug —
//   ook als het antwoord klopt.
//
// De zes rollen en hun enige vraag:
//
//   DE METER         Wat is er werkelijk gebeurd?
//   DE POORTWACHTER  Mag het vandaag?
//   DE BOUWER        Wat doe ik, als het mag?
//   DE REKENMEESTER  Wat kost dit doel het andere?
//   DE AANJAGER      Doe je wat je zei?
//   DE HOEDER        Waar waren we ook alweer mee bezig?

import { todayLocal, addDays, daysBetween } from './datetime';
import { loadWorkouts } from './workouts';
import { restDayDecision, trainingLoad } from './restday';
import { blokken } from './raceDag';
import { fase0Dag, voortgang as fase0Voortgang, watVragen } from './fase0';
import { loadDoel } from './lichaamsdoel';
import { spierpijnBeeld } from './spierpijn';
import { alleKracht } from './krachtBronnen';

// Nederlandse getallen en meervouden. Dit staat hier omdat elke rol
// zinnen maakt en "1 krachtsessies per week" of "1.5 sessies" de hele
// toon ondermijnt: wie zo schrijft, heeft niet gelezen wat hij zegt.
const nl = n => String(n).replace('.', ',');
const mv = (n, een, meer) => `${nl(n)} ${n === 1 ? een : meer}`;

// ── Rol 1 · DE METER ────────────────────────────────────────────
//
// Bezit alle feiten. Zegt nooit of iets goed of slecht is. Als er een
// getal op het scherm staat, komt het hiervandaan — geen andere rol
// rekent zelf.
export function meter({ currentDate = todayLocal(), logs = {}, workouts = null } = {}) {
  const w = workouts || loadWorkouts();
  const runs = w.filter(x => x?.date && (x.activityType === 'run' || x.activityType == null));
  const laatsteRun = runs.map(x => x.date).sort().slice(-1)[0] || null;

  const vanaf7 = addDays(currentDate, -6);
  const runs7 = [...new Set(runs.filter(x => x.date >= vanaf7 && x.date <= currentDate)
    .map(x => x.date))];

  // Kracht telt uit álle bronnen: de krachtmodule, het circuit uit de
  // 75 dagen, het dagboekvinkje én Strava. Hier stonden alleen het
  // dagboekvinkje en Strava, en dan zei Vandaag "je staat op 0
  // krachtsessies per week" tegen iemand die er twee in de krachtmodule
  // had gezet. Een verkeerd tekort tonen is erger dan geen getal: zij
  // gaat er iets mee doen. alleKracht() is de enige lezer.
  const vanaf14 = addDays(currentDate, -13);
  const kracht14 = [...new Set([
    ...alleKracht({ currentDate, logs, venster: 13 }).dagen,
    // Wie workouts meegeeft (de tests), wil dat die tellen; alleKracht
    // leest zelf uit de opslag.
    ...w.filter(x => x?.date && x.date >= vanaf14 && x.date <= currentDate
      && /weight|kracht|strength/i.test(String(x.activityType || ''))).map(x => x.date),
  ])];

  const bl = blokken({ currentDate, workouts: w, venster: 60 })
    .filter(b => b.sec >= 300);
  const langsteBlokMin = bl.length ? +(Math.max(...bl.map(b => b.sec)) / 60).toFixed(1) : 0;

  const gewichten = Object.entries(logs)
    .filter(([d, l]) => d <= currentDate && Number(l?.weight) > 0)
    .map(([d, l]) => ({ datum: d, kg: Number(l.weight) }))
    .sort((a, b) => a.datum.localeCompare(b.datum));
  const laatste7 = gewichten.slice(-7);
  const gewicht7 = laatste7.length
    ? +(laatste7.reduce((a, g) => a + g.kg, 0) / laatste7.length).toFixed(1) : null;

  return {
    vandaag: currentDate,
    laatsteRun,
    dagenSindsRun: laatsteRun ? daysBetween(laatsteRun, currentDate) : null,
    runsLaatste7: runs7.length,
    krachtLaatste14: kracht14.length,
    krachtPerWeek: +(kracht14.length / 2).toFixed(1),
    langsteBlokMin,
    gewichtVandaag: Number(logs?.[currentDate]?.weight) || null,
    gewicht7,
    fase0: fase0Dag(currentDate, logs),
    fase0Voortgang: fase0Voortgang({ currentDate, logs }),
  };
}

// ── Rol 2 · DE POORTWACHTER ─────────────────────────────────────
//
// Eén bevoegdheid: nee zeggen. Kijkt alleen naar herstel. Weet niets van
// haar doelen en mag er niets van weten — een poort die meeweegt hoe
// graag je iets wilt, is geen poort.
//
// Noemt altijd álle redenen, en zet het slot dat zij vandaag zelf kan
// openen voorop. Op 9 december blokkeerden twee dingen tegelijk: haar
// ontbrekende herstelcheck en haar loopvolume. De kaart toonde alleen
// het volume — waar ze niets aan kan doen — en verzweeg de check die ze
// in dertig seconden invult.
export function poortwachter({ currentDate = todayLocal(), logs = {}, coach = {} } = {}) {
  let p;
  try {
    p = restDayDecision({ log: logs?.[currentDate] || {}, logs, currentDate, coach });
  } catch {
    return { known: false, open: true, redenen: [], why: 'De poort kon niet rekenen.' };
  }
  const redenen = (p.blockers || []).slice();
  // Een reden die zij vandaag zelf kan wegnemen hoort voorop.
  const zelfTeOpenen = redenen.findIndex(r => /herstelcheck|respons|invullen/i.test(r));
  if (zelfTeOpenen > 0) {
    const [eigen] = redenen.splice(zelfTeOpenen, 1);
    redenen.unshift(eigen);
  }
  return {
    known: true,
    open: p.action === 'RUN_TODAY',
    actie: p.action,
    redenen,
    // De trendalarmen van Cathelijne. Geen slot maar een grens: rustig
    // lopen mag, hard niet. Zie restday.js voor waarom ze daar wonen en
    // niet hier.
    grenzen: p.grenzen || { geenIntensiteit: false, geenAvond: false,
      minderVolume: false, alarmen: [] },
    teOpenen: zelfTeOpenen >= 0 ? redenen[0] : null,
    vrijVanaf: p.earliestRunDate && p.earliestRunDate > currentDate ? p.earliestRunDate : null,
    kop: p.action === 'RUN_TODAY'
      ? 'Lopen mag vandaag.'
      : redenen.length
        ? `Lopen staat op slot: ${redenen.join('. ')}.`
        : 'Lopen staat op slot.',
  };
}

// ── Rol 3 · DE BOUWER ───────────────────────────────────────────
//
// Wat doe je, als het mag. Komt pas aan het woord nadat de Poortwachter
// groen gaf — die volgorde ging eerder mis: op 10 december bouwde hij een
// ijkingssessie op een dag die de poort al op rust had gezet.
//
// Hij stelt één ding voor met één keuze uit twee. Zij koos dat: de coach
// bepaalt wát, zij kiest hóe. Alles uit het menu telt mee, zodat switchen
// geen afwijking is en dus geen schuld.
export const MENU = [
  { id: 'loop_rustig', soort: 'loop', wat: 'Rustig lopen', minuten: 20,
    eis: 'poort_open', activatie: 'hoog',
    keuzes: ['nu', 'vanavond'] },
  { id: 'loop_kort', soort: 'loop', wat: 'Kort rustig lopen', minuten: 12,
    eis: 'poort_open', activatie: 'midden',
    keuzes: ['nu', 'vanavond'] },
  { id: 'kracht', soort: 'kracht', wat: 'Kracht', minuten: 20,
    eis: 'geen', activatie: 'hoog',
    keuzes: ['A: benen', 'B: romp'] },
  { id: 'kracht_licht', soort: 'kracht', wat: 'Kracht zonder gewicht', minuten: 10,
    eis: 'geen', activatie: 'midden',
    keuzes: ['nu', 'straks'] },
  { id: 'wandelen', soort: 'beweging', wat: 'Wandelen', minuten: 20,
    eis: 'geen', activatie: 'laag',
    keuzes: ['buiten', 'op de loopband'] },
  { id: 'niets', soort: 'rust', wat: 'Niets', minuten: 0,
    eis: 'geen', activatie: 'geen', keuzes: [] },
];

// ── De rangschikker ─────────────────────────────────────────────
//
// Zij vroeg: laat de coach bepalen wat mij op dat moment het meest
// helpt. Dat kan, maar met één voorwaarde: één plek rangschikt, volgens
// een regel die zij kan zien. Dynamisch rangschikken zonder die
// voorwaarde is precies wat de tien racetijden opleverde — acht modules
// die elk vonden dat zíj het belangrijkst waren.
export const REGEL = [
  { nr: 1, vraag: 'Wat is er stuk?', uitleg: 'Repareren gaat voor opbouwen.' },
  { nr: 2, vraag: 'Wat glijdt weg?', uitleg: 'Behoud gaat voor groei.' },
  { nr: 3, vraag: 'Waar is de winst het grootst?', uitleg: 'De knop met de meeste opbrengst per eenheid moeite.' },
  { nr: 4, vraag: 'Wat heb je het langst niet gedaan?', uitleg: 'Bij gelijke stand wint wat verwaarloosd is.' },
];

export function bouwer({ m, poort, rekening, alleen = null,
  spierpijn = null } = {}) {
  const kan = id => {
    const item = MENU.find(x => x.id === id);
    if (!item) return false;
    if (item.eis === 'poort_open' && !poort.open) return false;
    return true;
  };
  const g = poort?.grenzen || {};
  const kies = (id, reden, regel) => {
    const item = { ...MENU.find(x => x.id === id), reden, regel };
    // ── Wat een trendalarm met het voorstel doet ────────────────
    //
    // Niet het voorstel wegnemen — dat zegt haar coach ook niet — maar
    // hem binnen de grens brengen, met de reden erbij. Een voorstel dat
    // stilletjes korter wordt is een voorstel dat zij niet kan narekenen.
    if (g.minderVolume && item.soort === 'loop' && item.id !== 'loop_kort') {
      const kort = MENU.find(x => x.id === 'loop_kort');
      Object.assign(item, kort, { reden: `${reden} Korter dan normaal, want `
        + 'je had deze twee weken twee keer klachten na het lopen.', regel });
    }
    if (g.geenAvond && Array.isArray(item.keuzes)) {
      item.keuzes = item.keuzes.filter(k => !/vanavond|avond/i.test(k));
      if (!item.keuzes.length) item.keuzes = ['nu'];
    }
    // ── Spierpijn kiest de kant, niet de dag van de week ────────
    //
    // De regel van Cathelijne: geen kracht op een spiergroep die nog
    // spierpijn heeft. Het voorstel blijft "kracht", maar de twee keuzes
    // worden één — de kant die niet zeurt — met erbij waaróm, want een
    // keuze die zonder uitleg verdwijnt is een app die iets voor haar
    // besluit. Zie spierpijn.js voor hoe de kant wordt bepaald.
    if (item.soort === 'kracht' && spierpijn?.pijn) {
      if (spierpijn.type === 'diffuse') {
        const licht = MENU.find(x => x.id === 'kracht_licht');
        Object.assign(item, licht, { reden: spierpijn.waarom, regel });
      } else if (spierpijn.vermijd) {
        const houden = spierpijn.vermijd === 'A' ? 'B: romp' : 'A: benen';
        item.keuzes = [houden];
        item.reden = `${reden} ${spierpijn.waarom}`;
      }
    }
    return item;
  };

  // Op een dag met mensen staat er niets. Expliciet nul: een nul die je
  // haalt is een groene dag, een één die je mist is schuld. Zie het
  // gesprek van 9 december — zodra er iemand is, stopt zelfzorg, bij
  // iedereen, ook bij mensen die niets vragen.
  if (alleen === 'nee') {
    return kies('niets',
      'Vandaag zijn er mensen om je heen. Dan staat er niets, en dat is '
      + 'geen uitstel maar het plan.', 0);
  }

  // 1 · Wat is er stuk? De poort heeft al nee gezegd, dus lopen valt af.
  if (!poort.open) {
    return kan('kracht_licht')
      ? kies('kracht_licht',
        poort.teOpenen
          ? `Lopen staat op slot, en dat slot kun je zelf openen: ${poort.teOpenen}.`
          : 'Lopen staat op slot, dus iets wat je benen wakker houdt zonder te belasten.',
        1)
      : kies('niets', poort.kop, 1);
  }

  // 2 · Wat glijdt weg? Een voorwaarde die zij zelf stelde en niet haalt.
  if (rekening?.krachtTekort) {
    return kies('kracht',
      `Je staat op ${mv(m.krachtPerWeek, 'krachtsessie', 'krachtsessies')} per week `
      + 'en je voorwaarde is 2. '
      + 'Dat is wat je spieren beschermt terwijl je afvalt.', 2);
  }

  // 3 · Waar is de winst het grootst? Van 1,9 naar 3 loopdagen levert
  //     meer op dan van 3 naar 4 — frequentie boven duur boven intensiteit.
  if (m.runsLaatste7 < 3) {
    return kies('loop_rustig',
      `Je liep ${m.runsLaatste7}× in zeven dagen. Frequentie levert nu meer op `
      + 'dan lengte, dus liever kort en vaker.', 3);
  }

  // 4 · Wat heb je het langst niet gedaan?
  if (m.krachtPerWeek < 2) return kies('kracht', 'Kracht is het langst geleden.', 4);
  return kies('loop_rustig', 'Alles staat; dit is gewoon de volgende rustige loop.', 4);
}

// ── Rol 4 · DE REKENMEESTER ─────────────────────────────────────
//
// De rol die de app helemaal niet had, en de belangrijkste. Bezit de
// spanning tussen haar doelen. Adviseert niet over één doel — hij legt de
// rekening op tafel.
export function rekenmeester({ m, doel = null } = {}) {
  const d = doel || loadDoel();
  const krachtTekort = m.krachtPerWeek < (d.krachtPerWeek ?? 2);
  if (!krachtTekort) return { krachtTekort: false, rekening: null };
  return {
    krachtTekort: true,
    rekening: `Je valt af met ${mv(m.krachtPerWeek, 'krachtsessie', 'krachtsessies')} `
      + `per week in plaats van ${d.krachtPerWeek}. Dat haalt je gewichtsdoel en kost `
      + 'je je krachtdoel — en jij koos: gewicht eerst, kracht beschermen.',
  };
}

// ── Rol 5 · DE AANJAGER ─────────────────────────────────────────
//
// Bezit het gat tussen plan en gedrag. Dat gat is bij haar de echte
// bottleneck. Maar hij bouwt nooit een achterstand: een gemiste dag
// verdwijnt en komt niet terug als taak. Hij kijkt vooruit, niet terug.
export const WAAROM_OPTIES = [
  { id: 'geen_zin', label: 'geen zin' },
  { id: 'geen_tijd', label: 'geen tijd' },
  { id: 'te_moe', label: 'te moe' },
  { id: 'vergeten', label: 'vergeten' },
];

export function aanjager({ m, voorstel } = {}) {
  // Vooruit, niet terug. En alleen wat haar data draagt: rekenen mag
  // altijd, haar eigen herhaalde patroon mag vanaf drie keer, algemene
  // fysiologie alleen met dat label erbij.
  if (voorstel?.soort === 'rust') return { zin: null, soort: null };
  if (voorstel?.soort === 'loop') {
    return {
      zin: `Doe je dit, dan sta je deze week op `
        + `${mv(m.runsLaatste7 + 1, 'loopdag', 'loopdagen')}.`,
      soort: 'rekenen',
      zeker: true,
    };
  }
  if (voorstel?.soort === 'kracht') {
    const na = m.krachtLaatste14 + 1;
    return {
      zin: `Doe je dit, dan sta je op ${mv(+(na / 2).toFixed(1), 'krachtsessie', 'krachtsessies')} `
        + 'per week — en dat is de voorwaarde waaronder je mag blijven afvallen.',
      soort: 'rekenen',
      zeker: true,
    };
  }
  return { zin: null, soort: null };
}

// ── Rol 6 · DE HOEDER ───────────────────────────────────────────
//
// Bezit de lange lijn. Laat verlopen dingen verlopen en voorkomt dat
// deze week de rest van het jaar opeet.
// Een race waarvan de datum voorbij is, is geen doel meer. Dit stond
// niet in de code en dus stonden er op 9 december nog twee races uit
// oktober actief in haar gegevens — eentje zelfs met een hógere
// prioriteit dan Ameland. Daardoor kon elke module die "het eerstvolgende
// doel" opzoekt bij een verlopen race uitkomen.
export function verlopenRaces({ races = [], currentDate = todayLocal() } = {}) {
  return (races || []).map(g => (
    g?.date && g.date < currentDate && g.enabled !== false
      ? { ...g, enabled: false, verlopenOp: currentDate }
      : g));
}

export function hoeder({ currentDate = todayLocal(), logs = {}, m } = {}) {
  const d = loadDoel();
  const teGaan = m.gewicht7 != null ? +(m.gewicht7 - d.doelKg).toFixed(1) : null;
  return {
    doel: d,
    gewicht7: m.gewicht7,
    teGaan,
    wekenNodig: teGaan != null && teGaan > 0
      ? Math.ceil(teGaan / (d.maxKgPerWeek || 0.25)) : null,
    // De mijlpaal die er nu toe doet: duur, niet snelheid.
    mijlpaal: m.langsteBlokMin < 40
      ? { wat: '5 km aaneengesloten onder hartslag 140',
        nu: `je langste blok is ${m.langsteBlokMin} min`, trap: 'bereiken' }
      : { wat: 'drie weken op rij 5 km aaneengesloten', nu: 'je haalt de afstand',
        trap: 'vasthouden' },
  };
}

// ── De dag, uit alle rollen samen ───────────────────────────────
export function coachVandaag({ currentDate = todayLocal(), logs = {},
  workouts = null, coach = {}, nu = new Date() } = {}) {
  const m = meter({ currentDate, logs, workouts });
  const poort = poortwachter({ currentDate, logs, coach });
  const reken = rekenmeester({ m });
  const alleen = m.fase0.alleen;
  // Welke spiergroep doet nog pijn? Dat bepaalt de kant van de
  // krachtsessie; zie spierpijn.js.
  const pijn = (() => {
    try { return spierpijnBeeld({ currentDate, logs, workouts }); }
    catch { return null; }
  })();
  const voorstel = bouwer({ m, poort, rekening: reken, alleen, spierpijn: pijn });
  const vooruit = aanjager({ m, voorstel });
  const lijn = hoeder({ currentDate, logs, m });
  const vragen = watVragen({ dag: m.fase0, nu, isVandaag: currentDate === todayLocal() });

  return { meter: m, poort, rekenmeester: reken, voorstel, vooruitblik: vooruit,
    hoeder: lijn, fase0: { dag: m.fase0, vragen, voortgang: m.fase0Voortgang },
    // De trendalarmen staan apart en bovenaan. Het zijn de enige
    // meldingen in de app die niet over trainen gaan maar over de vraag
    // of er iets anders aan de hand is; zij horen dus niet tussen de
    // voorstellen maar erboven.
    alarmen: poort.grenzen?.alarmen || [],
    spierpijn: pijn,
    regel: REGEL };
}
