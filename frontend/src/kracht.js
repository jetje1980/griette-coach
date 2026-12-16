// ── De krachtsessie: uitvoerbaar, en eerlijk over de herkomst ───
//
// WAT DIT IS
//
// Science2Move schrijft voor de 31 krachtdagen niets voor. Dat staat in
// twee TrainingPeaks-exports (geen enkele Strength-rij heeft een
// omschrijving) en het trainingsregister zegt het zelf. De oefeningen
// hier komen uit haar eigen historie bij Cathelijne, 2022 tot 2024:
// 24 oefeningen, elk met de letterlijke techniektekst uit een bronsessie,
// de datum waarop dat stond, en hoe vaak het in haar historie voorkomt.
//
// Daarmee is dit een voorstel en geen voorschrift. Elk scherm dat deze
// module gebruikt hoort dat te laten zien; `status` en `bronstatus`
// reizen daarom overal mee.
//
// WAT DEZE MODULE NIET DOET
//
// Geen automatische progressie. Niet op kalenderweek, niet op een
// goede horloge-score, niet op "vorige keer ging het goed". Zij heeft
// long covid: een inspanning kan pas een of twee dagen later aankomen,
// en een wearable die groen staat weet dat niet. Progressie komt
// daarom alleen uit wat zij zelf registreert, en wordt geblokkeerd
// zodra er klachten zijn — ook als alle andere signalen goed staan.
//
// Geen inhaalsessies. Een overgeslagen dag is overgeslagen.
//
// De historische doseringen (20-30 herhalingen, planken tot 60
// seconden, een deadlift van 24 kg) zijn waar zij vóór long covid
// stond. Ze blijven zichtbaar als context en worden nooit het
// startvoorstel.

import { todayLocal } from './datetime';

export const BIB_KEY = 'gc_kracht_bib';
export const LOG_KEY = 'gc_kracht_log';

const lees = (key, leeg) => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    return v ?? leeg;
  } catch { return leeg; }
};
const schrijf = (key, v) => {
  try { localStorage.setItem(key, JSON.stringify(v)); return true; }
  catch { return false; }
};

export function loadBib() { return lees(BIB_KEY, null); }
export function loadLogs() {
  const v = lees(LOG_KEY, []);
  return Array.isArray(v) ? v : [];
}

// ── Welke oefeningen horen bij deze dag ─────────────────────────
//
// Blok A of B volgt uit de titel van de kalenderdag; die koppeling
// staat in de gegevens en niet hier, zodat een volgend blok met andere
// titels niets aan deze code verandert.
//
// Wat níét vanzelf meekomt: het blok 'later' (adductor-zijplank, bear
// crawl, squat jumps) en de oefeningen zonder blok. Die staan wel in de
// bibliotheek en zijn met de hand toe te voegen, maar een module die ze
// vanzelf inplant zou precies de opbouw maken die hier niet hoort.
export function blokVoor(titel, bib = null) {
  const b = bib || loadBib();
  return b?.koppeling?.[titel] || null;
}

export function oefeningenVan(blok, bib = null) {
  const b = bib || loadBib();
  if (!b?.oefeningen || !blok) return [];
  return b.oefeningen.filter(o => o.groep === blok);
}

export function extraOefeningen(bib = null) {
  const b = bib || loadBib();
  if (!b?.oefeningen) return { later: [], ongedeeld: [] };
  return {
    later: b.oefeningen.filter(o => o.groep === 'later'),
    ongedeeld: b.oefeningen.filter(o => !o.groep),
  };
}

// ── Het voorstel voor vandaag ───────────────────────────────────
//
// De dosering komt uit `voorgestelde_start` en nergens anders. Staat
// die er niet, dan blijft het leeg: dan is er geen voorstel en vult zij
// zelf in. Een lege dosering is eerlijker dan een verzonnen getal.
//
// Een oefening met een ambigue bronregel ('60min' bij een oefening die
// elders in seconden staat) krijgt nooit een timerwaarde mee. De tekst
// blijft zichtbaar als markering.
export function stelSessieVoor({ datum = todayLocal(), titel = null,
  blok = null, bib = null, maxOefeningen = 4 } = {}) {
  const b = bib || loadBib();
  const code = blok || blokVoor(titel, b);
  if (!b || !code) return null;
  const alle = oefeningenVan(code, b);
  return {
    datum,
    blok: code,
    blokTitel: b.blokken?.[code] || null,
    sessie: titel,
    status: b.status || null,
    herkomst: 'voorstel op basis van Cathelijne',
    regels: b.regels || [],
    // Vier is geen regel uit de bron maar een keuze: haar eigen
    // voorbeeldsessie had er vier, en de bron zegt "kies een klein
    // aantal passende oefeningen". De rest blijft één tik ver weg.
    oefeningen: alle.slice(0, maxOefeningen).map(o => voorstelRegel(o)),
    optioneel: alle.slice(maxOefeningen).map(o => voorstelRegel(o)),
    duurBekend: false,
  };
}

