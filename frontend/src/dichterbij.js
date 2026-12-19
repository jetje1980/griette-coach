// ── Eén stap dichterbij ─────────────────────────────────────────
//
// HAAR OPDRACHT, LETTERLIJK
//
// "ipv te zeggen al 3 dagen groen kan je niet beter doen verlangen naar
// de zee? zoiets als je vandaag dit doet ... ben je stap dichter bij."
//
// Dat is Saint-Exupéry: leer ze niet hout sjouwen, laat ze verlangen
// naar de zee. En het is een terechte kritiek op wat er stond. "Groene
// dag, 61 op rij" is een teller. Een teller beloont gisteren en zegt
// niets over waar je heen gaat; erger nog, hij maakt van vandaag een
// verplichting om de reeks niet te breken. Precies wat zij niet wilde.
//
// WAT DEZE MODULE WEL EN NIET DOET
//
// Wel: drie regels. Wat het schema vandaag vraagt, waar dat heen leidt,
// en — als het er is — wat er al beweegt.
//
// Niet: voorspellen. "Doe dit en je weegt morgen 59,3" is onzin; haar
// gewicht schommelt een kilo op vocht. Er staat nooit een getal in de
// toekomst. De eerste twee regels zijn haar eigen doel in haar eigen
// woorden, de derde is een gemeten feit uit het verleden. Daartussen zit
// geen belofte.
//
// Niet: schuld. Er staat geen "nog 18 weken te gaan" en geen reeks die
// kan breken. Een gemiste dag maakt de zin van morgen niet anders.

import { todayLocal, addDays } from './datetime';
import { planOp } from './science2move';
import { series } from './timeline';
import { loadDoel } from './lichaamsdoel';

const lees = (k, leeg) => {
  try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? leeg; }
  catch { return leeg; }
};

// ── Waar vandaag heen leidt ─────────────────────────────────────
//
// Per soort dag één zin, in haar eigen taal. Geen opsomming van
// voordelen: één ding, en dat ding is van haar.
//
// De vorm is met opzet "doe je dit, dan ...". Hier stonden wensen —
// "Elke rustige kilometer maakt dezelfde snelheid goedkoper voor je
// hart" — en zij las dat als een spreuk, niet als een reden om vandaag
// iets te doen. Zij vroeg letterlijk om het verband: "zoiets als je
// vandaag dit doet ... ben je stap dichter bij". Dus: een voorwaarde
// die zij vandaag in de hand heeft, en een gevolg dat haar eigen doel
// is.
//
// Wat er nooit in staat is een getal in de toekomst. "Dan weeg je
// morgen 59,3" kan deze app niet waarmaken; haar gewicht schommelt een
// kilo op vocht. Het gevolg is altijd een richting of een bestaand doel
// van haar, nooit een voorspelde meting.
function verlangen(it, doel, race) {
  const naam = race?.name || null;
  const wanneer = race?.date ? maandNaam(race.date) : null;

  if (it?.soort === 'Run') {
    return naam
      ? `Loop je dit rustig, dan ligt ${naam} vanavond een training `
        + `dichterbij${wanneer ? ` — ${wanneer}` : ''}.`
      : 'Loop je dit rustig, dan is dezelfde snelheid straks goedkoper '
        + 'voor je hart.';
  }
  if (it?.soort === 'Strength') {
    // Blok A is stabiliteit en mobiliteit, blok B is kracht. De zin
    // verschilt omdat het doel verschilt.
    const blokB = /kracht/i.test(it.titel || '');
    return blokB
      ? `Doe je deze sessie, dan houd je je dij op ${doel.dijCm} en je arm `
        + `op ${doel.armCm} terwijl het gewicht zakt.`
      : 'Doe je deze sessie, dan word je slanker in plaats van alleen kleiner.';
  }
  if (it?.soort === 'Day Off') {
    return 'Neem je vandaag echt rust, dan zit de training van gisteren '
      + 'morgen in je benen in plaats van in je hoofd.';
  }
  // Geen schema vandaag: dan is het lijf het doel.
  return `Haal je vandaag je eiwit en je slaap, dan sta je morgen dichter `
    + `bij ${doel.doelKg} kg met je kracht er nog in.`;
}

function maandNaam(datum) {
  const M = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli',
    'augustus', 'september', 'oktober', 'november', 'december'];
  const d = new Date(`${datum}T12:00:00`);
  return `${d.getDate()} ${M[d.getMonth()]}`;
}

