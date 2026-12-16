// ── Mijn Bewijs: wat er aantoonbaar gebeurd is ──────────────────
//
// WAT ZIJ VROEG (addendum V4, VERLANGEN)
//
// "Een blijvende visuele verzameling van bereikte mijlpalen. Genereer deze
// vanuit betrouwbare trainingsgegevens en laat mij handmatig foto's en
// herinneringen toevoegen. Vier prestaties, consistentie, hervatting en
// verstandige trainingsaanpassingen."
//
// ─────────────────────────────────────────────────────────────────
// VIER SOORTEN, EN WAAROM JUIST DEZE VIER
//
// Zij noemde ze zelf, en het is geen willekeurig rijtje. Een app die
// alleen prestaties viert, beloont precies het gedrag dat haar eerder een
// zware wedstrijdafstand op een veel te hoge hartslag liet lopen, vlak
// voordat het misging. De andere drie zijn het tegenwicht:
//
//   · PRESTATIE    — een snelste, een langste, een eerste.
//   · CONSISTENTIE — niet hard, maar lang volgehouden.
//   · HERVATTING   — na een onderbreking weer begonnen. Dit is in haar
//                    geschiedenis het moeilijkste en het zeldzaamste, en
//                    het stond nergens geteld.
//   · AANPASSING   — een training ingekort of overgeslagen op een dag die
//                    daarom vroeg. Dat is een prestatie, geen gemis, en
//                    zolang de app dat niet zegt blijft het voelen als
//                    falen.
//
// WAT HIER NIET IN KOMT
//
// Geen mijlpaal zonder brongegeven. Elk item draagt de datum en het getal
// waaruit het is afgeleid, zodat zij kan nakijken waar het vandaan komt.
// Een "bewijs" dat niet te controleren is, is geen bewijs.
//
// En: dit bestand verzint geen drempels. Een snelste tijd is pas een
// mijlpaal als er genoeg vergelijkbare trainingen vóór staan — anders is
// de eerste meting altijd een record en betekent het woord niets.
// ─────────────────────────────────────────────────────────────────

import { todayLocal, addDays, daysBetween } from './datetime';
import { bodemGehaald } from './groenedag';

export const KEY = 'gc_bewijs_eigen';

export const SOORT = {
  PRESTATIE: 'prestatie',
  CONSISTENTIE: 'consistentie',
  HERVATTING: 'hervatting',
  AANPASSING: 'aanpassing',
  EIGEN: 'eigen',
};

export const SOORTLABEL = {
  [SOORT.PRESTATIE]: 'prestatie',
  [SOORT.CONSISTENTIE]: 'volgehouden',
  [SOORT.HERVATTING]: 'opnieuw begonnen',
  [SOORT.AANPASSING]: 'verstandig bijgesteld',
  [SOORT.EIGEN]: 'van jou',
};

// Hoeveel vergelijkbare trainingen er vóór moeten staan voordat "snelste"
// of "langste" iets betekent. Onder de vijf is het een toevalstreffer met
// een medaille eromheen.
export const MINIMAAL_VOOR_RECORD = 5;

// Een onderbreking: zoveel dagen zonder enige loop- of krachtdag. Twee
// weken, want dat is langer dan een geplande rustweek en korter dan een
// seizoen.
export const ONDERBREKING_DAGEN = 14;

// Hoe lang een reeks moet duren om een mijlpaal te zijn. Vier weken: de
// eerste periode waarin volhouden iets anders is dan een goede week.
export const CONSISTENTIE_DAGEN = 28;

// ── Eigen herinneringen ─────────────────────────────────────────
//
// Zij wil zelf foto's en herinneringen kunnen toevoegen. Die staan los
// van de afgeleide mijlpalen opgeslagen: afgeleide items worden elke keer
// opnieuw berekend, en als haar eigen herinneringen daartussen zouden
// staan, verdwijnen ze bij de eerste herberekening.
export function loadEigen() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || 'null');
    return Array.isArray(r?.items) ? r.items : [];
  } catch { return []; }
}

export function saveEigen(items) {
  try {
    localStorage.setItem(KEY, JSON.stringify({
      items: Array.isArray(items) ? items : [],
      bijgewerkt: new Date().toISOString(),
    }));
    return true;
  } catch { return false; }
}

export function voegEigenToe({ datum, titel, tekst = null, foto = null }) {
  if (!datum || !titel) return null;
  const item = {
    id: `eigen:${datum}:${Date.now().toString(36)}`,
    soort: SOORT.EIGEN, datum, titel, tekst, foto,
    bewijs: 'door jou toegevoegd',
  };
  saveEigen([...loadEigen(), item]);
  return item;
}