function voorstelRegel(o) {
  return {
    id: o.id,
    naam: o.naam,
    dose: o.voorgestelde_start || null,
    historisch: o.historische_dosering || null,
    techniek: o.techniek || null,
    techniekDatum: o.bron_datum || null,
    letOp: o.let_op || null,
    materiaal: o.materiaal || [],
    links: o.links || [],
    bronstatus: o.bronstatus || null,
    vindplaatsen: o.vindplaatsen ?? null,
    ambigu: o.ambigu || [],
    // Geen timerwaarde uit de bron. Alleen een expliciet aantal
    // seconden in de voorgestelde start wordt een timer.
    timerSec: timerUit(o.voorgestelde_start, o.ambigu),
    completed: false,
    overgeslagen: false,
  };
}

// "1 × 10 sec per kant" → 10. "1 × 5 per kant" → null (dat is een
// aantal herhalingen en geen tijd). Minuten uit een bronregel worden
// bewust niet overgenomen.
export function timerUit(start, ambigu = []) {
  if (!start || (ambigu && ambigu.length)) return null;
  const m = /(\d+)\s*(sec|seconden)\b/i.exec(start);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) && n > 0 && n <= 120 ? n : null;
}

// ── Wat er werkelijk gebeurd is ─────────────────────────────────
//
// De vorm komt uit haar eigen voorbeeld: sessie, oefeningen met dose en
// completed, een RPE en een vrij veld. Daar staat bij wat de opdracht
// vraagt: per oefening sets, herhalingen of seconden, gewicht, kant,
// klacht en reden voor overslaan, en voor de hele sessie of ze gestopt
// is en hoe het 24 en 48 uur later voelde.
export function logSessie(log) {
  const logs = loadLogs();
  const rij = {
    id: log.id || `kracht-${log.datum}-${Date.now()}`,
    datum: log.datum || todayLocal(),
    blok: log.blok || null,
    sessie: log.sessie || null,
    oefeningen: (log.oefeningen || []).map(o => ({
      id: o.id || null, naam: o.naam, dose: o.dose ?? null,
      completed: !!o.completed, overgeslagen: !!o.overgeslagen,
      reden: o.reden || null, sets: o.sets ?? null, reps: o.reps ?? null,
      sec: o.sec ?? null, gewicht: o.gewicht ?? null, kant: o.kant || null,
      rpe: o.rpe ?? null, klacht: o.klacht || null, opmerking: o.opmerking || null,
    })),
    rpe: log.rpe ?? null,
    feedback: log.feedback || '',
    klachten: log.klachten || null,
    gestopt: !!log.gestopt,
    // Het gekozen voorstel blijft bewaard náást wat er werkelijk
    // gebeurde, zodat achteraf te zien is wat is aangepast.
    voorstel: log.voorstel || null,
    herstel: { na24: null, na48: null, ...(log.herstel || {}) },
    gelogd: new Date().toISOString(),
  };
  const i = logs.findIndex(x => x.id === rij.id);
  if (i >= 0) logs[i] = rij; else logs.push(rij);
  schrijf(LOG_KEY, logs);
  return rij;
}

export function herstelInvullen(id, veld, waarde) {
  const logs = loadLogs();
  const rij = logs.find(x => x.id === id);
  if (!rij) return null;
  rij.herstel = { ...(rij.herstel || {}), [veld]: waarde };
  schrijf(LOG_KEY, logs);
  return rij;
}

// ── Progressie, maar alleen uit eigen registratie ───────────────
//
// Niet uit de bron. Het historische maximum van 20 of 30 herhalingen
// zegt niets over nu, en zou als "doel" op het scherm een opbouw
// suggereren die niemand heeft voorgeschreven.
export function progressieVan(oefeningId, logs = null) {
  const rijen = (logs || loadLogs())
    .flatMap(l => (l.oefeningen || [])
      .filter(o => o.id === oefeningId && o.completed)
      .map(o => ({ datum: l.datum, ...o })))
    .sort((a, b) => a.datum.localeCompare(b.datum));
  if (!rijen.length) return { bekend: false, keer: 0 };
  const laatste = rijen[rijen.length - 1];
  return {
    bekend: true,
    keer: rijen.length,
    eerste: rijen[0].datum,
    laatste: laatste.datum,
    laatsteDose: laatste.dose ?? null,
    laatsteReps: laatste.reps ?? null,
    laatsteSec: laatste.sec ?? null,
    laatsteGewicht: laatste.gewicht ?? null,
    reeks: rijen.map(r => ({ datum: r.datum, reps: r.reps, sec: r.sec,
      gewicht: r.gewicht, rpe: r.rpe })),
  };
}

