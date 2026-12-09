// De racedag indelen op wat zij aantoonbaar heeft gelopen.
//
// ─────────────────────────────────────────────────────────────────
// WAT ZIJ VROEG
//
// "Ik laat hartslag los as zaterdag en wil weten hoe ik moet indelen en
// welke hartslag om niet te verzuren, of op het laatst als ik verzuur hoe
// lang ik dat volhou in de laatste sprint. Dan deel ik daarop het parcours
// in."
//
// Dat is de juiste vraag, en hij is te beantwoorden uit haar eigen data in
// plaats van uit een formule. Zij heeft in de laatste twee weken precies
// de metingen gedaan die ervoor nodig zijn: kilometerblokken op oplopende
// hartslag, en twee keer een eindsprint uitgelopen tot ze op was.
//
// ─────────────────────────────────────────────────────────────────
// WAAROM NIET DE CPET-GETALLEN
//
// Haar VT2 uit de inspanningstest staat op 156. Maar op 4 december liep
// zij 45 minuten lang op gemiddeld 157, en op 29 en 30 november hield ze
// blokken van zeven à acht minuten op 161–165 vol. Een drempel die je
// drie kwartier volhoudt, is je drempel niet.
//
// Een labmeting van maanden geleden is een anker, geen wet. Waar het veld
// er consequent overheen gaat, wint het veld — en dat is hier niet soepel
// zijn maar nauwkeurig: met 156 als plafond zou dit plan haar op een tempo
// zetten dat zij allang voorbij is.
//
// Wat de CPET wél blijft doen: VT1 als anker voor rustige training. Dat
// gebied meet je niet in een wedstrijd.
//
// ─────────────────────────────────────────────────────────────────
// WAT DIT BESTAND NIET DOET
//
// Het belooft geen tijd. Het zegt wat zij aantoonbaar heeft gelopen en
// deelt de race zo in dat ze dat kan herhalen, met de reserve aan het
// eind waar ze die bewezen heeft. Een voorspelling die sneller is dan
// haar snelste meting is geen voorspelling maar een wens.

import { todayLocal, daysBetween } from './datetime';
import { loadWorkouts, fmtPace } from './workouts';
import { loadHrModel } from './hrModel';
import { PARCOURS_BRON, PARCOURS_STUKKEN, terreinRegels } from './data/amelandParcours';

// Een blok telt pas mee voor de drempel als het lang genoeg duurde om
// iets over volhouden te zeggen. Zeven minuten: korter en je meet een
// versnelling, niet een tempo dat je vasthoudt.
export const DREMPEL_MIN_SEC = 400;

// En voor de eindreserve juist de korte, harde stukken: minstens anderhalve
// minuut, anders is het een piek in de meting en geen sprint.
export const SPRINT_MIN_SEC = 90;

// Hoeveel boven de drempel telt als "hier loopt de klok"? Vijf slagen.
// Daaronder zit je in de ruis van een polsmeter.
export const BOVEN_DREMPEL = 5;

// Hoeveel sneller mag een racedag zijn dan haar laatste tijdrit? Taper,
// adrenaline en een dichte ondergrond schelen in de literatuur een paar
// procent. Drie is eerlijk; zes is wat er in zit als alles meezit.
export const RACE_WINST_PCT = 3;
export const RACE_WINST_MAX_PCT = 6;

const mediaan = (a) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const fmtTijd = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;

// ── Alle blokken met tempo en hartslag ──────────────────────────
//
// `laatste` markeert het slotblok van een sessie. Dat veld bestaat voor de
// sprintreserve: haar vraag gaat over wat ze volhoudt áán het eind, als ze
// al moe is, en dat is iets anders dan een snel blok halverwege.
export function blokken({ currentDate, workouts, venster }) {
  const uit = [];
  for (const w of (workouts || loadWorkouts())) {
    if (!w?.date || w.date > currentDate) continue;
    if (daysBetween(w.date, currentDate) > venster) continue;
    if (w.activityType && w.activityType !== 'run') continue;
    const vanSessie = [];
    for (const l of (Array.isArray(w.laps) ? w.laps : [])) {
      const sec = Number(l.movingTime ?? l.moving_time ?? l.elapsed_time ?? 0);
      const meter = Number(l.distance ?? 0);
      // ── Hartslag is een heel getal ──────────────────────────
      //
      // Haar laps dragen hartslag als kommagetal: 164.8. Dat haalde het
      // scherm ongefilterd — "mikken doe je op 164.8" — en een
      // hartslagdoel met een decimaal erin is geen doel maar een
      // lekkende berekening. Hier afronden, één keer, zodat elke lezer
      // hetzelfde hele getal krijgt in plaats van elf plekken die het
      // zelf moeten onthouden.
      const hr = Math.round(Number(l.avgHr ?? l.average_heartrate ?? 0));
      if (!(sec > 0) || !(meter > 0) || !(hr > 0)) continue;
      const mpm = meter / (sec / 60);
      // Dezelfde ondergrens als overal: hieronder is het wandelen.
      if (mpm < 95) continue;
      vanSessie.push({ date: w.date, sec, meter, hr, mpm, paceMin: 1000 / mpm });
    }
    vanSessie.forEach((b, i) => { b.laatste = i === vanSessie.length - 1; });
    uit.push(...vanSessie);
  }
  return uit.sort((a, b) => a.date.localeCompare(b.date));
}