// ── Wat er al beweegt ───────────────────────────────────────────
//
// Eén gemeten feit, of niets. Dit is de plek waar het mis kan gaan: een
// bemoedigend zinnetje zonder meting is precies de verzonnen progressie
// die hier niet hoort. Elke tak hieronder leest echte waarden en geeft
// null zodra die er niet zijn.
function bewijsVoor(it, currentDate) {
  const soort = it?.soort || null;

  if (soort === 'Strength') {
    // Eerst haar maten: dij en arm zijn de toets of kracht het houdt.
    const m = lees('gc_measurements', []).filter(x => x?.date <= currentDate);
    if (m.length >= 2) {
      const eerst = m[0]; const nu = m[m.length - 1];
      for (const [veld, label] of [['thigh', 'Je dij'], ['arm', 'Je arm']]) {
        if (typeof nu[veld] === 'number' && typeof eerst[veld] === 'number'
            && nu[veld] >= eerst[veld]) {
          return `${label} staat sinds ${kort(eerst.date)} nog op `
            + `${String(nu[veld]).replace('.', ',')} cm. Dat is het bewijs.`;
        }
      }
    }
    const k = lees('gc_kracht_log', [])
      .filter(l => l?.datum > addDays(currentDate, -28) && l?.datum <= currentDate);
    if (k.length) {
      return `${k.length}× kracht in vier weken. Dat is wat het vasthoudt.`;
    }
    return null;
  }

  if (soort === 'Run') {
    const hr = reeks('hr_rest', currentDate, 28);
    if (hr.length >= 8) {
      const helft = Math.floor(hr.length / 2);
      const oud = gem(hr.slice(0, helft));
      const nu = gem(hr.slice(helft));
      // Twee fouten die hier stonden. De drempel was een halve slag, maar
      // de getallen worden afgerond, dus las zij "van 60 naar 60". En de
      // zin erna, "dat gebeurt alleen door dit soort kilometers", wees een
      // oorzaak aan die de app niet kent: slaap, cyclus en medicatie
      // verschuiven een rusthartslag net zo goed. Nu alleen een daling die
      // na afronden zichtbaar is, met de basis erbij en zonder oorzaak.
      const oudR = Math.round(oud); const nuR = Math.round(nu);
      if (nuR < oudR) {
        return `Je rusthartslag ging van ${oudR} naar ${nuR}: `
          + 'de laatste twee weken tegen de twee weken daarvoor.';
      }
    }
    const w = lees('gc_workouts', [])
      .filter(x => x?.date > addDays(currentDate, -7) && x?.date <= currentDate)
      // Zwemmeters zijn geen loopkilometers; kracht heeft geen afstand.
      .filter(x => x?.activityType == null || x.activityType === 'run' || x.activityType === 'walk');
    if (w.length) {
      const km = w.reduce((s, x) => s + (Number(x.distance) || 0), 0);
      if (km > 0) {
        return `${String(km.toFixed(1)).replace('.', ',')} km in de afgelopen week.`;
      }
    }
    return null;
  }

  if (soort === 'Day Off') {
    const s = reeks('sleep_hours', currentDate, 7);
    if (s.length >= 3) {
      return `Je sliep de laatste ${s.length} nachten gemiddeld `
        + `${String(gem(s).toFixed(1)).replace('.', ',')} uur.`;
    }
    return null;
  }

  // Geen schema: dan de lijn van haar gewicht, en alleen als die er is.
  const g = reeks('weight', currentDate, 28);
  if (g.length >= 8) {
    const helft = Math.floor(g.length / 2);
    const verschil = gem(g.slice(0, helft)) - gem(g.slice(helft));
    if (verschil > 0.3) {
      return `Je bent in vier weken ${String(verschil.toFixed(1)).replace('.', ',')} kg `
        + 'lichter geworden.';
    }
  }
  return null;
}

function reeks(metric, asOf, dagen) {
  try {
    return series(metric, { asOf, since: addDays(asOf, -(dagen - 1)) })
      .map(o => o.value).filter(v => typeof v === 'number');
  } catch { return []; }
}
const gem = a => a.reduce((s, x) => s + x, 0) / a.length;
const kort = d => {
  if (!d) return '';
  const [, m, dag] = d.split('-');
  return `${Number(dag)}/${Number(m)}`;
};

// ── Wat er vandaag staat ────────────────────────────────────────
//
// De actie komt uit het Science2Move-schema en niet uit een tweede
// motor. Dat was een echt probleem: Vandaag rekende zelf een voorstel
// uit terwijl Plan het schema las, en op vrijdag 18 december zeiden ze
// allebei iets anders. Eén bron, en als het schema niets zegt staat dat
// er ook.
export function dichterbij({ currentDate = todayLocal() } = {}) {
  const doel = loadDoel();
  const race = (lees('gc_race_goals', [])
    .filter(r => r?.enabled !== false && r?.date >= currentDate)
    .sort((a, b) => String(a.date).localeCompare(String(b.date))))[0] || null;

  let it = null;
  try { it = planOp(currentDate); } catch { it = null; }

  const actie = it
    ? [it.titel, it.minuten ? `${it.minuten} min` : null].filter(Boolean).join(' · ')
    : null;

  return {
    heeftPlan: !!it,
    soort: it?.soort || null,
    actie,
    zin: verlangen(it, doel, race),
    bewijs: bewijsVoor(it, currentDate),
    race: race ? { naam: race.name, datum: race.date } : null,
  };
}