// ── De veiligheidspoort ─────────────────────────────────────────
//
// Dit is het hart van de adaptieve logica en tegelijk het saaiste stuk
// code: het zegt bijna altijd "niet zwaarder". Dat is de bedoeling.
//
// Een klacht blokkeert progressie, ook bij een goede wearable-score.
// Een klacht die pas na 24 of 48 uur kwam telt even zwaar als een
// klacht tijdens de sessie — dat is precies het patroon dat bij long
// covid wordt gemist. Een gestopte sessie telt als signaal.
//
// Bij onduidelijkheid is de uitkomst 'onbekend' en geen voorstel. De
// opdracht is daar expliciet over: bij onduidelijke tolerantie geen
// zwaar uitvoeringsvoorstel genereren.
export const POORT = {
  KLACHT: 'klacht',
  NA_INSPANNING: 'klacht na inspanning',
  GESTOPT: 'sessie gestopt',
  ONBEKEND: 'onvoldoende gegevens',
  RUIMTE: 'ruimte',
};

export function veiligheidspoort({ datum = todayLocal(), logs = null,
  klachtenVandaag = null, venster = 14 } = {}) {
  const alle = logs || loadLogs();
  const grens = schuif(datum, -venster);
  const recent = alle.filter(l => l.datum >= grens && l.datum <= datum);
  const redenen = [];

  if (klachtenVandaag) redenen.push({ poort: POORT.KLACHT, wat: klachtenVandaag,
    wanneer: datum });

  for (const l of recent) {
    if (l.klachten) redenen.push({ poort: POORT.KLACHT, wat: l.klachten, wanneer: l.datum });
    if (l.gestopt) redenen.push({ poort: POORT.GESTOPT, wat: 'sessie vroegtijdig gestopt',
      wanneer: l.datum });
    for (const veld of ['na24', 'na48']) {
      const h = l.herstel?.[veld];
      if (h && h !== 'goed') {
        redenen.push({ poort: POORT.NA_INSPANNING,
          wat: `${veld === 'na24' ? '24' : '48'} uur later: ${h}`, wanneer: l.datum });
      }
    }
    for (const o of l.oefeningen || []) {
      if (o.klacht) redenen.push({ poort: POORT.KLACHT,
        wat: `${o.naam}: ${o.klacht}`, wanneer: l.datum });
    }
  }

  if (redenen.length) {
    return { mag: false, poort: redenen[0].poort, redenen,
      advies: 'Houd de dosering gelijk of lichter. Progressie pas als dit een '
        + 'aantal sessies achter elkaar rustig is gegaan.' };
  }
  if (recent.length < 3) {
    return { mag: false, poort: POORT.ONBEKEND, redenen: [],
      advies: `Nog ${3 - recent.length} sessie(s) te weinig om iets over opbouw te `
        + 'zeggen. Tot die tijd blijft het voorstel het startvoorstel.' };
  }
  return { mag: true, poort: POORT.RUIMTE, redenen: [],
    advies: 'De laatste sessies gingen rustig. Als jij dat ook zo voelt, mag er een '
      + 'herhaling of een paar seconden bij — jouw keuze, niet die van de app.' };
}

function schuif(d, n) {
  const x = new Date(`${d}T12:00:00`);
  x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10);
}

// ── Herstel navragen ────────────────────────────────────────────
//
// Niet "hoe ging het", maar: is er daarna nog iets gekomen. Een sessie
// van eergisteren kan vandaag pas aankomen.
export function openHerstelvragen({ datum = todayLocal(), logs = null } = {}) {
  return (logs || loadLogs())
    .filter(l => {
      const dagen = Math.round(
        (new Date(`${datum}T12:00:00`) - new Date(`${l.datum}T12:00:00`)) / 86400000);
      if (dagen === 1) return l.herstel?.na24 == null;
      if (dagen === 2) return l.herstel?.na48 == null;
      return false;
    })
    .map(l => ({ id: l.id, datum: l.datum, sessie: l.sessie,
      veld: l.datum === schuif(datum, -1) ? 'na24' : 'na48' }));
}