// ── Waar ligt haar drempel werkelijk? ───────────────────────────
export function werkdrempel({ currentDate = todayLocal(), workouts = null,
  venster = 45 } = {}) {
  const m = loadHrModel();
  const lang = blokken({ currentDate, workouts, venster })
    .filter(b => b.sec >= DREMPEL_MIN_SEC && b.hr > m.vt1Hr);
  if (lang.length < 3) {
    return {
      known: false, vt2: m.vt2Hr,
      why: `Nog te weinig lange blokken boven VT1 om je drempel uit te lezen. Tot die er `
        + `zijn blijft ${m.vt2Hr} uit de inspanningstest het anker.`,
    };
  }
  // De mediaan van de hartslagen die zij minstens zeven minuten volhield.
  // Niet het maximum: dat is één dag, en een drempel is wat terugkomt.
  const hr = Math.round(mediaan(lang.map(b => b.hr)));
  const hoogste = lang.reduce((a, b) => (b.hr > a.hr ? b : a), lang[0]);
  return {
    known: true,
    hr,
    vt2: m.vt2Hr,
    boven: hr > m.vt2Hr,
    blokken: lang.length,
    langste: Math.max(...lang.map(b => b.sec)),
    hoogste: { hr: hoogste.hr, sec: hoogste.sec, paceMin: hoogste.paceMin,
      date: hoogste.date },
    uitleg: hr > m.vt2Hr
      ? `Je hield ${lang.length} blokken van zeven minuten of langer vol op mediaan `
        + `hartslag ${hr} — boven je VT2 van ${m.vt2Hr} uit de inspanningstest. Een `
        + 'drempel die je zo vaak en zo lang voorbijloopt, is je drempel niet meer. '
        // Hier stond "voor zaterdag rekenen we met 158", en dat sprak de
        // racekaart erboven tegen, die 163 tot 171 voorschrijft. Allebei
        // kloppen ze: een 5 km loop je bóven je drempel, dat is wat de
        // afstand is. Maar twee getallen zonder uitleg naast elkaar leest
        // als een fout, en dan weet zij op de startlijn niet welk getal.
        + `${hr} is wat je uren kunt volhouden. Een 5 km loop je daar `
        + 'bewust boven — dat is geen vergissing maar het verschil tussen een '
        + 'duurloop en een wedstrijd. Zie de indeling hierboven voor zaterdag.'
      : `Over ${lang.length} lange blokken komt je drempel uit op ${hr}, in lijn met de `
        + `${m.vt2Hr} uit je inspanningstest.`,
  };
}

// ── Hoe lang houdt zij het vol als ze eroverheen gaat? ──────────
//
// Dit is haar vraag letterlijk: "als ik verzuur, hoe lang hou ik dat vol
// in de laatste sprint?" Het antwoord staat in haar eigen data — twee keer
// is zij er voluit overheen gegaan en uitgelopen.
export function sprintReserve({ currentDate = todayLocal(), workouts = null,
  venster = 45, drempel = null } = {}) {
  const d = drempel || werkdrempel({ currentDate, workouts, venster });
  const grens = (d.known ? d.hr : d.vt2) + BOVEN_DREMPEL;

  // ── Een sprint is het slotstuk, niet het langste harde blok ──
  //
  // Mijn eerste versie nam alle blokken boven de drempel en koos daaruit
  // het lángste. Dat leverde "1000 meter in 8:54 bij hartslag 163" op —
  // een tempoblok halverwege, trager dan haar racetempo. Het plan zette
  // daardoor een slotsprint neer die langzamer was dan de kilometers
  // ervoor, wat natuurlijk nergens op slaat.
  //
  // Haar vraag gaat over het eind: wat houd ik vol als ik al moe ben en
  // er alles uit gooi. Dat is per sessie precies één stuk — het laatste —
  // en het moet sneller zijn dan het tempo dat ze op de drempel loopt,
  // anders is het geen versnelling maar uitlopen.
  const alle = blokken({ currentDate, workouts, venster });
  const drempelTempo = mediaan(alle
    .filter(b => b.sec >= DREMPEL_MIN_SEC && b.hr >= (d.known ? d.hr : d.vt2) - 4)
    .map(b => b.paceMin));
  const hard = alle.filter(b => b.laatste && b.hr >= grens && b.sec >= SPRINT_MIN_SEC
    && (drempelTempo == null || b.paceMin < drempelTempo));

  if (!hard.length) {
    return {
      known: false, grens,
      why: `Nog geen slotstuk van anderhalve minuut of langer boven ${grens} dat ook `
        + 'sneller was dan je drempeltempo. Zonder zo\'n meting is niet te zeggen hoe '
        + 'lang je een sprint volhoudt, en dan is gokken gevaarlijker dan voorzichtig '
        + 'beginnen.',
    };
  }

  // Op afstand, niet op tijd: een traag stuk duurt vanzelf langer, en dan
  // wint de langzaamste sprint.
  const langste = hard.reduce((a, b) => (b.meter > a.meter ? b : a), hard[0]);
  const meters = Math.round(mediaan(hard.map(b => b.meter)));
  const secs = Math.round(mediaan(hard.map(b => b.sec)));
  return {
    known: true,
    grens,
    aantal: hard.length,
    meters,
    seconden: secs,
    langste: { meter: Math.round(langste.meter), sec: Math.round(langste.sec),
      hr: langste.hr, paceMin: langste.paceMin, date: langste.date },
    stukken: hard.map(b => ({ date: b.date, meter: Math.round(b.meter),
      sec: Math.round(b.sec), hr: b.hr, paceMin: b.paceMin })),
    uitleg: `Je bent er ${hard.length} keer voluit overheen gegaan en uitgelopen. Het `
      + `langste: ${Math.round(langste.meter)} meter in ${fmtTijd(langste.sec)} op `
      + `${fmtPace(langste.paceMin)}/km bij hartslag ${langste.hr}, op `
      + `${langste.date.slice(8)}-${langste.date.slice(5, 7)}. Reken dus op ongeveer `
      + `${meters} meter, zo'n ${fmtTijd(secs)} — dát is je reserve, en die geef je één `
      + 'keer uit.',
  };
}

