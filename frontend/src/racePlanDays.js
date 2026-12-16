// Het dagplan naar Ameland: elke dag tot 12 december, met wat er die dag
// te doen is en wat eraan vastzit.
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DIT BESTAAT, EN WAT HET NADRUKKELIJK NIET IS
//
// Zij vroeg om alle trainingen tot Ameland op datum, met per dag wat ze
// moet doen aan slaap, rust, eten en kracht — en dat het advies per dag
// meebeweegt met wat er werkelijk gebeurt.
//
// Het gevaar van zo'n overzicht is precies waar deze app eerder aan leed:
// een schema dat zijn eigen leven gaat leiden. runningSchema.js hield
// vijfendertig sessies vast, genummerd van week 1 tot week 12 en
// vastgeprikt aan data — sessie 14 kwam na 13, ook als 13 slecht viel.
// Dat is hier opnieuw de verleiding: zevenendertig dagen op een rij
// zetten en ze afvinken.
//
// Daarom twee regels in de constructie:
//
//   1. DE DAG VAN VANDAAG KOMT NIET UIT DIT BESTAND. Wat zij vandaag moet
//      lopen, bepaalt de planner die dat altijd al deed (coachPlan /
//      planNextSession), met de herstelcheck, de poort en de dosering
//      erbij. Dit bestand tekent de weken eromheen. Eén beslispunt, niet
//      twee — dat is de les van de vijf sessiemotoren die elkaar
//      tegenspraken.
//   2. ELKE TOEKOMSTIGE DAG IS EEN VOORNEMEN, GEEN AFSPRAAK. Het plan
//      wordt bij elke keer kijken opnieuw gerekend uit wat er inmiddels
//      gebeurd is: gelopen trainingen, rusthartslag, cyclusfase, gewicht,
//      stress. Een dag die anders liep verschuift de weken erna; hij
//      blijft niet als schuld staan.
//
// ─────────────────────────────────────────────────────────────────
// DE OPBOUW ZELF, EN WAAROM ZO
//
// Vier loopdagen per week, twee krachtdagen, elke dag het circuit van acht
// minuten, en expliciet benoemde rustdagen. Vier keer lopen is bij haar
// meer waard dan langer lopen: haar economie piekte in de weken dat ze om
// de drie à vier dagen liep en zakte in de weken met gaten van vijf tot
// zeven dagen.
//
// De weken hebben vier gezichten:
//
//   RITME      — terug naar vier keer per week, alles onder VT1. Geen
//                kwaliteit: er valt niets te winnen zolang het ritme er
//                niet staat.
//   LUTEAAL    — haar laatluteale week. Hartslag ligt bij hetzelfde tempo
//                drie tot acht slagen hoger, dus hier staat geen kwaliteit
//                en wordt er niet beoordeeld. Dit venster wordt berekend
//                uit haar eigen cyclushistorie, niet uit een aanname.
//   OPBOUW     — doorlopende blokken, racetempo-aanrakingen, zand en duin.
//   TAPER      — volume omlaag, scherpte vasthouden met versnellingen.
//
// Wat per dag aan slaap, eten en rust staat, is geen algemene gezondheid:
// het hangt aan de twee bevindingen uit haar eigen cijfers. Haar
// rusthartslag liep in zes weken vijfenhalve slag op terwijl ze 2,5 kilo
// afviel, en haar loopeconomie zakte in diezelfde periode. Zolang dat zo
// is, is eten de knop met de grootste opbrengst — niet trainen.
// ─────────────────────────────────────────────────────────────────

import { todayLocal, addDays, daysBetween, dayOfWeek, NL_DAYS, NL_DAYS_SHORT }
  from './datetime';
import { loadWorkouts } from './workouts';
import { provenStructure, stridesFor } from './raceplan';
import { ankerTempo, ankerSessie, ankerTrend } from './tempoAnker';
import { raceIndeling, werkdrempel } from './raceDag';
import { loadAgenda, agendaHoe } from './agenda';
import { faseOpDag } from './cyclusEconomie';
import { sessionsAtLevel, sessionsUpTo, levelForBlock, PURPOSE_ID }
  from './data/sessionLibrary';
import { cycleDayOf } from './bodyReview';
import { restingDrift } from './restingDrift';
import { pemFreeWeeks } from './symptoms';
import { dayNumber as challengeDayNumber } from './challenge75';
import { loadStrengthSessions } from './data/strengthSchema';
import { spierpijnBeeld, krachtKeuze } from './spierpijn';
import { fuelLine, weightPlan, FASE as GEWICHT } from './weightPhase';
import { easyRunPace, prescribedPace } from './easyPace';
import { nextSession as liveSessie } from './coachPlan';
import { hrPrescription } from './hrModel';
import { sessionTarget, hrUitVoorschrift } from './sessionTarget';
import { raceExpectation } from './progressExpectation';
// Het weekplafond komt uit de poort, niet uit een tweede getal hier.
import { runDayCeiling, trainingLoad, frequencyVerdict } from './restday';
import { remmen } from './remmen';
import { krachtBeeld } from './krachtBronnen';
import { doelPad } from './doelPad';
import { ijksessie } from './ijksessie';
import { loadHrSettings } from './goals';

// ── Dagen ruilen ────────────────────────────────────────────────
//
// WAAROM DIT ER MOET ZIJN
//
// Een plan dat niet kan schuiven, wordt een plan waar je naast gaat lopen.
// Zij vroeg het precies goed: kan ik de zondag naar de maandag halen, en
// klopt de rest dan nog?
//
// Het is bewust RUILEN en niet verplaatsen. Verplaats je de lange loop van
// zondag naar maandag, dan staat er zondag niets meer en maandag twee
// dingen — of de week verliest stilletjes een training. Bij een ruil
// wisselen twee dagen van inhoud: de lange loop gaat naar maandag en de
// rustdag naar zondag. Het weektotaal blijft gelijk, en dat is precies wat
// bij haar telt.
//
// Wat NIET meeverhuist is alles wat aan de kalender hangt: de fase, de
// laatluteale week, de taper, de cyclusdag en het niveau van die week.
// Haal je een sleutelsessie je laatluteale week in, dan wordt het daar een
// rustige sessie — niet omdat de app koppig is, maar omdat die week
// hormonaal anders is. Dat staat er dan ook bij.
//
// En na elke ruil wordt de afstand tussen de zware dagen opnieuw bekeken.
// Twee zware dagen op elkaar is het enige wat een ruil écht kan breken.
const SWAP_KEY = 'gc_plan_swaps';

export function loadSwaps() {
  try {
    const v = JSON.parse(localStorage.getItem(SWAP_KEY) || '[]');
    return Array.isArray(v) ? v.filter(x => x?.a && x?.b) : [];
  } catch { return []; }
}

export function saveSwaps(lijst) {
  try { localStorage.setItem(SWAP_KEY, JSON.stringify(lijst)); } catch { /* opslag vol */ }
  return lijst;
}

// Eén aanroep ruilt twee dagen; dezelfde twee nog eens ruilt ze terug.
export function swapDays(a, b) {
  if (!a || !b || a === b) return loadSwaps();
  const lijst = loadSwaps();
  const paar = (x) => [x.a, x.b].sort().join('|');
  const sleutel = [a, b].sort().join('|');
  const bestaat = lijst.findIndex(x => paar(x) === sleutel);
  if (bestaat >= 0) return saveSwaps(lijst.filter((_, i) => i !== bestaat));
  return saveSwaps([...lijst, { a, b, at: new Date().toISOString() }]);
}

export function clearSwaps() { return saveSwaps([]); }

// Welke sjabloondag levert de inhoud van deze datum? Ruilen stapelen: twee
// opeenvolgende ruilen met dezelfde dag werken door, zoals je verwacht.
export function swapMap(swaps = null) {
  const lijst = swaps || loadSwaps();
  const map = new Map();
  const bron = (d) => (map.has(d) ? map.get(d) : d);
  for (const { a, b } of lijst) {
    const va = bron(a), vb = bron(b);
    map.set(a, vb);
    map.set(b, va);
  }
  return map;
}

// ── Fasen ───────────────────────────────────────────────────────
export const FASE = {
  RITME: { id: 'RITME', label: 'Ritme terug',
    doel: 'Vier keer per week lopen, alles onder VT1. Het ritme is de training.' },
  LUTEAAL: { id: 'LUTEAAL', label: 'Luteale week',
    doel: 'Volume vasthouden, niets beoordelen. Je hartslag ligt deze week hoger bij hetzelfde tempo.' },
  OPBOUW: { id: 'OPBOUW', label: 'Opbouw',
    doel: 'Doorlopende blokken, een aanraking racetempo, en zand onder je voeten.' },
  TAPER: { id: 'TAPER', label: 'Taper',
    doel: 'Minder volume, scherpte vasthouden. Er valt nu niets meer te winnen, alleen te verliezen.' },
  RACE: { id: 'RACE', label: 'Racedag', doel: 'Uitvoeren wat er staat.' },
};

// ── Dagsoorten ──────────────────────────────────────────────────
export const DAG = {
  RUN: 'run',
  RUN_KRACHT: 'run_kracht',
  // ── Losmaken is geen loopdag ──────────────────────────────────
  //
  // Het losmaakje van de dag vóór de race is lopen, maar het is geen
  // trainingsdag: twaalf minuten, geen tempo, geen hartslagdoel, geen
  // belasting. Ik had het eerst als gewone RUN ingepland, en toen ging
  // het meteen mis op vijf plekken tegelijk — het weekplafond liep van
  // drie naar 3,25, er stonden twee loopdagen op rij, en de controle "elke
  // loopdag heeft een tempo" sloeg aan op een dag waar tempo juist niet
  // meedoet. Al die regels hadden gelijk; de dagsoort was verkeerd.
  LOSMAKEN: 'losmaken',
  KRACHT: 'kracht',
  WANDEL: 'wandel',
  RUST: 'rust',
  RACE: 'race',
};

// Het weekpatroon, op weekdag (0 = zondag). Vier loopdagen met zo veel
// mogelijk ruimte ertussen, kracht op de dagen ná een loop en niet ervoor,
// en één dag die echt leeg is.
//
// Zondag is bij haar de eerste dag van de week; dat staat zo in haar
// instellingen en daarom ligt de lange loop daar.
const WEEKPATROON = {
  0: { kind: DAG.RUN, rol: 'lang', note: 'De langste loop van de week.' },
  1: { kind: DAG.RUST, rol: null, note: 'Echte rustdag. Alleen het circuit van acht minuten.' },
  2: { kind: DAG.RUN, rol: 'easy', note: 'Rustige loop met versnellingen erachter.' },
  3: { kind: DAG.KRACHT, rol: null, note: 'Krachttraining. Zwaar en kort.' },
  4: { kind: DAG.RUN, rol: 'sleutel', note: 'De sessie die deze week iets moet bewijzen.' },
  5: { kind: DAG.KRACHT, rol: null, note: 'Krachttraining plus een rustige wandeling.' },
  6: { kind: DAG.RUN, rol: 'kort', note: 'Korte rustige loop; houdt het ritme erin.' },
};

// ── Het patroon telt nooit meer loopdagen dan de poort toelaat ───
//
// Zij zag het meteen: dit overzicht zette vier loopdagen per week neer
// terwijl het weekplafond van de poort op drie stond. Dan plant de app
// een vierde loopdag die hij daarna zelf blokkeert met "al 3 loopdagen
// deze week" — elke week opnieuw, en elke week met een andere verklaring
// dan de dag ervoor.
//
// Twee getallen voor één vraag is altijd hetzelfde soort fout. Het
// plafond is hier het antwoord, want dát is wat de poort afdwingt. Wil
// zij vier loopdagen — en dat wil ze — dan gaat het plafond omhoog en
// volgt dit patroon vanzelf; niet andersom.
//
// Welke dag eraf gaat bij een lager plafond is geen willekeur: eerst de
// korte onderhoudsloop, daarna de easy-loop. De lange loop en de
// sleutelsessie zijn de twee die de race dragen.
const AFPELVOLGORDE = [6, 2];   // weekdag van de loop die als eerste wijkt
function weekPatroonVoor(plafond) {
  const p = { ...WEEKPATROON };
  const loopdagen = Object.values(p).filter(d => d.kind === DAG.RUN).length;
  let weg = Math.max(0, loopdagen - Math.max(1, plafond));
  for (const wd of AFPELVOLGORDE) {
    if (weg <= 0) break;
    p[wd] = { kind: DAG.RUST, rol: null,
      note: `Rust. Je weekplafond staat op ${plafond} loopdagen; deze dag valt daarbuiten.` };
    weg--;
  }
  // Boven de vier: de vrijdag wordt een korte loop naast de kracht.
  if (plafond >= 5) {
    p[5] = { kind: DAG.RUN_KRACHT, rol: 'kort',
      note: 'Korte loop plus kracht — vijfde loopdag, kort houden.' };
  }
  return p;
}

