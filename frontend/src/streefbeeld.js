// ── De finishfoto ───────────────────────────────────────────────
//
// WAT ZIJ VROEG
//
// "Ik wil de Lijn-tab echt visueel, met progressiefoto's en alles om
// elke dag te kunnen kijken waar ik naar streef. Een soort koelkastfoto
// en finishfoto zeg maar, met ideale tijd / hartslag / zelfzorg /
// figuur / gewicht etc."
//
// Dus: niet waar ze staat — dat is het dashboard erboven — maar waar ze
// naartoe gaat, in één beeld, elke dag te bekijken.
//
// ─────────────────────────────────────────────────────────────────
// DE TOON, EN WAAROM DIE HIER IN DE CODE STAAT
//
// Zij koos deze expliciet: "eerder laten verlangen; dus als je vandaag x
// en x doet zie je morgen al dit resultaat." Niet afrekenen.
//
// Dat is een ontwerpregel met tanden, want het verschil tussen de twee
// zit in één woord. "Nog 7,2 kg te gaan" is een rekening. "55 kg, en je
// dij nog 52 — dan ben je slank én sterk" is een beeld. Beide staan op
// hetzelfde getal; alleen het tweede is waar zij om vroeg.
//
// Daarom levert elke regel hier drie dingen: het streefgetal, waar ze nu
// staat, en wat het ís als het er staat. Geen tekort, geen percentage
// gehaald, geen rode cijfers.
//
// ─────────────────────────────────────────────────────────────────
// GEEN NIEUWE WAARHEID
//
// Deze module rekent niets zelf uit. Elk getal komt uit de plek die het
// al bezat: het gewichtsdoel uit lichaamsdoel.js, de maten uit de
// tijdlijn, de race uit de racedoelen, de reeks uit groenedag.js. Dat is
// de hele regel van deze herinrichting — en een streefbeeld dat zijn
// eigen doelen verzint, is de elfde racetijd.

import { todayLocal, daysBetween } from './datetime';
import { loadDoel } from './lichaamsdoel';
import { latest, rollingMean } from './timeline';
import { loadRaceGoals } from './raceGoalModel';
import { bodemGehaald } from './groenedag';

const KEY = 'gc_doelfoto';

// De koelkastfoto: welk fotomoment zij als streefbeeld aanwijst. Niet een
// foto van iemand anders en niet een foto van de app — haar eigen, en zij
// kiest welke.
export function loadDoelfoto() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    return v && v.date ? v : null;
  } catch { return null; }
}

export function saveDoelfoto(keuze) {
  try {
    if (!keuze) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify({ date: keuze.date,
      type: keuze.type || 'voor' }));
  } catch { /* opslag kan geweigerd worden */ }
  return loadDoelfoto();
}

const nl = (v, d = 1) => (v == null ? null
  : String(Number(v).toFixed(d)).replace('.', ','));
const mmss = (sec) => {
  if (!Number.isFinite(sec)) return null;
  const m = Math.floor(sec / 60), s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
};