// ── Hoe haar hartslag door een race loopt ───────────────────────
//
// Zij vroeg: op welke hartslag kom ik uit als ik 6:30 tot 7:00 loop?
//
// De voor de hand liggende manier is een regressie van hartslag op tempo
// over al haar blokken. Die heb ik gemaakt en weggegooid: de spreiding
// rond de lijn is tien slagen, en hij voorspelt maar vijf slagen verschil
// tussen 7:30 en 6:15 per kilometer. Dat kan niet. De oorzaak is dat haar
// sessies op heel verschillend terrein liggen — zacht zand, duin, vlakke
// dijk — waardoor tempo en hartslag over sessies heen loskoppelen.
//
// Wat wél werkt is de vórm van haar races, want daar zijn terrein en
// inspanning binnen één inspanning vergelijkbaar. Twee keer op dit
// parcours en één keer op een vlakke test ziet dat er hetzelfde uit: ze
// begint rond 92% van haar racegemiddelde en eindigt rond 105%.
//
//   Adventurerun halve 2023 : start 155 · gemiddeld 167 · slot 176
//   Adventurerun 10 km 2024 : start 161 · gemiddeld 171 · slot 176
//   5 km test 2024          : start 160 · gemiddeld 176 · slot 184
//
// Dat verloop is stabiel. Wat per jaar verschilt is het níveau, en dat
// anker komt uit haar eigen recente blok op het doeltempo.
// Alleen de drift naar het einde. Er stond hier ook een startfactor van
// 0,92, uit dezelfde races. Die klopt als voorspelling — zij begint een
// race lager dan haar gemiddelde — maar ik gebruik hem niet meer, omdat
// de kaart voorschrijft wat mag en niet voorspelt wat gebeurt. Een
// ongebruikt getal dat een claim bevat die ik bewust niet volg, wordt
// later alsnog ergens ingeplugd. Dus weg.
export const HR_VERLOOP = { eind: 1.05 };
export const BAND_MARGE = 0.4;   // minuten per km rond de doelband
export const BAND_MIN_SEC = 300; // een blok telt mee vanaf vijf minuten

export function hrInBand({ currentDate = todayLocal(), workouts = null,
  venster = 45, van, tot } = {}) {
  if (!Number.isFinite(van) || !Number.isFinite(tot)) return { known: false };
  const onder = Math.min(van, tot) - BAND_MARGE;
  const boven = Math.max(van, tot) + BAND_MARGE;

  const inBand = blokken({ currentDate, workouts, venster })
    .filter(b => b.sec >= BAND_MIN_SEC && b.paceMin >= onder && b.paceMin <= boven)
    .sort((a, b) => a.paceMin - b.paceMin);

  if (!inBand.length) return { known: false, why: 'Geen blok in deze tempoband.' };

  // Bewust geen lijn door tempo en hartslag heen. Binnen deze band is de
  // spreiding in hartslag groter dan het tempoverschil kan verklaren, en
  // dat verschil is terrein: zacht zand kost slagen die niets met tempo
  // te maken hebben. Dus: wat kostte dit tempo haar in het echt, van
  // laag tot hoog, en wat was het midden.
  const hrs = inBand.map(b => b.hr).sort((a, b) => a - b);
  const midden = hrs.length % 2
    ? hrs[(hrs.length - 1) / 2]
    : Math.round((hrs[hrs.length / 2 - 1] + hrs[hrs.length / 2]) / 2);

  return {
    known: true,
    gemiddeld: midden,
    laag: hrs[0],
    hoog: hrs[hrs.length - 1],
    eind: Math.round(midden * HR_VERLOOP.eind),
    metingen: inBand.map(b => ({ date: b.date, pace: fmtPace(b.paceMin), hr: b.hr,
      meter: Math.round(b.meter) })),
    uitleg: `${inBand.length} ${inBand.length === 1 ? 'blok' : 'blokken'} van je `
      + `tussen ${fmtPace(onder)} en ${fmtPace(boven)}/km: hartslag ${hrs[0]} tot `
      + `${hrs[hrs.length - 1]}, midden ${midden}. Het verschil daarbinnen is `
      + 'terrein, niet tempo.',
  };
}