// ── Waarom staat de volgende loop daar, en niet eerder ──────────
//
// Zij keek naar het schema en vroeg: "waarom staat er nu zondag pas weer
// een trainingsrun klaar in plaats van vrijdag? Volgens mij kom je zo niet
// aan de 4 per week."
//
// Ze heeft op allebei gelijk, en het antwoord stond nergens op het
// scherm. Haar weekplafond staat op drie loopdagen. Drie loopdagen in een
// week van zeven kán niet om de dag: de gaten tussen drie runs tellen
// samen altijd op tot zeven, dus is er altijd één gat van drie dagen.
// Donderdag naar zondag is dat gat. Het is geen fout in de planning maar
// een rekenkundige onvermijdelijkheid van het getal drie.
//
// Pas vanaf vier gaat de cadans van twee dagen aan, en dan is het grootste
// gat twee dagen en komt het gemiddelde op ongeveer 3,3 per week.
//
// Dat getal stond achter een knop die zij moest vinden, zonder dat ergens
// stond dat juist díe knop het om-de-dag-lopen aanzet. Een plan dat zijn
// eigen beperking niet uitlegt, laat de gebruiker denken dat het een fout
// is. Daarom rekent dit blok het voor, met de stand van de poort erbij:
// die vindt het nú niet verantwoord om zelf te verhogen, en waaróm hoort
// er net zo goed te staan als dát.
export function cadansUitleg({ plafond, verdict, dagen = [] }) {
  const loopdagen = dagen.filter(d => d.run && !d.run.isRace).map(d => d.date);
  const gaten = loopdagen.slice(1).map((d, i) => daysBetween(loopdagen[i], d));
  const grootste = gaten.length ? Math.max(...gaten) : null;

  // Het eerstvolgende gat van meer dan twee dagen: dát is de dag waar zij
  // naar kijkt als ze vraagt waarom het niet eerder is.
  const i = gaten.findIndex(g => g > 2);
  const sprong = i >= 0
    ? { van: loopdagen[i], naar: loopdagen[i + 1], dagen: gaten[i] } : null;

  const omDeDag = plafond >= 4;
  return {
    plafond,
    omDeDag,
    grootsteGat: grootste,
    sprong,
    kop: omDeDag
      ? 'Je loopt om de dag'
      : `Je plafond staat op ${plafond} loopdagen per week`,
    uitleg: omDeDag
      ? `Met ${plafond} loopdagen als plafond loopt het schema op een cyclus van twee `
        + 'dagen in plaats van op vaste weekdagen. Nooit twee dagen op rij, nooit meer '
        + 'dan één dag ertussen, en de trainingsdagen schuiven door de week heen.'
      : `Drie loopdagen in een week van zeven kunnen niet om de dag. De gaten tussen `
        + 'drie runs tellen samen altijd op tot zeven dagen, dus er is er altijd één van '
        + 'drie'
        + (sprong
          ? ` — bij jou van ${fmtDag(sprong.van)} naar ${fmtDag(sprong.naar)}.`
          : '.')
        + ' Dat is geen fout in de planning; dat is wat het getal drie doet.',
    // Wat het oplevert als het plafond omhooggaat. Concreet, niet "meer".
    winst: omDeDag ? null
      : 'Zet je het plafond op 4, dan gaat de cadans van twee dagen aan: grootste gat '
        + 'twee dagen in plaats van drie, en gemiddeld 3,3 loopdagen per week in plaats '
        + 'van precies 3.',
    // En wat de poort ervan vindt. Die verhoogt het niet uit zichzelf, en
    // de reden daarvoor is geen detail: het blijkt vaak niet "je bent er
    // niet klaar voor" te zijn maar "er staan herstelchecks open".
    // Alleen relevant zolang het plafond ónder vier staat. Daarboven gaat
    // dit oordeel over een vijfde loopdag, en dat is niet de vraag die zij
    // stelde — dan leest het als een waarschuwing bij een schema dat
    // precies doet wat ze wilde.
    poort: (verdict && !omDeDag) ? {
      magVanzelf: !!verdict.canRaise,
      blokkades: verdict.blockers || [],
      regel: verdict.canRaise
        ? 'De poort vindt een extra loopdag nu verdedigbaar.'
        : `De poort verhoogt het niet uit zichzelf: ${(verdict.blockers || [])[0] || 'onbekend'}.`
          + ((verdict.blockers || []).some(b => /herstelcheck/.test(b))
            ? ' Let op waar dat aan ligt: er staan herstelchecks open. Dat is '
              + 'boekhouding, geen oordeel over je vorm — vul ze in en de telling '
              + 'klopt weer.'
            : ''),
    } : null,
    // Het plafond is een planningsgrens, geen dagelijkse veiligheidsklep.
    // Die laatste is de poort, en die blijft elke dag gewoon zijn werk
    // doen. Zonder die zin lijkt het verhogen van het plafond roekelozer
    // dan het is.
    nuance: 'Het plafond zegt hoeveel loopdagen het schema inplant. Of je op een '
      + 'bepaalde dag ook werkelijk mag lopen, beslist de poort elke ochtend opnieuw '
      + 'op je herstel — die blijft staan, wat het plafond ook is.',
  };
}

// ── Om de dag, los van de weekdagen ─────────────────────────────
//
// "Absoluut om de dag" kan niet op vaste weekdagen. In een week van zeven
// dagen passen hooguit drie loopdagen zonder dat er twee aan elkaar
// grenzen; bij vier zit er altijd een paar tegen elkaar aan — bij het
// oude patroon zaterdag en zondag. En precies dat paar blokkeert de poort
// daarna met "minstens één volle rustdag tussen twee runs". Vier vaste
// loopdagen per week betekent dus: elke week één geplande loop die niet
// doorgaat. Dat is geen schema maar een wekelijkse teleurstelling.
//
// De oplossing is de kalender loslaten. Lopen op een cyclus van twee
// dagen, verankerd op haar laatste echte loop, geeft precies wat ze
// vraagt: nooit twee dagen op rij, nooit meer dan één dag ertussen. Over
// een kalenderweek komt dat neer op afwisselend vier en drie loopdagen,
// gemiddeld 3,5 — en de trainingsdagen schuiven door de week.
//
// De lange loop blijft zo veel mogelijk in het weekend; de overige rollen
// wisselen elkaar af. Kracht komt op de tussenliggende dagen, om en om,
// zodat er ook echte lege dagen overblijven.
const CADANS_ROLLEN = ['easy', 'sleutel', 'kort'];
function omDeDagPatroon({ vanaf, tot, anker, plafond }) {
  const map = new Map();
  const loopdagen = [];
  for (let d = addDays(anker, 2); d <= tot; d = addDays(d, 2)) {
    if (d >= vanaf) loopdagen.push(d);
  }

  let laatsteLang = null;
  let i = 0;
  for (const dag of loopdagen) {
    const wd = dayOfWeek(dag);
    const weekend = wd === 0 || wd === 6;
    if (weekend && (!laatsteLang || daysBetween(laatsteLang, dag) >= 6)) {
      laatsteLang = dag;
      map.set(dag, { kind: DAG.RUN, rol: 'lang',
        note: 'De langste loop van deze ronde — in het weekend, waar de tijd is.' });
    } else {
      const rol = CADANS_ROLLEN[i++ % CADANS_ROLLEN.length];
      map.set(dag, { kind: DAG.RUN, rol,
        note: rol === 'sleutel'
          ? 'De sessie die deze ronde iets moet bewijzen.'
          : rol === 'kort'
            ? 'Kort en rustig; dit houdt de cadans erin en kost geen herstel.'
            : 'Rustige loop met versnellingen erachter.' });
    }
  }

  // De tussenliggende dagen: om en om kracht en echte rust. Kracht valt
  // zo altijd op de dag ná een loop en nooit op de dag ervóór.
  let tussen = 0;
  for (let d = vanaf; d <= tot; d = addDays(d, 1)) {
    if (map.has(d)) continue;
    const krachtdag = tussen++ % 2 === 0;
    map.set(d, krachtdag
      ? { kind: DAG.KRACHT, rol: null,
        note: 'Krachttraining. Zwaar en kort — op de dag ná een loop.' }
      : { kind: DAG.RUST, rol: null,
        note: 'Echte rustdag. Alleen het circuit van acht minuten.' });
  }

  map.cadans = true;
  map.plafond = plafond;
  return map;
}

// ── Wanneer valt haar laatluteale week? ─────────────────────────
//
// Berekend uit haar eigen cyclushistorie: de mediane lengte van de
// afgelopen cycli, geteld vanaf de laatste start. Zonder historie geen
// venster — dan staat er niets in plaats van een aanname van 28 dagen.
export function luteaalVenster({ currentDate = todayLocal(), tot = null } = {}) {
  const starts = [];
  for (let d = 0; d <= 400; d += 1) {
    const datum = addDays(currentDate, -d);
    const dag = cycleDayOf(datum, { asOf: currentDate });
    if (dag === 1) starts.push(datum);
  }
  const uniek = [...new Set(starts)].sort();
  if (!uniek.length) {
    return { known: false, why: 'Geen menstruatiestarts geregistreerd, dus geen venster te berekenen.' };
  }
  const lengtes = [];
  for (let i = 1; i < uniek.length; i++) {
    const n = daysBetween(uniek[i - 1], uniek[i]);
    if (n >= 20 && n <= 40) lengtes.push(n);
  }
  const lengte = lengtes.length
    ? [...lengtes].sort((a, b) => a - b)[Math.floor(lengtes.length / 2)]
    : null;
  if (!lengte) {
    return { known: false, lastStart: uniek[uniek.length - 1],
      why: 'Eén start bekend; er zijn er twee nodig om een cycluslengte te meten.' };
  }
  const laatste = uniek[uniek.length - 1];
  const vensters = [];
  const einde = tot || addDays(currentDate, 120);
  for (let k = 0; k < 8; k++) {
    const start = addDays(laatste, lengte * k);
    // De laatste zes dagen vóór de volgende menstruatie.
    const van = addDays(start, lengte - 6);
    const totDag = addDays(start, lengte - 1);
    if (totDag < currentDate) continue;
    if (van > einde) break;
    vensters.push({ van, tot: totDag, volgendeStart: addDays(start, lengte) });
  }
  return { known: true, cycleLength: lengte, lastStart: laatste,
    cycles: uniek.length, windows: vensters };
}

const inVenster = (datum, vensters) =>
  (vensters || []).some(v => datum >= v.van && datum <= v.tot);

// ── Het niveau waar de weken op bouwen ──────────────────────────
//
// Startpunt is wat ze aantoonbaar verdraagt; daarna één niveau per
// opbouwweek, en niet in de luteale week of de taper. Eén stap per week is
// bewust traag: twee variabelen tegelijk omhoog is precies hoe je niet
// weet waar een terugslag vandaan kwam.
function niveauVoorWeek({ basis, weekIndex, fase }) {
  if (fase === FASE.TAPER.id || fase === FASE.RACE.id) return basis + 1;
  if (fase === FASE.LUTEAAL.id) return basis;
  return Math.min(20, basis + weekIndex);
}

// ── De sleutelsessie bestond niet ───────────────────────────────
//
// WAT ER MIS WAS
//
// De intensiteitskaart hield haar voor dat 80% van haar loopminuten
// rustig hoort te zijn en dat ze op 31% zat. Terechte meting. Maar toen
// ik narekende wát het schema per dag vóórschrijft, stond er op élke dag
// "mik op 106–132 bpm" — ook op de dagen die sleutelsessie heten. Geen
// 80/20 dus, maar 100/0: er was helemaal geen kwaliteitssessie.
//
// De oorzaak zit in de bibliotheek: op haar niveaus bestaan alleen
// EASY_ECONOMY, DURABILITY en RECOVERY. Vraagt vormVoor om een
// RACE_SPECIFIC vorm, dan vindt hij niets, en de terugval pakt de
// zwaarste vorm die er wél is — een easy-sessie. Stilletjes, want een
// terugval die niet zegt dat hij terugvalt ziet er net zo uit als een
// keuze.
//
// Zij werd dus gemeten langs een verdeling die haar schema nooit heeft
// aangeboden. Dat is de vervelendste soort: het verwijt klopte wel, de
// mogelijkheid om het anders te doen ontbrak.
//
// WAT ER NU GEBEURT
//
// De sleutelsessie wordt hier gebouwd in plaats van opgezocht. Korte
// blokken op werkhartslag met ruime wandelpauzes — bewust en kort, één
// keer per week, zoals de kaart zelf adviseert. De vorm komt van haar
// eigen easy-sessie zodat de dosering bij haar belastbaarheid past; wat
// verandert is de intensiteit van het blok en de lengte van de pauze.
export const KWALITEIT_BLOK_MIN = 2;
function kwaliteitsVorm({ basis, weekIndex, anker = null }) {
  // ── Op tempo in plaats van op hartslag ────────────────────────
  //
  // Zij vroeg: "kan ik niet gewoon op dit tempo trainen, en dat elke x dan
  // de hartslag wel omlaag gaat?" Dat kan, en het is als meting beter dan
  // wat hier stond.
  //
  // Dit voorschrift was "zes keer twee minuten op werkhartslag". Dan is de
  // hartslag de opdracht en het tempo de uitkomst, en moet zij onderweg
  // sturen op een getal dat traag reageert. Bovendien bewegen tempo én
  // hartslag dan allebei, en dan is geen enkele sessie met een andere te
  // vergelijken.
  //
  // Met een vast tempo is de hartslag de enige variabele, en dat is precies
  // het getal waarvan zij wil weten of het zakt. Zie tempoAnker.js.
  const s = anker?.known ? ankerSessie({ anker, weekIndex }) : null;
  if (s) {
    return {
      id: s.id,
      purpose: PURPOSE_ID.QUALITY_LITE,
      runMin: s.blokMin,
      walkMin: s.pauzeMin,
      reps: s.reps,
      minutes: s.minutes,
      duration: s.minutes,
      label: `${s.label} / ${s.pauzeMin} min wandelen`,
      ankerTempo: s.paceMin,
      ankerHoe: s.how,
      gebouwd: true,
      basisVan: basis?.id || null,
    };
  }

  // Zonder anker — zij heeft nog geen blok van vijf minuten gelopen dat
  // als meetlat kan dienen — blijft het voorschrift op hartslag. Beter een
  // sessie op hartslag dan een tempo dat uit niets is afgeleid.
  const reps = Math.min(6, 4 + Math.floor(weekIndex / 2));
  return {
    id: `kwaliteit_${reps}`,
    purpose: PURPOSE_ID.QUALITY_LITE,
    runMin: KWALITEIT_BLOK_MIN,
    walkMin: 2,
    reps,
    minutes: reps * (KWALITEIT_BLOK_MIN + 2),
    duration: reps * (KWALITEIT_BLOK_MIN + 2),
    label: `${reps} × ${KWALITEIT_BLOK_MIN} min op werkhartslag / 2 min wandelen`,
    gebouwd: true,
    basisVan: basis?.id || null,
  };
}