export function verwijderEigen(id) {
  saveEigen(loadEigen().filter(x => x.id !== id));
}

// ── De afgeleide mijlpalen ──────────────────────────────────────

function loopDagen(logs) {
  return Object.entries(logs || {})
    .filter(([, l]) => Number(l?.run_distance_km) > 0 || Number(l?.run_minutes) > 0)
    .map(([datum, l]) => ({
      datum,
      km: Number(l.run_distance_km) || null,
      min: Number(l.run_minutes) || null,
      hr: Number(l.run_hr_avg) || null,
      tempo: (Number(l.run_distance_km) > 0 && Number(l.run_minutes) > 0)
        ? Number(l.run_minutes) / Number(l.run_distance_km) : null,
    }))
    .sort((a, b) => a.datum.localeCompare(b.datum));
}

function actiefOp(logs, datum) {
  const l = logs?.[datum];
  if (!l) return false;
  return Number(l.run_distance_km) > 0 || Number(l.run_minutes) > 0
    || !!l.strength_done || Number(l.strength_minutes) > 0;
}

function tempoTekst(minPerKm) {
  if (!minPerKm || !Number.isFinite(minPerKm)) return null;
  const m = Math.floor(minPerKm);
  const s = Math.round((minPerKm - m) * 60);
  return `${m}:${String(s).padStart(2, '0')}/km`;
}