// ── De laatste tijdrit als vertrekpunt ──────────────────────────
function laatsteTijdrit({ currentDate, workouts, venster, minKm }) {
  const kandidaten = (workouts || loadWorkouts())
    .filter(w => w?.date && w.date <= currentDate
      && daysBetween(w.date, currentDate) <= venster
      && (w.activityType === 'run' || w.activityType == null)
      && Number(w.distance) >= minKm && Number(w.duration) > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
  return kandidaten[0] || null;
}

// ── De indeling ─────────────────────────────────────────────────
// ── Een race indelen op een tempoband ───────────────────────────
//
// Zij vroeg het andersom dan de kaart het tot nu toe deed. De kaart
// rekende vooruit vanaf haar laatste tijdrit: 43:11, drie procent eraf,
// klaar. Zij zegt: ik wil op 6:30 tot 7:00 uitkomen, deel de race zo in.
//
// Dat is een ander soort vraag, en een betere. Een tijdrit op zwaar
// terrein voorspelt haar plafond van die dag, niet haar vermogen. Als
// zij een band kiest, is de vraag niet meer "wat wordt het" maar "hoe
// verdeel ik het", en dat is wel te berekenen — uit het terrein.
//
// De verdeling komt niet uit een gelijkmatig schema maar uit haar eigen
// race op dit parcours in 2023. Daar bleek, tegen de algemene regel in,
// dat zand haar geen tijd kost en de klim wel. Dus staat op de klim een
// langzamer doel dan op het strand, en op verhard het snelste.
export const BAND_SPLIT = 0.08;  // negatieve split: +0.08 begin, −0.08 slot

// Een 5 km Adventure Run loopt over dezelfde ondergronden als haar halve,
// in dezelfde volgorde: eruit over verhard, dan het strand, dan het duin,
// en terug over verhard. De kilometerindeling hieronder is mijn aanname —
// het exacte 5 km parcours staat niet online — maar de kosten per soort
// zijn haar eigen gemeten kosten.
// ── Hartslag per kilometer, uit haar eigen races ────────────────
//
// Zij vroeg dit expliciet: reken de verwachte hartslag per kilometer uit
// op basis van de afgelopen maanden én eerdere geschiedenis. Dat zijn
// twee verschillende bronnen die elk iets anders weten, en ze horen niet
// op één hoop.
//
//   De afgelopen maanden zeggen op welk níveau ze nu zit. Haar blokken
//   op 6:30 tot 7:00 liepen op hartslag 161 tot 165.
//
//   Haar eerdere races zeggen hoe de hartslag binnen een race verlóópt.
//   Dat patroon is stabiel en het zit niet in haar trainingen, want een
//   training begint niet met startadrenaline en eindigt niet op een
//   finish. Op dit parcours, in 2023: 156 bij de start, oplopend tot 176
//   in de laatste kilometer, gemiddeld 167.
//
// Eén ding klopte niet aan de eerste versie. Die nam het trainingsniveau
// (163) als racegemiddelde. Maar zij loopt een wedstrijd hárder dan een
// training op hetzelfde tempo — haar 5 km van augustus 2024 ging op 176,
// en haar werkdrempel is nu 158. Een 5 km loop je boven je drempel; dat
// is wat de afstand is. Dus komt het racegemiddelde uit het midden van
// wat die drie bronnen zeggen, en niet uit de trainingen alleen.
export const WEDSTRIJD_BOVEN_DREMPEL = 8;

// ── Hoeveel tijd bracht ze boven een hartslag door? ─────────────
//
// Dit stond als vaste zin in het scherm: "je langste blok boven de 165
// is drie en een halve minuut". Dat was onjuist — 3,4 minuten is haar
// langste blok boven 170; boven 165 is het 7,9 minuten. Ik had het getal
// met de hand overgeschreven uit een analyse en daarbij de grens
// verwisseld, en het stond vervolgens als feit op haar scherm, waar het
// haar zwakker voorstelde dan ze is.
//
// Een getal dat over haar gaat hoort nergens met de hand ingetikt te
// staan. Dus wordt het hier uitgerekend, uit dezelfde blokken als de
// rest van de kaart.
export function tijdBoven({ currentDate = todayLocal(), workouts = null,
  venster = 120, grenzen = [160, 165, 170, 175] } = {}) {
  const alle = blokken({ currentDate, workouts, venster });
  if (!alle.length) return { known: false };
  const uit = grenzen.map(grens => {
    const erboven = alle.filter(b => b.hr >= grens);
    return {
      grens,
      totaalSec: Math.round(erboven.reduce((a, b) => a + b.sec, 0)),
      langsteSec: erboven.length ? Math.round(Math.max(...erboven.map(b => b.sec))) : 0,
      blokken: erboven.length,
    };
  });
  return { known: true, venster, grenzen: uit, sessies: new Set(alle.map(b => b.date)).size };
}

export function raceGemiddelde({ trainingHr = null, drempelHr = null } = {}) {
  const bronnen = [];
  if (Number.isFinite(trainingHr)) {
    bronnen.push({ id: 'blokken', hr: trainingHr,
      wat: `je eigen blokken op dit tempo (${trainingHr})` });
  }
  if (Number.isFinite(drempelHr)) {
    bronnen.push({ id: 'drempel', hr: drempelHr + WEDSTRIJD_BOVEN_DREMPEL,
      wat: `je werkdrempel van ${drempelHr} plus ${WEDSTRIJD_BOVEN_DREMPEL} — zo ver `
        + 'boven je drempel loop je een 5 km' });
  }
  if (PARCOURS_BRON?.gemiddeld?.hr) {
    bronnen.push({ id: 'parcours', hr: PARCOURS_BRON.gemiddeld.hr,
      wat: `je eigen race op dit parcours in 2023 (${PARCOURS_BRON.gemiddeld.hr} gemiddeld)` });
  }
  if (!bronnen.length) return { known: false };
  const hrs = bronnen.map(b => b.hr).sort((a, b) => a - b);
  const midden = hrs.length % 2
    ? hrs[(hrs.length - 1) / 2]
    : Math.round((hrs[hrs.length / 2 - 1] + hrs[hrs.length / 2]) / 2);
  return { known: true, hr: midden, laag: hrs[0], hoog: hrs[hrs.length - 1], bronnen };
}

// Het verloop binnen de race, als verhouding tot het racegemiddelde,
// uit haar eigen stukken van 2023. Niet verzonnen en niet geleend.
export function raceVerloop(stukken = PARCOURS_STUKKEN, bron = PARCOURS_BRON) {
  const gem = bron?.gemiddeld?.hr;
  if (!gem) return [];
  return stukken.map(st => ({ id: st.id, naam: st.naam, soort: st.soort,
    hr: st.hr, deel: +(st.hr / gem).toFixed(4) }));
}

// Elke kilometer wijst naar het stuk van haar race van 2023 waar hij op
// lijkt. Dat is wat de hartslag per kilometer mogelijk maakt: niet een
// curve die ik verzin, maar wat haar hartslag op dát soort grond op dít
// parcours werkelijk deed.
//
// Ik wilde hier eerst het strand uit halen, omdat de GPX die zij stuurde
// op zijn noordelijkste punt nog ruim onder het strand bleef. Zij zegt
// dat de route wél over het strand gaat, en zij loopt deze wedstrijd
// sinds 2016. Dat is geen meningsverschil maar een meting tegen een
// reconstructie: dat bestand is door een ander model uit een plaatje
// nagetekend, zonder hoogte en met geschatte posities, en het klopt dus
// aantoonbaar niet. Het strand blijft.
export const BAND_PROFIEL = [
  { soort: 'verhard', stuk: 'start', wat: 'Verhard eruit. Dit is je goedkoopste kilometer: hier won je in 2023 je tijd, op je laagste hartslag van de hele race. Rustig aanvoelen betekent hier niet langzaam.' },
  { soort: 'strand', stuk: 'strand1', wat: 'Strand. Korter afzetten, hogere pasfrequentie, niet harder duwen. Zand kostte jou in 2023 geen tijd — dat is bij jou echt zo, en bij bijna niemand anders.' },
  { soort: 'strand', stuk: 'strand2', wat: 'Strand of duinvoet. Zelfde gevoel vasthouden. Als de hartslag hier oploopt zonder dat het tempo zakt, is dat het zand en niet jij.' },
  { soort: 'klim', stuk: 'bosheuvel', wat: 'Het duin. Hier gaat het doel bewust omhoog: korte passen, hoge frequentie, en laat het tempo los. Bovenaan niet uitblazen maar direct weer aanlopen.' },
  { soort: 'verhard', stuk: 'slot', wat: 'Terug over verhard. Nu mag alles eruit. Je slot was in 2023 je op één na snelste kilometer op je hoogste hartslag — dat kun je.' },
];

export function bandIndeling({ currentDate = todayLocal(), workouts = null,
  afstandKm = 5, venster = 45, van = 6.5, tot = 7.0 } = {}) {
  const midden = (van + tot) / 2;
  const hr = hrInBand({ currentDate, workouts, venster, van, tot });
  const drempel = werkdrempel({ currentDate, workouts, venster });
  // Het racegemiddelde uit drie bronnen, en het verloop binnen de race
  // uit haar eigen stukken van 2023. Zie raceGemiddelde en raceVerloop.
  const gemRace = raceGemiddelde({
    trainingHr: hr.known ? hr.gemiddeld : null,
    drempelHr: drempel.known ? drempel.hr : null,
  });
  const verloop = new Map(raceVerloop().map(v => [v.id, v]));
  const boven = tijdBoven({ currentDate, workouts });
  const regels = terreinRegels();
  const kosten = new Map(regels.map(r => [r.soort, r.tempoVerschil]));

  const profiel = BAND_PROFIEL.slice(0, Math.round(afstandKm));
  const ruwe = profiel.map(p => kosten.get(p.soort) ?? 0);
  // De kosten optellen bij het middentempo zou de race langzamer of
  // sneller maken dan de band. Dus eerst centreren: het gemiddelde eruit,
  // zodat alleen de vórm overblijft en het totaal op de band uitkomt.
  const gem = ruwe.reduce((a, b) => a + b, 0) / ruwe.length;
  const n = profiel.length;

  const km = profiel.map((p, i) => {
    const split = n === 1 ? 0 : BAND_SPLIT - (2 * BAND_SPLIT * i / (n - 1));
    const tempo = midden + (ruwe[i] - gem) + split;
    // ── Geen opbouwende hartslag maar een oplopend plafond ──
    //
    // De eerste opzet liet de hartslag van 150 naar 171 lopen, met 0,92
    // van het gemiddelde als start. Die verhouding komt uit haar races
    // en is op zichzelf juist, maar hij is hier verkeerd gebruikt: hij
    // voorspelt wat haar hartslag dóet, en de kaart moet zeggen wat ze
    // mag. Zij loopt dit tempo gemeten op 161 tot 165. Dan is 150 op de
    // eerste kilometer geen doel maar een onhaalbare opdracht, en ze zou
    // gaan lopen inhouden waar ze juist tijd moet pakken.
    //
    // Ze zei het zelf ook: bij een wedstrijd zit haar hartslag in het
    // begin hoger door spanning, en daar is niets mis mee. Dus begint
    // het plafond op haar gemeten waarde en loopt het op naar het dak,
    // en de laatste kilometer heeft geen plafond.
    const laatste = i === n - 1;
    // ── De hartslag per kilometer ─────────────────────────────
    //
    // Hier stond een rechte lijn van haar trainingsgemiddelde naar het
    // dak. Dat was al beter dan de regressie die ik weggooide, maar het
    // is nog steeds een vorm die ik kies en niet een vorm die zij liep.
    // Zij vroeg om de verwachte hartslag per kilometer uit haar historie,
    // en die historie heeft die vorm gewoon: op dit parcours in 2023 ging
    // ze van 156 op de verharde start naar 176 in het slot, met het
    // strand ertussen op 164 en 165, lager dan het duin.
    //
    // Niveau uit nu, vorm uit toen. De laatste kilometer blijft vrij:
    // daar is een plafond zinloos.
    const stukVerloop = verloop.get(p.stuk);
    const deel = laatste || !gemRace.known || !stukVerloop ? null
      : Math.round(gemRace.hr * stukVerloop.deel);
    return {
      nr: i + 1, soort: p.soort, wat: p.wat,
      paceMin: +tempo.toFixed(2), pace: fmtPace(tempo),
      hrTot: deel, laatste,
      // Waar dit getal vandaan komt, zodat de kaart het kan laten zien.
      hrBron: stukVerloop ? { naam: stukVerloop.naam, hr: stukVerloop.hr,
        deel: stukVerloop.deel } : null,
    };
  });

  const totaal = km.reduce((a, k) => a + k.paceMin, 0);
  return {
    known: true,
    band: { van: fmtPace(van), tot: fmtPace(tot), midden: fmtPace(midden) },
    km,
    gemRace,
    boven,
    // Eén zin met de hartslag erin, uit de kilometers zelf — zodat de kop
    // nooit iets anders kan zeggen dan de tabel eronder.
    hrZin: gemRace.known
      ? `Hartslag rond ${km[0]?.hrTot} bij de start, ${km.filter(k => k.hrTot).slice(-1)[0]?.hrTot} `
        + 'op het zwaarste stuk, laatste kilometer vrij'
        + (verloop.get('slot') ? ` (reken op zo'n ${Math.round(gemRace.hr * verloop.get('slot').deel)})` : '')
      : null,
    verwachtEind: gemRace.known && verloop.get('slot')
      ? Math.round(gemRace.hr * verloop.get('slot').deel) : null,
    totaalSec: Math.round(totaal * 60),
    totaal: fmtTijd(totaal * 60),
    tempoGem: fmtPace(totaal / n),
    tempoGemMin: +(totaal / n).toFixed(3),
    inBand: totaal / n >= van - 0.01 && totaal / n <= tot + 0.01,
    hr,
  };
}

export function raceIndeling({ currentDate = todayLocal(), workouts = null,
  afstandKm = 5, venster = 45, doelSec = null, doelBand = null } = {}) {
  const drempel = werkdrempel({ currentDate, workouts, venster });
  const reserve = sprintReserve({ currentDate, workouts, venster, drempel });
  const tijdrit = laatsteTijdrit({ currentDate, workouts, venster,
    minKm: afstandKm * 0.9 });

  // Het parcours hangt niet aan de tijdrit, dus hoort het erboven te
  // staan. Het stond eronder, en toen had de kaart-zonder-tijdrit het nog
  // niet — dezelfde fout als een paar uur eerder vandaag: iets kopiëren
  // in plaats van het naar de plek te verplaatsen waar het hoort.
  const terrein = {
    bron: PARCOURS_BRON,
    stukken: PARCOURS_STUKKEN,
    regels: terreinRegels(),
  };

  // ── Zonder tijdrit, maar met een band ─────────────────────────
  //
  // Dit blokkeerde de hele kaart als er geen inspanning van bijna de
  // raceafstand lag. Die eis was juist zolang de kaart vooruitrekende
  // vanaf een tijdrit: zonder meting is zo'n voorspelling niets waard.
  //
  // Maar een band is geen voorspelling. Zij zegt: ik wil op 6:30 tot 7:00
  // uitkomen — en dan is de vraag alleen nog hoe ze dat over het terrein
  // verdeelt, en wat haar hartslag op dat tempo was. Voor beide is een
  // tijdrit niet nodig; blokken van vijf minuten op dat tempo zijn genoeg.
  // De eis stond er dus voor het verkeerde geval en hield de kaart leeg.
  if (!tijdrit) {
    const alleenBand = doelBand
      ? bandIndeling({ currentDate, workouts, afstandKm, venster,
        van: doelBand.van, tot: doelBand.tot })
      : null;
    if (alleenBand?.known) {
      const opDrempelB = drempel.known ? drempel.hr : drempel.vt2;
      return {
        known: true, drempel, reserve, doel: null, terrein,
        band: alleenBand, tijdritKm: [], tijdrit: null, verwacht: null,
        opDrempel: opDrempelB,
        dak: reserve.known ? reserve.grens : opDrempelB + BOVEN_DREMPEL,
        km: alleenBand.km,
        kop: `${alleenBand.totaal} op ${alleenBand.tempoGem}/km. ${alleenBand.hrZin}.`,
      };
    }
    return {
      known: false, drempel, reserve,
      why: `Nog geen inspanning van ${afstandKm} km of bijna om op te bouwen. Zonder `
        + 'die meting is elke voorspelling een slag in de lucht.',
    };
  }

  const tempoNu = Number(tijdrit.duration) / Number(tijdrit.distance);  // min/km
  const basisSec = tempoNu * 60 * afstandKm;
  const winstSec = basisSec * (1 - RACE_WINST_PCT / 100);
  const besteSec = basisSec * (1 - RACE_WINST_MAX_PCT / 100);

  // De drempel waar ze op mag zitten, en het dak. Beide uit haar eigen
  // metingen: de mediaan die ze volhield, en de hartslag waarop de sprint
  // begon.
  const opDrempel = drempel.known ? drempel.hr : drempel.vt2;
  const dak = reserve.known ? reserve.grens : opDrempel + BOVEN_DREMPEL;

  // Het laatste stuk is de reserve; de rest verdeelt zich oplopend. Niet
  // gelijk verdelen: wie bij een 5 km gelijkmatig start, start te hard,
  // want adrenaline doet de eerste kilometer altijd te snel voelen.
  const sprintKm = reserve.known ? Math.min(0.6, reserve.meters / 1000) : 0.3;
  const romp = afstandKm - sprintKm;
  const rompSec = winstSec - (sprintKm * (reserve.known
    ? reserve.langste.paceMin : tempoNu * 0.85) * 60);
  const rompTempo = rompSec / 60 / romp;

  // Oplopend: eerste kilometer rustiger dan gemiddeld, laatste sneller.
  const km = [];
  const n = Math.ceil(romp);
  for (let i = 0; i < n; i++) {
    const deel = Math.min(1, romp - i);
    // Van +4% op de eerste tot −4% op de laatste.
    const factor = 1 + 0.04 - (0.08 * (n === 1 ? 0 : i / (n - 1)));
    const tempo = rompTempo * factor;
    km.push({
      nr: i + 1,
      vanaf: +(i).toFixed(2),
      km: +deel.toFixed(2),
      paceMin: +tempo.toFixed(2),
      pace: fmtPace(tempo),
      hrTot: Math.round(opDrempel - 4 + (i / Math.max(1, n - 1)) * 6),
      wat: i === 0
        ? 'Inhouden. Iedereen gaat hier te hard; jij niet.'
        : i === n - 1
          ? 'Nu mag het oplopen. Je hebt nog één stuk over.'
          : 'Vasthouden. Dit tempo moet voelen als werk, niet als afzien.',
    });
  }
  if (reserve.known) {
    km.push({
      nr: n + 1,
      vanaf: +romp.toFixed(2),
      km: +sprintKm.toFixed(2),
      paceMin: +reserve.langste.paceMin.toFixed(2),
      pace: fmtPace(reserve.langste.paceMin),
      hrTot: null,
      sprint: true,
      wat: `Alles. ${Math.round(sprintKm * 1000)} meter, ongeveer `
        + `${fmtTijd(sprintKm * reserve.langste.paceMin * 60)}. Hartslag telt niet meer.`,
    });
  }

  // ── Een doeltijd die zij zelf stelt ─────────────────────────
  //
  // Zij houdt vast aan 6:35/km. Dat is sneller dan wat haar laatste
  // tijdrit voorspelt, en het hoort niet weggemoffeld te worden: het is
  // haar race. Maar het hoort ook niet stilletjes het plan te worden,
  // want dan staat er een schema dat niet op haar metingen rust.
  //
  // Dus staan ze naast elkaar: wat haar tijdrit voorspelt, en wat haar
  // doel per kilometer vraagt — met erbij hoe vaak zij dat tempo dit
  // seizoen aantoonbaar heeft gelopen. Dat laatste is het eerlijke
  // antwoord op "kan het": niet ja of nee, maar hoe ver het ligt van wat
  // er in de meting staat.
  let doel = null;
  if (Number.isFinite(doelSec) && doelSec > 0) {
    const alle = blokken({ currentDate, workouts, venster });
    const doelTempo = doelSec / 60 / afstandKm;
    // ── Niet de drempelgrens gebruiken om een doel te toetsen ──
    //
    // DREMPEL_MIN_SEC is 400 seconden, want een drempel lees je niet uit
    // een blok van vijf minuten. Maar voor de vraag "heb je dit tempo al
    // eens vastgehouden" is die grens verkeerd: haar snelste kilometer
    // van het seizoen — 6:35 — duurde 395 seconden en viel er precies
    // buiten. De kaart zei toen dat haar snelste 7:13 was, en liet
    // daarmee juist het bewijs weg waar haar doel op rust.
    const DOEL_MIN_SEC = 300;
    const bruikbaar = alle.filter(b => b.sec >= DOEL_MIN_SEC);
    const gehaald = bruikbaar
      .filter(b => b.paceMin <= doelTempo)
      .sort((a, b) => a.paceMin - b.paceMin);
    const snelste = bruikbaar.length
      ? bruikbaar.reduce((a, b) => (b.paceMin < a.paceMin ? b : a), bruikbaar[0])
      : null;
    doel = {
      sec: doelSec,
      tijd: fmtTijd(doelSec),
      paceMin: +doelTempo.toFixed(2),
      pace: fmtPace(doelTempo),
      // Hoe vaak hield zij dit tempo al een blok lang vast?
      blokken: gehaald.length,
      langste: gehaald.length
        ? { meter: Math.round(gehaald[0].meter), sec: Math.round(gehaald[0].sec),
          hr: gehaald[0].hr, date: gehaald[0].date } : null,
      snelsteBlok: snelste ? { paceMin: +snelste.paceMin.toFixed(2),
        pace: fmtPace(snelste.paceMin), hr: snelste.hr, date: snelste.date,
        meter: Math.round(snelste.meter) } : null,
      verschilMetTijdrit: +(doelTempo - tempoNu).toFixed(2),
      regel: gehaald.length === 0
        ? `${fmtPace(doelTempo)}/km is sneller dan elk blok van zeven minuten of `
          + `langer dat je dit seizoen hebt gelopen. Je snelste is `
          + `${snelste ? fmtPace(snelste.paceMin) : '—'}/km bij hartslag `
          + `${snelste?.hr ?? '—'}. Het kan, maar dan loop je zaterdag iets wat nog `
          + 'nergens in je metingen staat — en dat weet je dan.'
        : `Dit tempo of sneller liep je dit seizoen al ${gehaald.length} keer een `
          + `blok lang vast, het snelste ${Math.round(gehaald[0].meter)} meter op `
          + `${fmtPace(gehaald[0].paceMin)}/km bij hartslag ${gehaald[0].hr} op `
          + `${gehaald[0].date.slice(8)}-${gehaald[0].date.slice(5, 7)}. Vijf kilometer `
          + 'achter elkaar is een andere vraag, maar het tempo zelf is geen gok.',
    };
  }

  // Wat elke ondergrond bij haar doet, uit haar eigen Adventurerun.
  // ── De band is de baas, als zij er een kiest ──────────────────
  //
  // Hierboven staat wat haar laatste tijdrit voorspelt. Dat blijft
  // staan, want het is de meting. Maar zij vroeg om een indeling die op
  // 6:30 tot 7:00 uitkomt, en dán is de tijdrit het verkeerde vertrekpunt:
  // die liep over zwaar terrein en voorspelde haar plafond van die dag.
  //
  // Dus als er een band is, komen de kilometers daaruit — en daarmee ook
  // de ijkingssessie van de taperweek, die haar racetempo uit dít plan
  // leest. Zonder deze stap stond daar 8:50/km voor iemand die 6:45 gaat
  // lopen, en oefende ze precies het verkeerde gevoel.
  const band = doelBand
    ? bandIndeling({ currentDate, workouts, afstandKm, venster,
      van: doelBand.van, tot: doelBand.tot })
    : null;

  return {
    known: true,
    drempel,
    reserve,
    doel,
    terrein,
    band,
    // De tijdritprojectie blijft bewaard, zodat de kaart kan laten zien
    // wat de meting zegt naast wat zij kiest.
    tijdritKm: km,
    tijdrit: {
      date: tijdrit.date,
      km: Number(tijdrit.distance),
      min: Number(tijdrit.duration),
      paceMin: tempoNu,
      hr: Number(tijdrit.averageHR) || null,
    },
    verwacht: {
      basis: fmtTijd(basisSec),
      reeel: fmtTijd(winstSec),
      beste: fmtTijd(besteSec),
      reeelTempo: fmtPace(winstSec / 60 / afstandKm),
    },
    opDrempel,
    dak,
    km: band?.known ? band.km : km,
    kop: band?.known
      ? `${band.totaal} op ${band.tempoGem}/km. ${band.hrZin}.`
      : `Zit tot de laatste kilometer op ${opDrempel - 4}–${opDrempel}, laat hem daarna `
        + `oplopen, en geef boven ${dak} alles in de laatste `
        + `${reserve.known ? Math.round(sprintKm * 1000) : 300} meter.`,
  };
}