// ── Het beeld ───────────────────────────────────────────────────
//
// Vijf regels, in de volgorde waarin zij haar doelen zelf noemde:
// gewicht, figuur, hardlopen, zelfzorg. De vijfde is de race zelf, als er
// een doelrace staat.
export function streefbeeld({ currentDate = todayLocal(), logs = {},
  doel = null, races = null } = {}) {
  const d = doel || loadDoel();
  const regels = [];

  // 1 · Gewicht. Het zevendaagse gemiddelde is het oordeel, niet vandaag.
  const nu7 = (() => {
    try { return rollingMean('weight', 7, { asOf: currentDate }); }
    catch { return null; }
  })();
  regels.push({
    id: 'gewicht',
    doel: `${nl(d.doelKg, 0)} kg`,
    nu: nu7 != null ? `${nl(nu7, 1)} kg` : null,
    wat: `Bij ${d.lengteCm} cm is ${nl(d.doelKg, 0)} kg een BMI van `
      + `${nl((d.doelKg / ((d.lengteCm / 100) ** 2)), 1)}. Slank, met marge.`,
    // Niet "nog zoveel te gaan" maar hoeveel er al af is. Dezelfde
    // afstand, een ander beeld — en zij vroeg om het tweede.
    onderweg: nu7 != null && nu7 > d.doelKg
      ? `${nl(nu7 - d.doelKg, 1)} kg tussen jou en dat getal.`
      : nu7 != null ? 'Je staat er.' : null,
  });

  // 2 · Figuur. De toets van "sterk": blijven die twee maten staan?
  const dij = (() => { try { return latest('thigh', { asOf: currentDate })?.value ?? null; }
    catch { return null; } })();
  const arm = (() => { try { return latest('arm', { asOf: currentDate })?.value ?? null; }
    catch { return null; } })();
  regels.push({
    id: 'figuur',
    doel: `dij ${nl(d.dijCm, 0)} · arm ${nl(d.armCm, 0)} cm`,
    nu: dij != null || arm != null
      ? `${dij != null ? `dij ${nl(dij, 0)}` : 'dij —'} · `
        + `${arm != null ? `arm ${nl(arm, 0)}` : 'arm —'} cm`
      : null,
    wat: 'Dit is het verschil tussen slank en alleen kleiner. Blijven deze '
      + 'twee staan terwijl het gewicht zakt, dan is het gelukt.',
    onderweg: (dij != null && dij >= d.dijCm) || (arm != null && arm >= d.armCm)
      ? 'Je maten staan nog. Dat is precies de bedoeling.'
      : (dij != null || arm != null) ? 'Meet dit maandelijks — vaker zegt niets.'
        : 'Nog niet gemeten. Eén meting nu is het ijkpunt voor de rest van het jaar.',
  });

  // 3 · Hardlopen. Het doel komt uit de doelrace, niet uit een wens die
  //     ergens los in de app staat.
  const alle = races || (() => { try { return loadRaceGoals(); } catch { return []; } })();
  const race = alle
    .filter(r => r && r.enabled !== false && r.date && r.date >= currentDate)
    .sort((a, b) => (a.type === 'TARGET' ? -1 : 1) - (b.type === 'TARGET' ? -1 : 1)
      || a.date.localeCompare(b.date))[0] || null;
  if (race?.targetTimeSec && race.distanceKm) {
    const tempo = race.targetTimeSec / race.distanceKm;
    regels.push({
      id: 'hardlopen',
      doel: `${race.distanceKm} km in ${mmss(race.targetTimeSec)}`,
      nu: null,
      wat: `Dat is ${mmss(tempo)} per kilometer. ${race.name}, `
        + `${race.date.slice(8)}-${race.date.slice(5, 7)}.`,
      onderweg: `${daysBetween(currentDate, race.date)} dagen.`,
    });
  }

  // 4 · Zelfzorg. Hier stond "90 dagen op rij · Morgen maakt er één van
  //     meer." Dat is een reeks die breekt: één gemiste week en het getal
  //     staat weer laag, met een tekort dat je kunt aflezen. Op Vandaag
  //     was die tekst al weggehaald (DagScherm.jsx); op Lijn stond hij er
  //     nog. Nu telt hij alle groene dagen bij elkaar, en die teller gaat
  //     nooit terug.
  const groeneDagen = Object.entries(logs || {})
    .filter(([d, l]) => d <= currentDate && bodemGehaald(l || {}).groen).length;
  regels.push({
    id: 'zelfzorg',
    doel: 'elke dag een groene dag',
    nu: groeneDagen > 0
      ? `${groeneDagen} groene ${groeneDagen === 1 ? 'dag' : 'dagen'}` : null,
    wat: 'De bodem is één meting. Dat is met opzet laag: een groene dag moet '
      + 'haalbaar zijn op je slechtste dag.',
    onderweg: groeneDagen > 0
      ? 'Elke groene dag telt erbij; er gaat er nooit een af.'
      : 'Eén meting vandaag en hij staat.',
  });

  return {
    regels,
    doelfoto: loadDoelfoto(),
    // De zin die bovenaan het beeld hoort. Geen samenvatting van de
    // getallen — die staan eronder — maar waar het geheel voor is.
    kop: 'Rank, slank en sterk — en je ritme op orde.',
  };
}