export function afgeleid({ currentDate = todayLocal(), logs = {} } = {}) {
  const uit = [];
  const lopen = loopDagen(logs).filter(x => x.datum <= currentDate);

  // 1 · De langste afstand, zodra er genoeg vóór staat.
  if (lopen.length > MINIMAAL_VOOR_RECORD) {
    const metKm = lopen.filter(x => x.km);
    let best = null;
    for (let i = MINIMAAL_VOOR_RECORD; i < metKm.length; i++) {
      const eerder = metKm.slice(0, i);
      const nu = metKm[i];
      if (nu.km > Math.max(...eerder.map(x => x.km))) best = nu;
    }
    if (best) {
      uit.push({
        id: `prestatie:afstand:${best.datum}`,
        soort: SOORT.PRESTATIE,
        datum: best.datum,
        titel: `Je langste afstand: ${String(best.km).replace('.', ',')} km`,
        tekst: 'Verder dan je ooit eerder in deze app hebt gelopen.',
        bewijs: `${best.km} km op ${best.datum}`,
      });
    }
  }

  // 2 · Het snelste tempo, maar alleen bij een vergelijkbare afstand.
  //     Een snelle kilometer naast een langzame tien is geen record maar
  //     een andere training.
  const metTempo = lopen.filter(x => x.tempo && x.km >= 3);
  if (metTempo.length > MINIMAAL_VOOR_RECORD) {
    let best = null;
    for (let i = MINIMAAL_VOOR_RECORD; i < metTempo.length; i++) {
      const eerder = metTempo.slice(0, i);
      const nu = metTempo[i];
      if (nu.tempo < Math.min(...eerder.map(x => x.tempo))) best = nu;
    }
    if (best) {
      uit.push({
        id: `prestatie:tempo:${best.datum}`,
        soort: SOORT.PRESTATIE,
        datum: best.datum,
        titel: `Je snelste tempo: ${tempoTekst(best.tempo)}`,
        tekst: `Over ${String(best.km).replace('.', ',')} km.`,
        bewijs: `${tempoTekst(best.tempo)} op ${best.datum}`,
      });
    }
  }

  // 3 · Consistentie: vier weken waarin elke week iets gebeurde.
  //     Niet "elke dag" — dat is een norm en die breekt.
  {
    let aaneen = 0, start = null, best = null;
    for (let d = addDays(currentDate, -364); d <= currentDate; d = addDays(d, 7)) {
      const ietsDezeWeek = Array.from({ length: 7 }, (_, i) => addDays(d, i))
        .some(x => x <= currentDate && actiefOp(logs, x));
      if (ietsDezeWeek) {
        if (!aaneen) start = d;
        aaneen++;
        if (aaneen >= Math.round(CONSISTENTIE_DAGEN / 7)
            && (!best || aaneen > best.weken)) {
          best = { weken: aaneen, start, eind: addDays(d, 6) };
        }
      } else { aaneen = 0; start = null; }
    }
    if (best) {
      uit.push({
        id: `consistentie:${best.start}`,
        soort: SOORT.CONSISTENTIE,
        datum: best.eind > currentDate ? currentDate : best.eind,
        titel: `${best.weken} weken achter elkaar in beweging`,
        tekst: 'Elke week iets. Dat is het soort dat blijft werken.',
        bewijs: `vanaf ${best.start}`,
      });
    }
  }

  // 4 · Hervatting: na twee weken stil weer begonnen.
  //
  //     Dit is in haar geschiedenis het zeldzaamste en het zwaarste, en
  //     het werd nergens geteld. Juist hier hoort iets te staan.
  {
    const actieveDagen = [];
    for (let d = addDays(currentDate, -729); d <= currentDate; d = addDays(d, 1)) {
      if (actiefOp(logs, d)) actieveDagen.push(d);
    }
    for (let i = 1; i < actieveDagen.length; i++) {
      const gat = daysBetween(actieveDagen[i - 1], actieveDagen[i]);
      if (gat >= ONDERBREKING_DAGEN) {
        uit.push({
          id: `hervatting:${actieveDagen[i]}`,
          soort: SOORT.HERVATTING,
          datum: actieveDagen[i],
          titel: 'Je bent opnieuw begonnen',
          tekst: `Na ${gat} dagen zonder training. Dat is moeilijker dan `
            + 'doorgaan, en het telt zwaarder.',
          bewijs: `${gat} dagen tussen ${actieveDagen[i - 1]} en ${actieveDagen[i]}`,
        });
      }
    }
  }

  // 5 · Verstandige aanpassing: een dag waarop zij meette dat het niet
  //     ging, en niet ging trainen. Dat is een besluit en geen gat — maar
  //     alleen als er een meting staat; anders weten we niets.
  //
  // ── Eén kaart, niet één per keer ──────────────────────────────
  //
  // Dit duwde per datum een eigen mijlpaal naar buiten, en op haar
  // scherm stond "Je luisterde naar je lichaam" daardoor drie keer
  // woordelijk hetzelfde onder elkaar, alleen met een andere datum.
  // Dat holt precies uit wat deze kaart moet doen: drie keer hetzelfde
  // leest als opvulling, niet als bewijs.
  // Het worden er nu één, met het aantal erin. Dat is sterker ook:
  // één keer kan toeval zijn, zes keer is een gewoonte.
  const aanpassingen = [];
  for (const [datum, l] of Object.entries(logs || {})) {
    if (datum > currentDate) continue;
    const gemeten = bodemGehaald(l || {}).groen;
    const nietGetraind = !actiefOp(logs, datum);
    const slechtGevoel = Number(l?.energy) <= 1
      || Number(l?.headache_severity) >= 2 || l?.recovery_check === 'poor';
    if (gemeten && nietGetraind && slechtGevoel) aanpassingen.push(datum);
  }
  if (aanpassingen.length) {
    aanpassingen.sort();
    const laatste = aanpassingen[aanpassingen.length - 1];
    const n = aanpassingen.length;
    uit.push({
      id: `aanpassing:${laatste}`,
      soort: SOORT.AANPASSING,
      datum: laatste,
      titel: n === 1 ? 'Je luisterde naar je lichaam'
        : `${n}× luisterde je naar je lichaam`,
      tekst: 'Gemeten, gewogen, en niet gegaan. Dat is de beslissing die '
        + 'een seizoen heel houdt.',
      bewijs: n === 1 ? `meting zonder training op ${laatste}`
        : `${n} dagen gemeten zonder te trainen, laatst op ${laatste}`,
    });
  }

  return uit;
}

// ── Alles bij elkaar, nieuwste eerst ────────────────────────────
export function bewijs({ currentDate = todayLocal(), logs = {},
  maxPerSoort = 3 } = {}) {
  const alles = [...afgeleid({ currentDate, logs }), ...loadEigen()]
    .filter(x => x?.datum && x.datum <= currentDate)
    .sort((a, b) => b.datum.localeCompare(a.datum));

  // Per soort hooguit een paar, anders verdrinkt een zeldzame hervatting
  // tussen tien aanpassingen.
  const geteld = {};
  const uit = [];
  for (const x of alles) {
    geteld[x.soort] = (geteld[x.soort] || 0) + 1;
    if (x.soort === SOORT.EIGEN || geteld[x.soort] <= maxPerSoort) uit.push(x);
  }
  return {
    items: uit,
    aantal: uit.length,
    perSoort: Object.fromEntries(Object.values(SOORT)
      .map(s => [s, uit.filter(x => x.soort === s).length])),
  };
}