// ── De scherptesessie van de laatste week ───────────────────────
//
// Kort, en met het tempo van de racedag erin. Niet om fitter te worden —
// dat kan niet meer — maar om te weten hoe de eerste kilometer moet
// voelen. Zie de toelichting bij taperScherpte.
export const TAPER_IN_UIT_MIN = 8;
function taperSessie({ plan, dagenTot }) {
  const eerste = plan.km.find(k => !k.sprint);
  const slot = [...plan.km].reverse().find(k => !k.sprint);
  if (!eerste) return null;
  // Dichter bij de race minder werk: drie blokken op vier dagen, twee op
  // twee dagen. Het doel is herinneren, niet trainen.
  const reps = dagenTot >= 4 ? 3 : 2;
  const minuten = TAPER_IN_UIT_MIN * 2 + reps * 4 + 4;
  return {
    id: `taper_${reps}`,
    purpose: PURPOSE_ID.TAPER,
    runMin: 3,
    walkMin: 1,
    reps,
    minutes: minuten,
    duration: minuten,
    continuous: false,
    label: `${TAPER_IN_UIT_MIN} min inlopen · ${reps} × 3 min op ${eerste.pace}/km `
      + `· 2 × 2 min op ${slot.pace}/km · ${TAPER_IN_UIT_MIN} min uitlopen`,
    // ── De uitleg moet bij het tempo passen ───────────────────
    //
    // Hier stond: voelt het belachelijk traag? Precies goed. Dat was
    // geschreven toen in dit vak 8:50/km verscheen, uit de projectie van
    // haar laatste tijdrit. Nu de tempoband de bron is staat er 6:37, en
    // dat voelt niet traag — dat is bijna haar snelste kilometer van het
    // seizoen. Dezelfde tekst zou haar dan vertellen dat ze iets fout
    // doet terwijl het precies klopt.
    taperHoe: `Kijk naar je tempo, niet naar je hartslag — dit is een ijking, geen `
      + `inspanningstest. ${eerste.pace}/km is wat je zaterdag in kilometer 1 wilt `
      + 'voelen: stevig werk, maar je kunt nog in korte stukjes praten. Het mag niet '
      + 'als afzien voelen. Doet het dat wel, dan is dat de nuttigste informatie van '
      + 'deze week — dan start je zaterdag rustiger en pak je je tijd na het strand.'
      + (eerste.hrTot
        ? ` Je hartslag mag hier naar ${eerste.hrTot}; hoger is niet verkeerd, het `
          + 'zegt alleen dat dit tempo zaterdag te vroeg begint.'
        : ''),
    doelHrEigen: eerste.hrTot || null,
    gebouwd: true,
  };
}

function vormVoor({ niveau, rol, fase, weekIndex = 0, anker = null }) {
  // Een dag die "sleutel" heet en een gewone easy-loop oplevert, is geen
  // sleutelsessie maar een stille terugval — precies waar de toelichting
  // bij kwaliteitsVorm over gaat. Dat gebeurde in de ritmefase: daar viel
  // de sleuteldag terug op EASY_ECONOMY, en stond er twaalf minuten
  // doorlopend op een dag die als enige kwaliteit moest dragen.
  //
  // De ankersessie is bovendien geen zware prikkel maar een meting: vier
  // blokken van drie minuten op een tempo dat zij al liep, met wandelen
  // ertussen. Die hoort ook in de ritmefase thuis, want zonder herhaling
  // is er geen trend te meten — en herhaling is het hele punt.
  const doel = rol === 'lang' ? PURPOSE_ID.DURABILITY
    : rol === 'sleutel'
      ? (fase === FASE.TAPER.id ? PURPOSE_ID.EASY_ECONOMY : PURPOSE_ID.RACE_SPECIFIC)
      : PURPOSE_ID.EASY_ECONOMY;

  const opNiveau = sessionsAtLevel(niveau, { purpose: doel });
  if (opNiveau.length) return opNiveau[0];
  // Niets op dit niveau met dit doel: pak de zwaarste eronder met hetzelfde
  // doel, en anders de zwaarste vorm die er sowieso is.
  const eronder = sessionsUpTo(niveau, { purpose: doel });
  if (eronder.length) return eronder[eronder.length - 1];
  const alles = sessionsUpTo(niveau);
  const terugval = alles.length ? alles[alles.length - 1] : null;
  // Werd er om een racespecifieke vorm gevraagd en is die er niet, dan is
  // een easy-sessie geen geldige terugval: dan verdwijnt de enige harde
  // sessie van de week zonder dat iemand het ziet. Bouw hem.
  if (doel === PURPOSE_ID.RACE_SPECIFIC) {
    return kwaliteitsVorm({ basis: terugval, weekIndex, anker });
  }
  return terugval;
}

// Minuten per kilometer als 9:30.
function fmtTempo(min) {
  if (min == null || !Number.isFinite(min)) return null;
  const t = Math.round(min * 60);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}/km`;
}

// Een datum zoals je hem tegen iemand zegt: "maandag 9 november". Een
// ISO-datum in een zin die uitlegt waarom je vandaag niet loopt is de
// lezer niet behulpzaam.
const MAANDEN_NL = ['januari', 'februari', 'maart', 'april', 'mei', 'juni',
  'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
function fmtDag(datum) {
  if (!datum) return '—';
  const [, m, d] = datum.split('-');
  return `${NL_DAYS[dayOfWeek(datum)]} ${Number(d)} ${MAANDEN_NL[Number(m) - 1]}`;
}

function omschrijf(vorm) {
  if (!vorm) return null;
  if (vorm.label && vorm.gebouwd) return vorm.label;
  if (vorm.continuous) return `${vorm.runMin} min doorlopend`;
  const f = (m) => (Number.isInteger(m) ? `${m}` : String(m).replace('.', ','));
  return `${f(vorm.runMin)} min lopen / ${f(vorm.walkMin)} min wandelen × ${vorm.reps}`;
}

// ── De krachtdagen ──────────────────────────────────────────────
//
// Twee per week, en bewust zwaar en kort: krachttraining verbetert de
// loopeconomie met enkele procenten in zes tot acht weken, en dat is meer
// dan haar aerobe systeem in deze vijf weken kan opleveren. Lichte hoge
// herhalingen doen dat niet; vijf zware herhalingen wel.
const KRACHT_A = {
  naam: 'Benen zwaar',
  oefeningen: [
    'Goblet squat — 3 × 5, zwaarder dan vorige keer',
    'Bulgarian split squat — 3 × 6 per been',
    'Kuitheffen staand — 3 × 15, langzaam omlaag',
    'Hip thrust — 3 × 8',
  ],
  waarom: 'Je kuit en achillespees zijn de grootste veer in je pas. Dit is de '
    + 'snelste weg naar hetzelfde tempo bij een lagere hartslag.',
};
// ── Kracht in de laatste dagen voor een race ────────────────────
//
// Dit miste. Op woensdag, drie dagen voor Ameland, stond "Benen zwaar —
// goblet squat zwaarder dan vorige keer". Dat is de goede training in de
// opbouw en de verkeerde nu: zware beenkracht geeft 24 tot 72 uur spier-
// schade, en dat venster loopt precies tot zaterdag. Ze zou met trage
// benen aan de start staan en niet weten waarom.
//
// De oefeningen gaan er niet uit — de beweging zelf houdt de pas scherp —
// maar het gewicht en het volume wel. Geen extra belasting, weinig
// herhalingen, en bewust stoppen voordat het ergens trekt.
export const KRACHT_TAPER = {
  naam: 'Benen wakker maken',
  oefeningen: [
    'Squat zonder gewicht — 2 × 8, rustig omlaag, vlot omhoog',
    'Uitstap naar voren — 2 × 6 per been, zonder gewicht',
    'Kuitheffen staand — 2 × 10, op je eigen gewicht',
    'Heupbrug — 2 × 10',
  ],
  waarom: 'Dit is geen krachttraining meer maar een wake-up. Zwaar tillen deze week '
    + 'kost je zaterdag benen: spierschade van zware squats duurt één tot drie dagen '
    + 'en dat loopt tot de race. Je wint er nu niets meer mee, je kunt er wel iets '
    + 'mee verliezen. Voelt het te makkelijk? Dat is de bedoeling.',
  licht: true,
};

const KRACHT_B = {
  naam: 'Romp en achterkant',
  oefeningen: [
    'Deadlift of romanian deadlift — 3 × 6',
    'Eenbenig kuitheffen — 3 × 12 per been',
    'Plank met beenlift — 3 × 30 sec',
    'Side plank — 2 × 30 sec per kant',
  ],
  waarom: 'Een romp die niet meebeweegt, verspilt geen energie bij elke pas.',
};

// ── Welke krachtsessie hoort bij deze dag? ──────────────────────
//
// Het weekpatroon heeft een voorkeur (woensdag benen, anders romp), maar
// twee regels van Cathelijne gaan daarvoor:
//
//   geen kracht op een spiergroep die nog spierpijn heeft
//   geen zware beentraining op de dag voor een duurloop
//
// Beide staan in spierpijn.js, zodat Vandaag en deze kaart hetzelfde
// antwoord geven. In de taperweek blijft het de lichte versie — die
// regel is strenger en gaat voor.
//
// Alleen voor vandaag en eerder wordt de spierpijn gelezen: op een dag
// in de toekomst is nog niet bekend wat er pijn doet, en een plan dat
// vooruit doet alsof dat wél bekend is, verzint iets.
function krachtVoorDag({ datum, currentDate, logs, fase,
  voorkeur = 'B', morgenDuurloop = false }) {
  if (fase === FASE.TAPER.id) return KRACHT_TAPER;
  const pijn = datum === currentDate
    ? (() => { try { return spierpijnBeeld({ currentDate, logs }); }
      catch { return null; } })()
    : null;
  const keuze = krachtKeuze({ spierpijn: pijn, morgenDuurloop, voorkeur });
  if (keuze.licht) {
    return { ...KRACHT_TAPER, naam: 'Kracht zonder gewicht',
      waarom: keuze.waarom || KRACHT_TAPER.waarom };
  }
  const basis = keuze.kant === 'A' ? KRACHT_A : KRACHT_B;
  return keuze.waarom
    ? { ...basis, waarom: `${keuze.waarom} ${basis.waarom}` }
    : basis;
}

// ── Slaap, eten en rust per dag ─────────────────────────────────
function dagdoelen({ kind, rol, fase, drift, dagVoorSleutel, brandstof }) {
  const slaap = dagVoorSleutel || kind === DAG.RUN ? 8.5 : 8;
  const doelen = [];

  doelen.push({
    id: 'slaap',
    label: 'Slaap',
    waarde: `${String(slaap).replace('.', ',')} uur`,
    waarom: dagVoorSleutel
      ? 'Morgen is de sessie die iets moet bewijzen; de nacht ervoor telt meer dan de nacht erna.'
      : 'Onder de zeven uur blijft je hartslag hoger en herstel je minder van wat je deed.',
  });

  // Eten: hangt aan de bevinding dat haar rusthartslag oploopt terwijl ze
  // afvalt. Zolang dat zo is, is dit de knop met de meeste opbrengst.
  // De gekozen gewichtsfase wint van de afleiding uit de drift: als zij
  // bewust voor afvallen kiest, hoort daar het bijpassende advies bij en
  // niet een herhaald pleidooi om te stoppen.
  const gekozen = brandstof?.phase || null;
  const tekort = gekozen === GEWICHT.AFVALLEN
    || (!gekozen && drift?.known
      && (drift.direction === 'omhoog' || drift.direction === 'sterk_omhoog'));
  if (kind === DAG.RUN || kind === DAG.RUN_KRACHT || kind === DAG.RACE
    || kind === DAG.LOSMAKEN) {
    doelen.push({
      id: 'eten',
      label: 'Eten',
      waarde: 'Koolhydraten vóór en ná',
      waarom: tekort
        ? 'Je rusthartslag loopt op terwijl je afvalt. Op een loopdag niet in tekort: '
          + 'iets met koolhydraten 1–2 uur ervoor, en binnen een uur erna eten met eiwit erbij.'
        : 'Iets met koolhydraten 1–2 uur vooraf, en binnen een uur erna eten met eiwit erbij.',
    });
  } else {
    doelen.push({
      id: 'eten', label: 'Eten',
      waarde: brandstof?.line
        || (tekort ? 'Onderhoud, niet in tekort' : 'Normaal, eiwit op peil'),
      waarom: brandstof?.why
        || (tekort
          ? 'Houd je gewicht vast tot na 12 december. Je kunt geen motor bouwen in een tekort, '
            + 'en je rusthartslag laat zien dat je er nu in zit.'
          : 'Rond de 100 gram eiwit; dat is wat je krachttraining laat landen.'),
    });
  }

  if (kind === DAG.RUST) {
    doelen.push({ id: 'rust', label: 'Rust', waarde: 'Echt rust',
      waarom: 'Een rustdag is geen lege dag in het schema; het is de dag waarop de '
        + 'training van gisteren pas effect krijgt.' });
  }
  if (fase === FASE.LUTEAAL.id) {
    doelen.push({ id: 'cyclus', label: 'Cyclus', waarde: 'Laatluteale week',
      waarom: 'Je hartslag ligt deze week drie tot acht slagen hoger bij hetzelfde tempo. '
        + 'Lees een "slechtere" sessie deze week niet als vormverlies.' });
  }
  return doelen;
}

// ── Wat er per dag in te vullen is ──────────────────────────────
//
// Niet alles elke dag: een formulier dat je niet invult levert minder op
// dan drie velden die je wel invult. De vaste drie staan er altijd, de
// rest hangt aan wat die dag gebeurt.
export const INVOER = {
  hr_rest: { label: 'Rusthartslag', type: 'getal', eenheid: 'bpm',
    waarom: 'Het informatiefste getal dat je de app kunt geven: het zegt vóór je de '
      + 'deur uitgaat hoe de dag eruitziet, en over weken of je opbouw klopt.' },
  weight: { label: 'Gewicht', type: 'getal', eenheid: 'kg',
    waarom: 'Nu de vraag is of je in tekort zit, is het verloop belangrijker dan het getal.' },
  sleep_hours: { label: 'Slaapuren', type: 'getal', eenheid: 'uur',
    waarom: 'Samen met je rusthartslag de beste voorspeller van hoe je sessie gaat vallen.' },
  sleep_quality: { label: 'Slaapkwaliteit', type: 'schaal3',
    opties: ['slecht', 'matig', 'goed'], waarom: 'Uren zeggen niet alles.' },
  energy: { label: 'Energie', type: 'schaal3', opties: ['laag', 'matig', 'goed'],
    waarom: 'Je eigen oordeel telt mee in de poort die bepaalt of er vandaag opgebouwd mag worden.' },
  stress_load: { label: 'Spanning vandaag', type: 'schaal3',
    opties: ['rustig', 'druk', 'overbelast'],
    waarom: 'Op 7 oktober zag je het zelf: één stressvolle dag plus een slechte nacht gaf '
      + 'vijf slagen hogere rusthartslag en een mindere sessie. Werkstress telt mee als belasting.' },
  fuel_quality: { label: 'Genoeg gegeten', type: 'schaal3',
    opties: ['te weinig', 'genoeg', 'ruim'],
    waarom: 'Op Mounjaro vertelt je eetlust je niet dat je te weinig binnenkrijgt. '
      + 'Dit is het enige wat dat zichtbaar maakt.' },
  carbs_around_run: { label: 'Koolhydraten rond je loop', type: 'ja_nee',
    waarom: 'Met en zonder naast elkaar leggen is de enige manier om te zien of het bij jou uitmaakt.' },
  training_rpe: { label: 'Hoe zwaar voelde het (1–10)', type: 'getal',
    waarom: 'Dezelfde sessie die lichter gaat voelen is vooruitgang die nog niet in je tempo zit.' },
  training_legs: { label: 'Benen', type: 'keuze', opties: ['fris', 'zwaar', 'stram'],
    waarom: 'Zware benen twee sessies op rij is een vroeger signaal dan je hartslag.' },
  training_could_more: { label: 'Had je meer gekund', type: 'keuze',
    opties: ['ja', 'beetje', 'nee'],
    waarom: 'Bepaalt mede of de volgende sessie een stap omhoog mag doen.' },
  recovery_check: { label: 'Herstelcheck (24–48u na je loop)', type: 'keuze',
    opties: ['good', 'ok', 'bad'],
    waarom: 'Dit is de maat waar je hele opbouw aan hangt. Zonder dit antwoord is elk advies een gok.' },
  headache_severity: { label: 'Hoofdpijn (0–3)', type: 'getal',
    waarom: 'Je vroegste waarschuwing, en bij jou vaker hormonaal dan post-exertioneel — '
      + 'daarom telt hij alleen als PEM-signaal als er een training aan voorafging.' },
  alcohol_had: { label: 'Alcohol', type: 'ja_nee',
    waarom: 'Verhoogt je rusthartslag de nacht erna en verstoort je diepe slaap.' },
  cycle_day_one: { label: 'Eerste dag menstruatie', type: 'ja_nee',
    waarom: 'Hiermee kan de app je laatluteale week vooruit berekenen en er geen zware '
      + 'sessies in plannen.' },
  strength_done: { label: 'Kracht gedaan', type: 'ja_nee', waarom: 'Twee per week is het doel.' },
};

const DAGELIJKS = ['hr_rest', 'sleep_hours', 'sleep_quality', 'energy', 'stress_load',
  'fuel_quality'];
const NA_LOOP = ['training_rpe', 'training_legs', 'training_could_more', 'carbs_around_run'];

function invoerVoor({ kind, gelopen, dagNaLoop }) {
  const velden = [...DAGELIJKS];
  if (kind === DAG.RUN || kind === DAG.RUN_KRACHT || kind === DAG.RACE
    || kind === DAG.LOSMAKEN || gelopen) {
    velden.push(...NA_LOOP);
  }
  if (dagNaLoop) velden.push('recovery_check', 'headache_severity');
  if (kind === DAG.KRACHT || kind === DAG.RUN_KRACHT) velden.push('strength_done');
  velden.push('weight');
  return [...new Set(velden)];
}

// ── Het plan ────────────────────────────────────────────────────
export function racePlan({ currentDate = todayLocal(), logs = {}, raceDate = null,
  raceName = 'Ameland Adventure Run', taperDays = 6,
  raceKm = null, raceSec = null, raceTerrain = null,
  raceBand = { van: 6.5, tot: 7.0 } } = {}) {
  const race = raceDate || null;
  if (!race || race < currentDate) {
    return { known: false, why: 'Geen racedatum in de toekomst om naartoe te werken.' };
  }

  const workouts = loadWorkouts();
  const agenda = loadAgenda();
  const gelopenOp = new Set(workouts.filter(w => w?.date).map(w => w.date));
  const proven = provenStructure({ logs, currentDate });

  // ── Het basisniveau ─────────────────────────────────────────
  //
  // provenStructure kijkt naar verdragen sessies mét een herstelcheck
  // erna. Dat is de strengste en beste bron, maar hij valt stil zodra die
  // checks ontbreken — en dan zou dit plan op niveau 1 beginnen: één
  // minuut lopen, voor iemand die kilometers aaneen loopt. Daarom een
  // terugval op het langste gemeten loopblok van de afgelopen vier weken.
  // Minder streng, en daarom alleen als er niets beters is.
  const gemetenNiveau = levelForBlock(langsteBlokMinuten({ workouts, currentDate }));
  const basisNiveau = Math.max(1, proven?.level || 0, gemetenNiveau);
  const drift = restingDrift({ currentDate });
  const pem = pemFreeWeeks({ logs, currentDate });
  const luteaal = luteaalVenster({ currentDate, tot: race });
  const brandstof = fuelLine({ currentDate, raceDate: race });
  // Wat een trainer verwacht dat deze vijf weken opleveren, op racetempo
  // en op dit terrein. Niet de doorgetrokken meetlijn — zie
  // progressExpectation.js voor waarom dat iets anders is.
  const verwachting = raceExpectation({ currentDate, raceDate: race,
    distanceKm: raceKm || 5, terrain: raceTerrain || 'trail' });


  // ── De sessie van vandaag komt niet uit dit bestand ─────────
  //
  // Dit was de echte tegenstrijdigheid: Vandaag, Lichaam en Progressie
  // tonen alle drie de beslissing van de planner — met de herstelcheck,
  // de poort en de dosering van vandaag erin — en dit overzicht zette er
  // zijn eigen projectie naast. Vier schermen, twee antwoorden.
  //
  // Nu haalt het plan de dag van vandaag op bij diezelfde planner. Wat de
  // sjabloon voor vandaag wilde blijft zichtbaar als `templateRun`, zodat
  // te zien is waaróm er iets anders staat dan het weekpatroon.
  const vandaagSessie = (() => {
    try { return liveSessie({ log: logs[currentDate] || {}, logs, currentDate }); }
    catch { return null; }
  })();

  // ── De poort geldt ook hier ─────────────────────────────────
  //
  // Dit ging mis en zij zag het meteen: op Vandaag stond "hardlopen staat
  // vandaag op slot, weer vrij vanaf maandag", en op dit tabblad stond
  // doodleuk een loop voor vandaag. Ik nam `vandaagSessie.run` over zonder
  // naar de poort te kijken — terwijl de planner die sessie als vooruitblik
  // meegeeft, niet als opdracht voor nu.
  //
  // De poort is de beslissing. Staat lopen op slot, dan is vandaag hier
  // geen loopdag, en verschijnt de sessie op de dag dat hij vrijkomt.
  const poort = vandaagSessie?.gate || null;
  const loopVrij = !poort || poort.action === 'RUN_TODAY';
  const vrijVanaf = poort?.earliestRunDate && poort.earliestRunDate > currentDate
    ? poort.earliestRunDate : null;
  // Met haar gemeten rustige tempo erbij, anders kan het gewichtsvoordeel
  // niet in seconden per kilometer worden uitgedrukt en blijft er een
  // algemene zin staan waar een getal hoort.
  // easyRunPace is de beste bron, maar hij vraagt verdragen sessies mét
  // herstelcheck erna en valt dus stil zodra die ontbreken. Dan blijft er
  // een algemene zin staan waar een getal hoort. Daarom een terugval op
  // het gemeten tempo van haar loopblokken zelf.
  const easy = easyRunPace({ logs, currentDate });
  // Het racedoel in de vorm die prescribedPace verwacht; daar komt het
  // doeltempo uit, begrensd op wat uitvoerbaar is.
  const raceDoel = raceSec
    ? { distanceKm: raceKm, targetTimeSec: raceSec,
      targetPaceSecPerKm: raceKm ? raceSec / raceKm : null }
    : null;
  const tempoMin = (easy?.available ? easy.paceMin : null)
    ?? gemetenLooptempo({ workouts, currentDate });
  const gewicht = weightPlan({ currentDate, raceDate: race, easyPaceMin: tempoMin });

  // En het omgekeerde: wat vraagt haar wenstijd, en wanneer is dat er?
  // Zij vroeg het schema zo aan te passen dat 35:00 haalbaar wordt. Dat
  // kan niet — maar doen alsof zou erger zijn dan het niet kunnen. Hier
  // staat daarom het rekenwerk: welke efficiëntie hoort bij dat getal, en
  // op welke datum ligt die bij haar gemeten tempo van vooruitgang.
  const pad = doelPad({ currentDate, raceDate: race,
    targetSec: raceSec || 2100, distanceKm: raceKm || 5,
    hrCap: loadHrSettings().easyHigh ?? 145,
    terrain: raceTerrain || 'trail',
    raceHr: verwachting?.known ? verwachting.raceHr : null,
    weight: gewicht?.current ?? null, weightTarget: gewicht?.target ?? null });
  const taperVanaf = addDays(race, -taperDays);

  // Het weekpatroon volgt het plafond van de poort — één getal, één bron.
  //
  // Vanaf vier loopdagen kan dat niet meer op vaste weekdagen zonder dat
  // er twee runs tegen elkaar aan komen te liggen, en die blokkeert de
  // poort. Dan loopt het schema op een cyclus van twee dagen, verankerd
  // op haar laatste echte loop. Zie omDeDagPatroon().
  // ── Waar de cadans op vastzit ─────────────────────────────────
  //
  // Zij vroeg waarom 13 november ontbrak. De cadans was verankerd op haar
  // laatste gélopen training — 6 november — en telde van daaruit met
  // stappen van twee: 8, 10, 12, 14. Maar vandaag, de 11e, staat er ook
  // een loop: die komt van de dagkaart en niet uit het patroon. Dus liep
  // ze vandaag én morgen, twee dagen op rij, en daarna weer om de dag
  // vanaf de verkeerde voet.
  //
  // Twee dagen op rij is precies wat de poort daarna blokkeert, dus die
  // geplande donderdag zou alsnog niet doorgaan. Het anker hoort de
  // laatste dag te zijn waarop ze lóópt, en als dat vandaag is, dan
  // vandaag — dan volgt 13, 15, 17 in plaats van 12, 14, 16.
  // Het ankertempo: het snelste tempo dat zij aantoonbaar een blok lang
  // heeft vastgehouden. Eén keer berekend voor het hele plan, want een
  // meetlat die per dag verschuift meet niets.
  const anker = ankerTempo({ currentDate, workouts });

  // Waar haar drempel werkelijk ligt, uit wat zij volhield. Zie raceDag.js:
  // de CPET zegt 156, maar zij liep 45 minuten op gemiddeld 157 en hield
  // blokken van zeven minuten op 161-165. Het racevoorschrift hoort dat
  // getal te gebruiken en niet vt2 min zes, anders staat er "gemiddeld
  // rond 150" voor iemand die haar laatste twee races op 167 en 171 liep.
  const drempelNu = werkdrempel({ currentDate, workouts });

  // De indeling van de racedag, hier al berekend: de taperloopjes hebben
  // het openingstempo nodig om er iets mee te kunnen oefenen.
  // De band waarin zij wil uitkomen. Zij vroeg er expliciet om: deel de
  // race in dat ik op 6:30 tot 7:00 uitkom. Dat is geen schatting van de
  // app maar haar keuze, dus staat hij hier als instelling en niet als
  // uitkomst van een berekening.
  const raceDagPlan = raceIndeling({ currentDate, workouts, afstandKm: raceKm || 5,
    doelSec: raceSec || null, doelBand: raceBand });

  const plafond = runDayCeiling();
  const laatsteGelopen = workouts
    .filter(w => w?.date && w.date <= currentDate
      && (w.activityType === 'run' || w.activityType == null))
    .map(w => w.date).sort().slice(-1)[0] || addDays(currentDate, -2);
  const loptVandaag = loopVrij && !!vandaagSessie?.run;
  const laatsteLoop = loptVandaag ? currentDate : laatsteGelopen;
  const omDeDag = plafond >= 4;
  const cadans = omDeDag
    ? omDeDagPatroon({ vanaf: currentDate, tot: race, anker: laatsteLoop, plafond })
    : null;
  const patroon7 = weekPatroonVoor(plafond);
  // Eén lezer voor het patroon: op datum als de cadans loopt, anders op
  // weekdag. Drie plekken lazen dit los van elkaar; dat is precies hoe
  // twee schema's naast elkaar ontstaan.
  const patroonVoor = (datum) => (cadans
    ? (cadans.get(datum) || { kind: DAG.RUST, rol: null, note: 'Rustdag.' })
    : patroon7[dayOfWeek(datum)]);

  const dagen = [];
  const totaal = daysBetween(currentDate, race);
  let weekIndex = 0;
  let vorigeWeek = null;

  const ruilen = swapMap();
  // De sessie die achter de poort klaarstaat wordt één keer geplaatst.
  let wachtGeplaatst = false;

  for (let i = 0; i <= totaal; i++) {
    const datum = addDays(currentDate, i);
    const wd = dayOfWeek(datum);
    // De inhoud kan van een andere dag komen; de kalender blijft de
    // kalender. Fase, cyclusdag, taper en weekniveau horen bij de datum
    // waarop je staat, niet bij de dag waar de training vandaan kwam.
    const bronDatum = ruilen.get(datum) || datum;
    const geruild = bronDatum !== datum;
    const bronWd = dayOfWeek(bronDatum);
    // Weken lopen van zondag tot zaterdag; een nieuwe zondag is een nieuwe week.
    const weekStart = addDays(datum, -wd);
    if (vorigeWeek && weekStart !== vorigeWeek) weekIndex++;
    vorigeWeek = weekStart;

    const isRace = datum === race;
    const inTaper = !isRace && datum >= taperVanaf;
    const inLuteaal = !isRace && !inTaper && luteaal.known
      && inVenster(datum, luteaal.windows);

    const fase = isRace ? FASE.RACE.id
      : inTaper ? FASE.TAPER.id
        : inLuteaal ? FASE.LUTEAAL.id
          : i <= 10 ? FASE.RITME.id : FASE.OPBOUW.id;

    const patroon = patroonVoor(bronDatum);
    let kind = isRace ? DAG.RACE : patroon.kind;
    let rol = isRace ? 'race' : patroon.rol;
    // ── De racenotitie uit het raceplan, niet uit een vaste tekst ──
    //
    // Hier stond: "Eerste kilometer onder 140, duinen stevig wandelen."
    // Dat was waar toen zij net weer begon te lopen. Het is nu onjuist in
    // beide helften: ze loopt kilometer 1 op hartslag 163, en ze wandelt
    // de duinen niet — haar eigen parcoursdata laat zien dat ze daar
    // doorloopt op 6:46. Een vaste tekst naast een rekenend plan loopt
    // altijd uit elkaar; daarom leest deze nu uit het plan zelf.
    let note = isRace
      ? (raceDagPlan?.known ? `${raceName}. ${raceDagPlan.kop}` : `${raceName}.`)
      : patroon.note;

    // Een krachtdag in de taper draagt een lichte sessie; de notitie moet
    // dat zeggen, anders leest ze "zwaar en kort" bij oefeningen zonder
    // gewicht en denkt ze dat er iets mis is.
    if (inTaper && (kind === DAG.KRACHT || kind === DAG.RUN_KRACHT)) {
      note = 'Kracht zonder gewicht. Benen wakker maken, niets opbouwen.';
    }

    // In de taper verdwijnt de sleutelsessie en wordt de lange loop kort.
    if (inTaper && kind === DAG.RUN) {
      rol = 'kort';
      note = 'Kort en rustig, met vier versnellingen. Scherpte houden, niets opbouwen.';
    }
    // En een rustdag in de laatste week vóór de race wordt een kort
    // loopje, tenzij het de dag vóór de race is. Benen die vier dagen
    // niets doen zijn niet fris maar traag; wat de taper verlaagt is
    // volume, niet frequentie.
    // Maar nooit tegen een loopdag aan. De hele om-de-dag-cadans bestaat
    // om te voorkomen dat er twee loopdagen naast elkaar komen te liggen —
    // en dat is precies wat de poort daarna blokkeert. Een taperloopje
    // dat die regel breekt levert geen frisse benen op maar een dag die
    // alsnog niet doorgaat.
    const vorigeWasLoop = dagen.length
      && (dagen[dagen.length - 1].kind === DAG.RUN
        || dagen[dagen.length - 1].kind === DAG.RUN_KRACHT);
    const morgenBron = ruilen.get(addDays(datum, 1)) || addDays(datum, 1);
    const morgenKind = patroonVoor(morgenBron)?.kind;
    const volgendeWordtLoop = morgenKind === DAG.RUN || morgenKind === DAG.RUN_KRACHT;
    if (inTaper && !isRace && kind === DAG.RUST && daysBetween(datum, race) >= 2
      && !vorigeWasLoop && !volgendeWordtLoop) {
      kind = DAG.RUN;
      rol = 'kort';
      note = 'Kort loopje om de benen wakker te houden. In de laatste week kost '
        + 'stilzitten meer dan het oplevert.';
    }
    // ── Wat een taperloop moet doen ──────────────────────────
    //
    // Niet volume. De sjabloonsessie gaf hier "10 min lopen / 1,5 min
    // wandelen × 3" — vierendertig minuten, vier dagen voor een race, en
    // zonder één meter op racetempo.
    //
    // Wat er wél moet gebeuren is je benen laten voelen hoe snel je
    // zaterdag start. Zij wil op 7:50 openen en haar instinct zegt 6:50;
    // zonder referentie wint het instinct, want met startadrenaline voelt
    // te hard als rustig aan. Dus: kort inlopen, een paar blokken op het
    // tempo van de eerste kilometer en een paar op dat van het slot.
    const taperScherpte = inTaper && !isRace && kind === DAG.RUN
      && daysBetween(datum, race) >= 2;
    // In de luteale week geen sleutelsessie.
    if (inLuteaal && rol === 'sleutel') {
      rol = 'easy';
      note = 'Rustig in plaats van een sleutelsessie: deze week ligt je hartslag hoger.';
    }
    // ── De dag vóór de race ───────────────────────────────────
    //
    // Hier stond rust, wat het patroon ook zei, met de notitie "vandaag
    // valt er niets meer te winnen". Het eerste deel is waar; het tweede
    // niet helemaal. Te winnen valt er niets, maar wel te verliezen: een
    // dag volledig stilzitten laat de benen stijf aanvoelen op de
    // startlijn, en zij vroeg juist om frisse, snelle benen.
    //
    // Dit is dan ook geen training en telt niet mee in het weekplafond —
    // tien minuten losjes met drie korte versnellingen. Dat deze regel
    // hier staat en niet twintig regels hoger is het hele punt: ik had er
    // eerst een tweede regel bóven deze gezet, en toen overschreef deze
    // hem meteen weer. Eén dag, één plek die beslist.
    if (!isRace && daysBetween(datum, race) === 1) {
      kind = DAG.LOSMAKEN; rol = 'losmaken';
      note = 'Losmaken, geen training. Tien minuten rustig met drie keer vijftien '
        + 'seconden versnellen. Daarmee voelen je benen morgen wakker in plaats van stijf.';
    }

    // ── Vandaag en de poort: de planner wint van de sjabloon ──
    //
    // Dit hoort hier te staan, vóór de vorm van de sessie bepaald wordt.
    // Stond het eronder, dan bleef er op een dag die op slot gaat een
    // sessie zonder tempo achter: de dag heette rust en had toch een
    // loopblok. Dat is precies de soort tegenstrijdigheid die zij ziet.
    const isVandaag = datum === currentDate;
    const vanPlanner = isVandaag && loopVrij && vandaagSessie?.run ? vandaagSessie : null;
    if (vanPlanner) {
      kind = DAG.RUN;
      note = 'Dit is de sessie van de dagkaart zelf, inclusief je herstelcheck '
        + 'en de poort van vandaag.';
    }

    // Lopen op slot: vandaag geen loopdag, en de dagen tot de poort
    // opengaat ook niet. Wat er dan wél staat is wat de dag wél toelaat —
    // kracht of rust — en elke dag tot die datum zegt waarom, en wat de
    // blokkade opheft. Ook een dag die toch al geen loopdag was: dan is er
    // niets te schrappen, maar de vraag "mag ik vandaag lopen" verdient
    // hier hetzelfde antwoord als op Vandaag.
    // ── De volumerem hoort een racerweek niet dicht te zetten ──
    //
    // Vier dagen voor Ameland stond het plan op rust, rust, kracht, rust.
    // De poort blokkeerde op "46 min in zeven dagen tegen een basis van
    // 28" — de volumerem, die groei moet voorkomen.
    //
    // In een taper is dat de regel tegen zijn eigen bedoeling in. Het
    // volume dáált daar met opzet, en een scherpteloopje van twintig
    // minuten verlaagt het weektotaal in plaats van het te verhogen. Vier
    // dagen niets doen vóór een race maakt benen niet fris maar dood.
    //
    // De uitzondering is smal met opzet: alléén als élke blokkade over
    // volume gaat. Een slecht verdragen sessie, een PEM-signaal of een
    // ontbrekende herstelcheck blijft de poort dichthouden, taper of niet.
    const alleenVolume = !loopVrij
      && (poort?.blockers?.length ?? 0) > 0
      && poort.blockers.every(b => /min gelopen in de laatste zeven dagen/.test(b));
    const taperVrij = fase === FASE.TAPER.id && alleenVolume;
    // Het losmaakje van de dag vóór de race gaat nooit op slot. De poort
    // bewaakt trainingsbelasting, en twaalf minuten met drie korte
    // versnellingen is geen belasting. Zonder deze uitzondering kreeg
    // vrijdag de poorttekst mee — "de sessie die klaarstaat zodra de poort
    // opengaat" — op de dag dat er geen poort meer te wachten is.
    const losmaakDag = kind === DAG.LOSMAKEN;
    const opSlot = !loopVrij && !taperVrij && !losmaakDag
      && vrijVanaf && datum < vrijVanaf;
    if (opSlot && (kind === DAG.RUN || kind === DAG.RUN_KRACHT)) {
      kind = poort?.action === 'STRENGTH_TODAY' ? DAG.KRACHT : DAG.RUST;
      rol = null;
      note = poort?.action === 'STRENGTH_TODAY'
        ? 'Kracht in plaats van lopen, en een rustige wandeling erbij.'
        : 'Rust in plaats van de loopsessie die hier stond.';
    }
    if (opSlot) {
      // ── Welke reden staat erbij? ────────────────────────────
      //
      // Hier stond één reden, en dat was de verkeerde. Op 9 december
      // blokkeerden twee dingen tegelijk: haar herstelcheck van de run
      // van 8 december ontbrak, en haar loopminuten stonden boven de
      // basis. De kaart toonde alleen het volume — een reden waar ze
      // niets aan kan doen — en verzweeg de check die ze in dertig
      // seconden invult en die de poort meteen opent.
      //
      // Een poort met twee sloten moet beide sloten noemen, en het slot
      // dat zij zelf kan openen hoort voorop.
      const redenen = poort.blockers?.length ? poort.blockers
        : [poort.binding?.reason || poort.headline].filter(Boolean);
      note = `${note ? `${note} ` : ''}Hardlopen staat op slot: `
        + `${redenen.join('. ')}. Weer vrij vanaf ${fmtDag(vrijVanaf)}.`
        + (poort.binding?.unlock ? ` ${poort.binding.unlock}` : '');
    }
    // En de sessie die klaarligt komt op de eerste loopdag die weer mag.
    //
    // Niet op de poortdatum zelf als dat een rustdag is: dan zou er een
    // loopdag bíj komen die het weekpatroon niet heeft, precies wat het
    // ruilen van dagen ook niet mag doen. De poort zegt wannéér het weer
    // mag; het patroon zegt op welke dag er gelopen wordt.
    // Niet op het losmaakje van de dag voor de race. Dat is de eerste
    // loopdag na de poortdatum, dus hij werd ervoor uitgekozen — maar een
    // wachtende sessie van een half uur hoort niet op de dag vóór een
    // wedstrijd, en zeker niet met de tekst dat hij "klaarstaat zodra de
    // poort opengaat" terwijl er de volgende dag gestart wordt.
    const isVrijdag = !loopVrij && !wachtGeplaatst && !isRace && kind !== DAG.LOSMAKEN
      && !!vandaagSessie?.run && vrijVanaf && datum >= vrijVanaf
      && (kind === DAG.RUN || kind === DAG.RUN_KRACHT);
    if (isVrijdag) {
      wachtGeplaatst = true;
      note = 'De sessie die klaarstaat zodra de poort opengaat. Valt er tussendoor '
        + 'een respons tegen, dan kiest de coach opnieuw.';
    }

    const niveau = niveauVoorWeek({ basis: basisNiveau, weekIndex, fase });
    // Het losmaakje van de dag voor de race heeft zijn eigen vorm: tien
    // minuten en drie versnellingen. Door de sjabloonmolen zou hier een
    // sessie van een half uur uitkomen, en dat is geen losmaken.
    const losVorm = (kind === DAG.LOSMAKEN) ? {
      id: 'losmaken',
      purpose: PURPOSE_ID.TAPER,
      minutes: 12,
      duration: 12,
      continuous: true,
      label: '10 min rustig · 3 × 15 sec versnellen · 2 min uitlopen',
      taperHoe: 'Dit is geen training. Tempo doet niet mee, hartslag doet niet mee. '
        + 'De drie versnellingen zijn kort en vlot, niet voluit — je rent ze op gevoel '
        + 'en je stopt lang voordat het zwaar wordt. Daarna ben je klaar voor morgen.',
      gebouwd: true,
    } : null;

    const scherpteVorm = losVorm || (taperScherpte && raceDagPlan?.known
      ? taperSessie({ plan: raceDagPlan, dagenTot: daysBetween(datum, race) })
      : null);
    // Twee soorten taperloop, twee notities. Zonder dit onderscheid kreeg
    // het losmaakje van vrijdag de ijkingstekst mee, en stond er op de dag
    // vóór de race "ijking op racetempo" bij een sessie van tien minuten
    // zonder tempo. Derde keer dat één regel twee dagen beantwoordde.
    if (scherpteVorm && !losVorm) {
      rol = 'kort';
      note = 'IJking op racetempo. Niet om fitter te worden — dat kan niet meer — '
        + 'maar om te weten hoe de eerste kilometer zaterdag moet voelen.';
    }
    const vorm = scherpteVorm
      || ((kind === DAG.RUN || kind === DAG.RUN_KRACHT)
        ? vormVoor({ niveau, rol, fase, weekIndex, anker }) : null);

    // ── De racedag is ook een loopdag ─────────────────────────
    //
    // Hij had geen `vorm` en daarmee geen `run`, dus viel hij uit elke
    // lijst van loopdagen weg — ook uit de tabel die juist tót en met de
    // race moet lopen. De dag waar alles naartoe werkt stond nergens met
    // een tempo en een hartslag erbij.
    //
    // Tempo en hartslag komen hier uit raceExpectation en niet uit het
    // easy-voorschrift. Dat laatste zou 132 opleveren voor een wedstrijd:
    // haar easy-richtgebied, niet haar racehartslag. Eén bron voor de
    // raceverwachting, dezelfde die de rest van het scherm gebruikt.
    const raceVorm = isRace && verwachting?.known ? {
      id: 'race',
      minutes: Math.round(verwachting.mid.time),
      label: `${raceName} — ${raceKm || 5} km`,
      continuous: true,
      purpose: PURPOSE_ID.RACE_SPECIFIC,
      isRace: true,
    } : null;

    // ── Tijd op de benen op de lange dag ──────────────────────
    //
    // De race duurt bij haar tempo ongeveer drie kwartier. Haar
    // loopblokken bouwen in vijf weken niet naar drie kwartier aaneen —
    // dat zou roekeloos zijn — maar de duur van de inspanning moet er wél
    // een keer geweest zijn. Daarom op de lange dag een totaal aan tijd op
    // de benen: het loopblok plus wandelen tot dat totaal. Zo is de
    // racelengte bekend terrein zonder dat het aantal loopminuten
    // onverantwoord stijgt.
    const tijdOpBenen = rol === 'lang' && fase !== FASE.TAPER.id
      ? Math.min(60, 45 + weekIndex * 5) : null;

    const volgende = addDays(datum, 1);
    const volgendeBron = ruilen.get(volgende) || volgende;
    const volgendeIsSleutel = patroonVoor(volgendeBron)?.rol === 'sleutel'
      && fase === FASE.OPBOUW.id;
    // Staat morgen de langste loop van de week? Dan geen zware benen
    // vandaag — een regel van Cathelijne, en de reden is meetbaar: zware
    // beenkracht geeft 24 tot 72 uur spierpijn, en een duurloop op zulke
    // benen meet niets en kost wel.
    const volgendeIsDuurloop = patroonVoor(volgendeBron)?.rol === 'lang';
    const gisteren = addDays(datum, -1);
    const gisterenBron = ruilen.get(gisteren) || gisteren;
    const dagNaLoop = gelopenOp.has(gisteren)
      || (patroonVoor(gisterenBron)?.kind === DAG.RUN && datum > currentDate);

    const gelopen = gelopenOp.has(datum);
    const log = logs[datum] || null;

    // ── Tempo en hartslag: waarmee loop je het ────────────────
    //
    // Dit ontbrak, en het is precies wat je nodig hebt als je de deur
    // uitgaat: niet alleen de vorm maar ook hoe hard en op welke hartslag.
    // Beide uit dezelfde bronnen als de dagkaart — prescribedPace voor het
    // tempo (met de begrenzing op uitvoerbaar) en hrPrescription voor de
    // hartslag (rustig onder VT1, kwaliteit erboven).
    const loopDoel = vorm?.purpose === PURPOSE_ID.RACE_SPECIFIC ? 'FIVE_K_SPECIFIC'
      : vorm?.purpose === PURPOSE_ID.DURABILITY ? 'DURABILITY'
        : vorm?.purpose === PURPOSE_ID.QUALITY_LITE ? 'QUALITY_LITE'
          : fase === FASE.TAPER.id ? 'TAPER' : 'EASY_ECONOMY';
    // Op de racedag komen tempo en hartslag uit de raceverwachting en
    // niet uit het easy-voorschrift: dat laatste geeft haar rustige
    // richtgebied van 132, en een wedstrijd loop je niet op je easy-band.
    // Op een ijkingsdag staan de tempo's in de sessie zelf. Een los
    // easy-tempo erbij maakt er vier getallen van op één kaart — 8:50 en
    // 8:10 uit de blokken, 9:56 uit het easy-voorschrift en 9:22 uit het
    // sessiedoel — en dan weet niemand meer waarop hij moet lopen.
    // ── Eén tempo en één hartslag voor de racedag ─────────────
    //
    // De tabel "doel tegen uitkomst" liet op de racerij 8:45/km bij
    // hartslag 147 zien, terwijl de racekaart twee blokken hoger 6:45 bij
    // 163 voorschreef. Allebei uit dit bestand, allebei een ander
    // antwoord op dezelfde vraag. Het tempo kwam uit de verwachting
    // (teruggerekend vanaf haar laatste tijdrit) en de hartslag uit het
    // easy-model. Geen van beide hoort de race te beschrijven zodra zij
    // zelf een band heeft gekozen.
    const tempo = scherpteVorm ? null
      : isRace && raceDagPlan?.band?.known
        ? raceDagPlan.band.tempoGemMin
      : isRace && raceVorm
        ? verwachting.mid.pace
      : (kind === DAG.RUN || kind === DAG.RUN_KRACHT || kind === DAG.LOSMAKEN)
        ? (vanPlanner?.targetPace
          ?? prescribedPace({ purpose: loopDoel, goal: raceDoel, easy, logs, currentDate }).paceMin
          ?? tempoMin)
        : null;
    const voorschrift = (kind === DAG.RUN || kind === DAG.RUN_KRACHT) && !isRace
      ? hrPrescription({ purpose: loopDoel, logs, currentDate }) : null;
    const raceHrNu = drempelNu.known ? drempelNu.hr : verwachting?.raceHr;
    // ── Eén hartslagopdracht per dag ──────────────────────────
    //
    // Hier ging het bijna mis. Ik liet het doelgetal op de ijkingsdag naar
    // 163 gaan (het easy-alarm van 140 is onzin bij een sessie op
    // racetempo), maar de regel eróver bleef "zet je alarm op 140". Twee
    // getallen voor één opdracht, en dat is precies de fout die hier al
    // zo vaak de oorzaak was. De zone-test ving het.
    //
    // Het losmaakje heeft juist géén hartslagopdracht, en dat hoort er ook
    // te staan in plaats van een leeg vak: anders vult zij zelf iets in.
    const hartslag = isRace && raceDagPlan?.band?.known
      ? raceDagPlan.band.hrZin
      : isRace && raceVorm
        ? `Start rond ${raceHrNu - 8}, loop op naar ${raceHrNu + 4}, slot vrij`
      : kind === DAG.LOSMAKEN
        ? 'Hartslag doet vandaag niet mee'
        : vorm?.doelHrEigen
          ? `Hartslag mag naar ${vorm.doelHrEigen} · hoger zegt dat zaterdag `
            + 'te vroeg begint'
          : (kind === DAG.RUN || kind === DAG.RUN_KRACHT)
            ? (vanPlanner?.hrZone ?? voorschrift?.line)
            : null;

    // ── Wat zou deze sessie moeten opleveren? ─────────────────
    //
    // Niet teruggerekend vanaf haar wenstijd — dat getal komt uit de wens
    // en niet uit haar lichaam — maar vooruit vanaf haar gemeten
    // efficiëntie, met de bovenkant van wat per week haalbaar is. Naast
    // het doel staat wat ze dezelfde soort sessie de vorige keer liep.
    // Op de racedag staat de hartslag er als "start onder 140, gemiddeld
    // rond 150". Die regel uit laten lezen door hrUitVoorschrift zou 140
    // opleveren — het eerste getal — en dat is niet haar racehartslag.
    // Hier dus het getal zelf, uit dezelfde bron als het tempo.
    // Bij een rustige sessie is de doelhartslag het alarm dat zij op haar
    // horloge zet, niet VT1. Uit het voorschrift zelf, als getal — want de
    // zin begint sinds kort met het alarm en niet met het richtgebied, en
    // wie er een getal uit vist leest altijd het eerste.
    const doelHr = isRace && raceDagPlan?.band?.known
      ? raceDagPlan.band.gemRace.hr
      : isRace && raceVorm ? raceHrNu
        : voorschrift?.alarm ?? (hartslag ? hrUitVoorschrift(hartslag) : null);
    // En geen sessionTarget voor de race: dat rekent een easy-doeltempo
    // uit, terwijl het tempo van deze dag de raceverwachting zelf is.
    // Twee tempo's op één dag is precies wat hier niet moet staan.
    const doel = (!isRace && !scherpteVorm && hartslag && doelHr)
      ? sessionTarget({ date: datum, hr: doelHr, currentDate, workouts })
      : null;

    dagen.push({
      date: datum,
      dayName: NL_DAYS[wd],
      dayShort: NL_DAYS_SHORT[wd],
      weekIndex,
      daysToRace: daysBetween(datum, race),
      phase: fase,
      phaseLabel: (Object.values(FASE).find(f => f.id === fase) || FASE.RITME).label,
      kind, role: rol, note,
      // Afspraken van die dag, en wat ze voor de training betekenen. Zij
      // meldde een massage op donderdag om 13:00; dat hoort niet in de
      // code maar in haar gegevens, en daar leest dit het.
      agenda: agendaHoe({ datum, dagenTotRace: daysBetween(datum, race), lijst: agenda,
        heeftLoop: kind === DAG.RUN || kind === DAG.RUN_KRACHT || kind === DAG.RACE
        || kind === DAG.LOSMAKEN }),
      // Deze dag staat op slot door de poort, niet door het weekpatroon.
      // Zonder dat onderscheid is op het scherm niet te zien of een
      // rustdag een keuze is of een blokkade.
      gated: !!opSlot,
      gateReason: opSlot
        ? (poort.binding?.reason || poort.blockers?.[0] || poort.headline) : null,
      gateUntil: opSlot ? vrijVanaf : null,
      level: vorm ? niveau : null,
      // De racedag heeft geen trainingsvorm maar is wel een loopdag. Zonder
      // deze regel viel hij uit elke lijst van loopdagen — en dus ook uit
      // de tabel die juist tot en met de race moet lopen.
      // ── Dagsoort en sessie moeten het eens zijn ───────────────
      //
      // Dit ontbrak, en het leverde op 10 december een rustdag op met een
      // volledige ijkingssessie erin: "kind=rust" met daaronder 2 × 3 min
      // op 6:37/km. De oorzaak is de volgorde — de sessie wordt gebouwd
      // vóórdat de poort beslist of er gelopen mag worden — en die
      // volgorde is niet zomaar om te draaien, want de poort kijkt naar
      // wat er gepland staat.
      //
      // Dus hier de regel die het sluit: een dag die geen loopdag is,
      // draagt geen loopsessie. Eén plek, en hij geldt voor elke reden
      // waarom een dag geen loopdag meer is.
      run: ((vorm || raceVorm)
        && (kind === DAG.RUN || kind === DAG.RUN_KRACHT || kind === DAG.RACE
          || kind === DAG.LOSMAKEN)) ? {
        level: raceVorm ? niveau
          : (vanPlanner || isVrijdag)
            ? (vandaagSessie.chosenLevel ?? vandaagSessie.level ?? niveau) : niveau,
        description: raceVorm ? raceVorm.label
          : (vanPlanner || isVrijdag)
            ? vandaagSessie.run.description : omschrijf(vorm),
        minutes: raceVorm ? raceVorm.minutes
          : (vanPlanner || isVrijdag)
            ? vandaagSessie.run.duration : vorm.minutes,
        // Het loopblok apart van de sessieduur. "33 min" klinkt als veel
        // voor iemand met blokken van tien, maar die 33 is inclusief
        // wandelen — en het blok is wat haar belast. Zonder dit getal is
        // niet te zien of een sessie te zwaar is, en ook niet te testen.
        blockMin: raceVorm ? null
          : (vanPlanner || isVrijdag)
            ? (vandaagSessie.run.runMin ?? null)
            : (vorm.continuous ? vorm.runMin : (vorm.runMin ?? null)),
        continuous: raceVorm ? true
          : (vanPlanner || isVrijdag)
            ? !!vandaagSessie.run.continuous : !!vorm.continuous,
        // Hoe hard, en op welke hartslag.
        pace: tempo ? fmtTempo(tempo) : null,
        paceMin: tempo,
        hr: hartslag,
        // De doelhartslag als getal, naast de zin. Wie het getal uit de
        // zin moet vissen, krijgt op de racedag 140 uit "start onder 140,
        // gemiddeld rond 150" — het eerste getal in plaats van het
        // bedoelde. Eén plek bepaalt dit, en dat is hier.
        // Op een ijkingsdag is het easy-alarm (140) het verkeerde getal:
        // die sessie loopt op racetempo en dus boven dat alarm. Dan staat
        // er een doel dat de sessie zelf tegenspreekt.
        // Op een losmaakdag geen getal: de regel erboven zegt dat hartslag
        // vandaag niet meedoet, en dan hoort hier niets te staan waar zij
        // alsnog op gaat sturen.
        targetHr: kind === DAG.LOSMAKEN ? null : (vorm?.doelHrEigen || doelHr),
        // Het aantal herhalingen bij een intervalsessie. Zonder dit staat
        // er in een blokkolom "2 min" voor een sessie van zes keer twee —
        // het getal klopt per blok en bedriegt over de sessie.
        reps: raceVorm ? null
          : (vanPlanner || isVrijdag) ? (vandaagSessie.run.reps ?? null)
            : (vorm.reps ?? null),
        fromPlanner: !!vanPlanner || !!isVrijdag,
        waitingForGate: !!isVrijdag,
        taperHoe: vorm?.taperHoe || null,
        // Lopen, maar geen trainingsdag: twaalf minuten zonder tempo- of
        // hartslagdoel. Wie loopdagen telt, moet deze kunnen overslaan.
        losmaken: kind === DAG.LOSMAKEN,
        templateDescription: vorm ? omschrijf(vorm) : null,
        // De progressie die bij deze dag hoort: doeltempo bij de
        // voorgeschreven hartslag, en wat de vorige vergelijkbare sessie
        // werkelijk opleverde.
        target: doel?.known ? doel : null,
        targetWhy: doel?.known ? doel.why : (doel?.why || null),
        purpose: raceVorm ? raceVorm.purpose
          : (vanPlanner || isVrijdag) ? vandaagSessie.purpose : vorm?.purpose,
        isRace: !!raceVorm,
        // ── Versnellingen: het hele voorschrift, niet een vinkje ──
        //
        // Hier stond een boolean, en het scherm maakte daar zelf "6 × 12
        // sec versnelling erachter" van. Twee problemen. Het aantal stond
        // hardgecodeerd, dus in de taper — waar het er vier zijn — klopte
        // het niet. En het belangrijkste ontbrak: hoeveel rust er tussen
        // die versnellingen zit. Zij vroeg precies dat, en het antwoord
        // stond wel in stridesFor maar nergens op dit scherm.
        //
        // Nu komt het hele voorwerp mee uit stridesFor: dezelfde bron als
        // de dagkaart, met aantal, duur, herstel en de uitleg erbij.
        strides: scherpteVorm ? null
          : (vanPlanner || isVrijdag)
            ? (vandaagSessie.run.strides || null)
            : ((rol === 'easy' || rol === 'kort')
            ? stridesFor({ purpose: loopDoel, mayBuild: !opSlot })
            : null),
        timeOnFeet: tijdOpBenen,
        timeOnFeetWhy: tijdOpBenen
          ? `Vul aan met wandelen tot ${tijdOpBenen} minuten op de benen. De race duurt `
            + 'ongeveer drie kwartier; die duur moet bekend terrein zijn, zonder dat je '
            + 'loopminuten onverantwoord stijgen.'
          : null,
      } : null,
      // ── Welke krachtsessie, en waarom die ──────────────────
      //
      // Hier stond alleen de dag van de week: woensdag A, anders B. Dat
      // negeerde twee regels van haar coach die de app wél kon weten —
      // geen kracht op een spiergroep die nog spierpijn heeft, en geen
      // zware benen de dag voor een duurloop. De keuze komt nu uit
      // spierpijn.js, zodat Vandaag en deze kaart dezelfde kant kiezen.
      strength: (kind === DAG.KRACHT || kind === DAG.RUN_KRACHT)
        ? krachtVoorDag({ datum, currentDate, logs, fase,
          voorkeur: wd === 3 ? 'A' : 'B', morgenDuurloop: volgendeIsDuurloop })
        : null,
      challengeDay: challengeDayNumber(datum),
      cycleDay: cycleDayOf(datum, { asOf: currentDate }),
      lateLuteal: inLuteaal,
      targets: dagdoelen({ kind, rol, fase, drift, dagVoorSleutel: volgendeIsSleutel,
        brandstof }),
      inputs: invoerVoor({ kind, gelopen, dagNaLoop }),
      // Wat er werkelijk gebeurd is. Alleen voor vandaag en eerder; een
      // toekomstige dag heeft geen status, die heeft een voornemen.
      done: datum <= currentDate
        ? { run: gelopen, strength: !!log?.strength_done, logged: !!log }
        : null,
      isToday: datum === currentDate,
      isPast: datum < currentDate,
      // Geruild met welke dag, zodat het terug te draaien is en zichtbaar
      // blijft dat dit niet het oorspronkelijke patroon is.
      swappedWith: geruild ? bronDatum : null,
    });
  }

  return {
    known: true,
    raceDate: race,
    raceName,
    today: currentDate,
    daysToRace: daysBetween(currentDate, race),
    baseLevel: basisNiveau,
    baseLevelSource: proven?.basis || null,
    taperFrom: taperVanaf,
    luteal: luteaal,
    drift,
    pemFreeWeeks: pem.weeks,
    days: dagen,
    weeks: perWeek(dagen),
    warnings: planWaarschuwingen(dagen, { currentDate }),
    swaps: loadSwaps(),
    weight: gewicht,
    fuel: brandstof,
    expectation: verwachting,
    // De indeling van de racedag zelf: waar zit ze per kilometer, en hoe
    // lang houdt ze het vol als ze er voluit overheen gaat. Uit haar eigen
    // metingen, niet uit de CPET — zie raceDag.js.
    raceDag: raceDagPlan,
    // Wat haar cyclus op de racedag kost, uit haar eigen blokken. Zij
    // vroeg hierom; de app wist wel wélke fase het was maar nooit wat
    // die fase haar in hartslag kost. Zie cyclusEconomie.js.
    raceCyclus: faseOpDag({ datum: race, currentDate, workouts,
      gemHr: raceDagPlan?.band?.known ? raceDagPlan.band.gemRace.hr : null }),
    // Het vaste tempo waarop haar hartslag gevolgd wordt, en of die zakt.
    anker,
    ankerTrend: ankerTrend({ currentDate, workouts, anker }),
    // Waarom de volgende loop staat waar hij staat, en wat er verandert
    // als het weekplafond omhooggaat. Zij vroeg waarom er pas zondag weer
    // een run stond in plaats van vrijdag; dat antwoord hoort op het
    // scherm en niet alleen in de code.
    cadans: cadansUitleg({
      plafond,
      verdict: poort?.frequency
        || frequencyVerdict(trainingLoad(logs, currentDate), logs, currentDate),
      dagen,
    }),
    // Het pad naar haar wenstijd: wat hij vraagt en wanneer hij er is.
    goalPath: pad,
    // De ijksessie: één schone meting in plaats van zes weken schatten.
    // Hij staat op de eerste dag die aan alle voorwaarden voldoet, niet
    // op de eerstvolgende loopdag — een ijkpunt dat op een slechte dag
    // gemeten wordt, ijkt niets.
    calibration: ijksessie({ currentDate, dagen, logs, drift,
      hrCap: loadHrSettings().easyHigh ?? 145, workouts,
      benodigdeEf: pad?.known ? pad.required : null }),
    // Wat haar vooruitgang nu werkelijk remt, gemeten en op volgorde van
    // grootte. Dit stond nergens, en het was het antwoord op haar vraag
    // hoe ze méér progressie maakt: niet harder lopen, maar de knoppen
    // aanzetten die al in het plan staan en in het echt uitstaan.
    brakes: remmen({ currentDate, logs }),
    // `locksUntil` is de datum tot wanneer dit overzicht werkelijk dagen
    // op slot zet — leeg als de poort vandaag openstaat. Zonder dat
    // onderscheid zou de kaart "op slot" roepen op een dag dat er
    // gewoon gelopen mag worden.
    gate: poort ? { action: poort.action, headline: poort.headline, locksUntil: vrijVanaf,
      earliestRunDate: poort.earliestRunDate, binding: poort.binding || null,
      blockers: poort.blockers || [] } : null,
    levers: knoppen({ drift, proven, luteaal, dagen, currentDate, workouts, gewicht, poort, logs }),
    note: 'Wat je vandaag loopt komt van de dagkaart zelf — die weegt je herstelcheck, '
      + 'de poort en de dosering van vandaag mee. Dit overzicht tekent de weken eromheen, '
      + 'en wordt elke keer opnieuw gerekend uit wat er werkelijk gebeurd is.',
  };
}

// Het langste loopblok van de afgelopen vier weken, in minuten. Alleen
// blokken waarin werkelijk gelopen is: wandelen haalt hier het niveau
// omlaag en dat is precies de fout die de loopdichtheid eerder maakte.
function langsteBlokMinuten({ workouts, currentDate, dagen = 28 }) {
  let langste = 0;
  for (const w of workouts) {
    if (!w?.date || w.date > currentDate || daysBetween(w.date, currentDate) > dagen) continue;
    for (const l of (Array.isArray(w.laps) ? w.laps : [])) {
      if (l?.derivedKind === 'walk') continue;
      const sec = Number(l?.movingTime), m = Number(l?.distance);
      if (!sec || !m) continue;
      const mpm = m / (sec / 60);
      if (mpm < 95) continue;              // wandeltempo
      langste = Math.max(langste, sec / 60);
    }
  }
  return Math.round(langste * 10) / 10;
}

// Het mediane tempo van haar loopblokken, in minuten per kilometer.
// Alleen blokken waarin werkelijk gelopen is, net als bij het niveau.
function gemetenLooptempo({ workouts, currentDate, dagen = 42 }) {
  const tempos = [];
  for (const w of workouts) {
    if (!w?.date || w.date > currentDate || daysBetween(w.date, currentDate) > dagen) continue;
    for (const l of (Array.isArray(w.laps) ? w.laps : [])) {
      if (l?.derivedKind === 'walk') continue;
      const sec = Number(l?.movingTime), m = Number(l?.distance);
      if (!sec || !m || sec < 120) continue;
      const mpm = m / (sec / 60);
      if (mpm < 95) continue;
      tempos.push(1000 / mpm);
    }
  }
  if (!tempos.length) return null;
  const s = tempos.sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return +(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2).toFixed(2);
}

// ── Klopt het nog na een ruil? ──────────────────────────────────
//
// Een ruil verplaatst inhoud over de kalender, en de kalender heeft regels
// die niet meeschuiven. Dit zijn de vier die er bij haar toe doen; ze
// worden altijd gecontroleerd, ook zonder ruil, want een weekpatroon dat
// op een feestdag of een racedatum botst heeft hetzelfde probleem.
//
// Geen van deze meldingen blokkeert iets. Ze zeggen wat er gebeurt, en zij
// beslist — dat is de hele reden dat ruilen mogelijk is.
const ZWAAR = ['lang', 'sleutel'];

export function planWaarschuwingen(dagen, { currentDate = todayLocal() } = {}) {
  const uit = [];
  const toekomst = dagen.filter(d => d.date >= currentDate);

  // 1. Twee zware dagen op elkaar.
  for (let i = 1; i < toekomst.length; i++) {
    const a = toekomst[i - 1], b = toekomst[i];
    if (ZWAAR.includes(a.role) && ZWAAR.includes(b.role)) {
      uit.push({ id: `zwaar_${b.date}`, date: b.date, level: 'let op',
        text: `${a.dayShort} en ${b.dayShort} staan allebei als zware dag, op elkaar. `
          + 'Eén van de twee hoort minstens een dag later; twee prikkels zonder '
          + 'herstel ertussen is precies wat een terugslag geeft.' });
    }
  }

  // 2. Een gat van meer dan drie dagen zonder lopen.
  const loopdagen = toekomst.filter(d => d.run).map(d => d.date);
  for (let i = 1; i < loopdagen.length; i++) {
    const gat = daysBetween(loopdagen[i - 1], loopdagen[i]);
    if (gat > 3) {
      uit.push({ id: `gat_${loopdagen[i]}`, date: loopdagen[i], level: 'let op',
        text: `${gat} dagen tussen ${loopdagen[i - 1].slice(8)}-${loopdagen[i - 1].slice(5, 7)} `
          + `en ${loopdagen[i].slice(8)}-${loopdagen[i].slice(5, 7)} zonder lopen. `
          + 'Je economie zakte eerder juist in de weken met zulke gaten.' });
    }
  }

  // 3. Een week zonder echte rustdag.
  const perWeekIndex = new Map();
  for (const d of toekomst) {
    if (!perWeekIndex.has(d.weekIndex)) perWeekIndex.set(d.weekIndex, []);
    perWeekIndex.get(d.weekIndex).push(d);
  }
  for (const [, week] of perWeekIndex) {
    if (week.length < 6) continue;              // halve week aan het begin of eind
    if (!week.some(d => d.kind === DAG.RUST)) {
      uit.push({ id: `rust_${week[0].date}`, date: week[0].date, level: 'let op',
        text: `De week van ${week[0].date.slice(8)}-${week[0].date.slice(5, 7)} heeft geen `
          + 'echte rustdag meer. Een rustdag is geen lege dag in het schema; het is de '
          + 'dag waarop de training van gisteren pas effect krijgt.' });
    }
  }

  // 4. Een zware dag in de laatluteale week of vlak voor de race.
  for (const d of toekomst) {
    if (ZWAAR.includes(d.role) && d.lateLuteal) {
      uit.push({ id: `luteaal_${d.date}`, date: d.date, level: 'weet dit',
        text: `${d.dayShort} ${d.date.slice(8)}-${d.date.slice(5, 7)} valt in je laatluteale `
          + 'week. De sessie is hier al rustiger gemaakt; je hartslag ligt deze week '
          + 'drie tot acht slagen hoger bij hetzelfde tempo.' });
    }
    if (d.run && d.daysToRace > 0 && d.daysToRace <= 2) {
      uit.push({ id: `race_${d.date}`, date: d.date, level: 'weet dit',
        text: `Nog ${d.daysToRace} dag(en) tot de race. Wat je nu nog loopt is om los te `
          + 'blijven, niet om iets te winnen.' });
    }
  }

  return uit;
}

function perWeek(dagen) {
  const uit = new Map();
  for (const d of dagen) {
    if (!uit.has(d.weekIndex)) {
      uit.set(d.weekIndex, { index: d.weekIndex, from: d.date, to: d.date,
        phase: d.phase, phaseLabel: d.phaseLabel, runs: 0, strength: 0, minutes: 0 });
    }
    const w = uit.get(d.weekIndex);
    w.to = d.date;
    if (d.run) { w.runs++; w.minutes += d.run.minutes || 0; }
    if (d.strength) w.strength++;
    w.tel = w.tel || {};
    w.tel[d.phase] = (w.tel[d.phase] || 0) + 1;
  }
  // De fase van een week is die van de meeste dagen erin; een racedag wint
  // altijd, want een week met een race erin is de raceweek. Hiervoor nam
  // een week de fase van zijn eerste dag over, en dan heette de week waarin
  // de opbouw begint nog "ritme terug".
  for (const w of uit.values()) {
    const race = w.tel[FASE.RACE.id];
    const meeste = Object.entries(w.tel).sort((a, b) => b[1] - a[1])[0][0];
    const gekozen = race ? FASE.RACE.id : meeste;
    w.phase = gekozen;
    w.phaseLabel = (Object.values(FASE).find(f => f.id === gekozen) || FASE.RITME).label;
    delete w.tel;
  }
  return [...uit.values()];
}

// ── Aan welke knoppen kun je draaien? ───────────────────────────
//
// Geen algemene tips: alleen knoppen waarvan in háár gegevens te zien is
// hoe ze ervoor staan, met de huidige stand erbij. Een knop zonder meting
// is een mening.
function knoppen({ drift, proven, luteaal, dagen, currentDate, workouts, gewicht, poort, logs = {} }) {
  const uit = [];

  // 1. Frequentie — de grootste, en meetbaar.
  const laatste28 = workouts.filter(w => w?.date && w.date <= currentDate
    && daysBetween(w.date, currentDate) <= 28);
  const perWeek = +(laatste28.length / 4).toFixed(1);
  const gaten = [];
  const datums = [...new Set(laatste28.map(w => w.date))].sort();
  for (let i = 1; i < datums.length; i++) gaten.push(daysBetween(datums[i - 1], datums[i]));
  const grootsteGat = gaten.length ? Math.max(...gaten) : null;
  uit.push({
    id: 'frequentie', label: 'Vaker lopen',
    stand: `${perWeek} ${perWeek === 1 ? 'loopdag' : 'loopdagen'} per week in de laatste vier weken`
      + (grootsteGat ? `, grootste gat ${grootsteGat} dagen` : ''),
    doel: '4 per week, nooit meer dan 2 dagen tussenruimte',
    waarom: 'Je economie piekte in de weken dat je om de drie à vier dagen liep en zakte '
      + 'in de weken met gaten. Dit is de knop met de grootste opbrengst en hij kost niets.',
    status: perWeek >= 3.5 && (grootsteGat == null || grootsteGat <= 3) ? 'goed' : 'open',
  });

  // 1a. Het weekplafond zelf — het getal dat het patroon bepaalt.
  //
  // Zolang dit op drie staat plant het schema drie loopdagen, hoe vaak de
  // knop hierboven ook "vier per week" zegt. Daarom staat het plafond hier
  // als eigen knop, met het oordeel van de poort erbij: mag het omhoog, en
  // zo nee, wat houdt het tegen. Dat oordeel komt uit frequencyVerdict —
  // twee weken schone tolerantie, geen PEM, genoeg verdragen sessies.
  {
    // Het ankertempo: het snelste tempo dat zij aantoonbaar een blok lang
  // heeft vastgehouden. Eén keer berekend voor het hele plan, want een
  // meetlat die per dag verschuift meet niets.
  const anker = ankerTempo({ currentDate, workouts });

  const plafond = runDayCeiling();
    const freq = poort?.frequency
      || frequencyVerdict(trainingLoad(logs, currentDate), logs, currentDate);
    const mag = plafond < 4 && freq.canRaise;
    uit.push({
      id: 'loopdagen', label: 'Loopdagen per week',
      stand: `Weekplafond staat op ${plafond}; het schema plant er daarom ${plafond}`,
      doel: '4 loopdagen per week',
      waarom: plafond >= 4
        ? 'Het plafond en het schema zeggen hetzelfde aantal. Zo hoort het: een vierde '
          + 'loopdag plannen die de poort daarna blokkeert, levert alleen verwarring op.'
        : mag
          ? 'Je mag omhoog: twee weken schone tolerantie, geen PEM-signaal. Zet het '
            + 'plafond op 4, dan plant het schema vier loopdagen én laat de poort ze toe. '
            + 'Frequentie is bij jou de knop met de grootste opbrengst.'
          : `Het plafond kan nu niet omhoog: ${freq.blockers[0] || freq.why}`,
      // De knop die het getal werkelijk verzet — zodat schema en poort
      // in één handeling meebewegen in plaats van elkaar tegenspreken.
      actie: mag ? { id: 'plafond4', label: 'Zet het plafond op 4 loopdagen',
        metric: 'run_days_week', value: 4 } : null,
      status: plafond >= 4 ? 'goed' : 'open',
    });
  }

  // 1b. Verdeling over de week — de knop die haar vandaag een loopdag kost.
  //
  // Dit stond nergens, en het is wat de poort werkelijk dichthield: 134
  // minuten in zeven dagen tegen een basis van 63, vrijwel allemaal op één
  // dag. Een week met één grote dag en daarna niets levert minder op dan
  // dezelfde minuten over vier dagen — en hij kost loopdagen, want het
  // volumeplafond kijkt naar het rollende venster van zeven dagen.
  if (poort?.load) {
    const l = poort.load;
    const basis = l.baselineRunMinPerWeek;
    const teveel = basis != null && l.runMin7 > basis * 1.1;
    uit.push({
      id: 'verdeling', label: 'Verdeel je minuten over de week',
      stand: basis != null
        ? `${l.runMin7} min in de laatste zeven dagen tegen een basis van ${basis} min per week`
          + ` · ${l.runDays7} ${l.runDays7 === 1 ? 'loopdag' : 'loopdagen'}`
        : `${l.runMin7} min in de laatste zeven dagen over ${l.runDays7} `
          + `${l.runDays7 === 1 ? 'loopdag' : 'loopdagen'}`,
      doel: 'Vier kleinere loopdagen per week in plaats van één grote dag',
      waarom: teveel
        ? 'Eén grote dag telt zeven dagen lang mee in het volumeplafond, en dat plafond '
          + 'houdt daarna je loopdagen dicht. Dezelfde minuten over vier dagen geven meer '
          + 'prikkel, minder herstelschuld en geen enkele dag op slot.'
        : 'Vier kortere dagen geven meer prikkels per week dan twee lange, bij hetzelfde '
          + 'aantal minuten — en de herstelkosten per dag blijven klein.',
      status: teveel ? 'open' : 'goed',
    });
  }

  // 2. Eten — nu de belangrijkste, want de rusthartslag loopt op.
  if (drift?.known) {
    const omhoog = drift.direction === 'omhoog' || drift.direction === 'sterk_omhoog';
    uit.push({
      id: 'eten', label: 'Genoeg eten',
      stand: drift.line + (drift.weightDelta != null
        ? ` · gewicht ${drift.weightDelta > 0 ? '+' : ''}${drift.weightDelta} kg in dezelfde periode` : ''),
      doel: omhoog ? 'Gewicht vasthouden tot 12 december; rusthartslag terug richting 58–60'
        : 'Zo houden',
      waarom: omhoog
        ? 'Een oplopende rusthartslag tijdens afvallen betekent dat je lichaam te weinig '
          + 'brandstof heeft voor training én gewichtsverlies. Zolang dat zo is, levert '
          + 'harder trainen niets op.'
        : 'Je rusthartslag houdt gelijke tred met je training.',
      status: omhoog ? 'open' : 'goed',
    });
  }

  // 2b. Gewicht — alleen als er een doel staat, met de afweging erbij.
  if (gewicht?.known && gewicht.target != null) {
    uit.push({
      id: 'gewicht', label: 'Gewicht',
      stand: `${gewicht.current} kg · doel ${gewicht.target} kg (${gewicht.toGo} te gaan) · `
        + gewicht.rateNote,
      doel: gewicht.phase === 'behoud'
        ? `Onderhoud tot ${gewicht.holdUntil || 'de race'}, daarna verder`
        : `Maximaal ${0.5} kg per week, met eiwit en koolhydraten rond je trainingen`,
      waarom: gewicht.tradeoff
        ? `${gewicht.tradeoff.totalLine} ${gewicht.tradeoff.costLine}`
        : 'Minder gewicht scheelt tempo; een tekort kost economie. De volgorde bepaalt '
          + 'of je allebei krijgt.',
      status: gewicht.tooFast ? 'open' : 'goed',
    });
  }

  // 3. Kracht — uit álle bronnen, en zwaar apart geteld.
  //
  // Hier stond nog loadStrengthSessions() alleen, en dat is precies de
  // bron die haar circuit van acht minuten uit de 75-dagen-challenge
  // niet kent. Deze knop meldde dus "0 krachtsessies in de laatste vier
  // weken" terwijl ze er veertien had gedaan. Diezelfde fout had ik
  // elders in de app al hersteld en hier over het hoofd gezien — dat is
  // wat er gebeurt als een bron op meer dan één plek wordt gelezen.
  //
  // En het onderscheid dat nodig blijft: haar circuit telt mee, maar
  // niet als de prikkel die loopeconomie verbetert. Die komt van zwaar
  // en laag in herhalingen. Beide getallen staan er daarom.
  const kb = krachtBeeld({ currentDate, logs, dagen: 28 });
  const zwaarPerWeek = kb.zwaarPerWeek;
  uit.push({
    id: 'kracht', label: 'Kracht: twee keer per week met gewichten',
    stand: kb.regel,
    doel: '2 × per week zwaar met gewichten (3 × 5), met kuitheffen erbij — je circuit '
      + 'van acht minuten blijft daarnaast gewoon staan',
    waarom: kb.zwaar === 0 && kb.dagenMetKracht > 0
      ? 'Je doet het werk, en het telt voor je ritme en je romp. Alleen komt de '
        + 'loopeconomiewinst — enkele procenten in zes tot acht weken — uit zware, lage '
        + 'herhalingen met gewicht, niet uit korte circuits. Dat zijn twee verschillende '
        + 'dingen die allebei kracht heten.'
      : 'Krachttraining verbetert de loopeconomie met enkele procenten in zes tot acht '
        + 'weken. Dat is meer dan je aerobe systeem in vijf weken kan opleveren.',
    status: zwaarPerWeek >= 1.5 ? 'goed' : 'open',
  });

  // 4. Pasfrequentie.
  uit.push({
    id: 'cadans', label: 'Pasfrequentie omhoog',
    stand: 'Gemeten rond 156 passen per minuut',
    doel: '164 — zelfde tempo, kortere pasjes',
    waarom: 'Minder afremmen per landing betekent minder zuurstof per kilometer, en dus '
      + 'een lagere hartslag bij hetzelfde tempo.',
    status: 'open',
  });

  // 5. De cyclus als planningsinstrument.
  if (luteaal?.known) {
    const volgende = (luteaal.windows || [])[0];
    uit.push({
      id: 'cyclus', label: 'Zware sessies buiten je laatluteale week',
      stand: volgende ? `Volgende venster: ${volgende.van} t/m ${volgende.tot}`
        : 'Geen venster meer vóór de race',
      doel: 'Kwaliteit in de eerste helft van je cyclus, rustig in de laatste week',
      waarom: 'Je twee mindere sessies vielen op cyclusdag 24 en 26. In die week ligt je '
        + 'hartslag bij hetzelfde tempo hoger; dat is geen vormverlies en het is geen week '
        + 'om iets te bewijzen.',
      status: 'goed',
    });
  }

  return uit;
}
