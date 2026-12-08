// ── Wat kost een cyclusfase haar aan hartslag? ──────────────────
//
// Zij vroeg: hoe loop ik zaterdag qua cyclus, op basis van eerdere data?
// Dat is een betere vraag dan hij lijkt, want de app wist er wél iets van
// (cyclusdag, fase, het laatluteale venster) maar had nooit gemeten wat
// een fase haar werkelijk kost. Er stond een waarschuwing voor de late
// luteale week, gebouwd op algemene fysiologie, en verder niets.
//
// Hier staat het andersom: niet wat een fase hoort te doen, maar wat zij
// er in haar eigen blokken van laat zien.
//
// De maat is hartslag per eenheid snelheid. Tempo alleen deugt niet —
// dan meet je vooral of ze die dag hard wilde — en hartslag alleen ook
// niet, om dezelfde reden. De verhouding tussen die twee is wat een fase
// duurder of goedkoper maakt, en dat is precies wat zij wil weten.
//
// Eén waarschuwing die in de uitkomst hoort en niet alleen hier: dit
// rust bij haar op twee cycli. De richting is consistent, de precisie
// niet, en dat verschil moet op het scherm staan.

import { todayLocal } from './datetime';
import { blokken } from './raceDag';
import { cyclePosition, PHASE } from './cyclePatterns';

// Een blok telt mee vanaf vijf minuten: korter is een versnelling en
// zegt meer over haar wilskracht dan over haar economie.
export const FASE_MIN_SEC = 300;
export const FASE_MIN_METER = 500;
// ── Hoeveel is genoeg? ──────────────────────────────────────────
//
// Niet in blokken tellen maar in dágen. Eén intervalsessie levert drie
// of vier blokken op, en die zijn geen drie onafhankelijke waarnemingen
// van een cyclusfase — het is één dag, één nachtrust, één humeur.
//
// Dat verschil was geen theorie. Met een drempel van drie blokken kwam
// "menstruatie" eruit als haar beste fase, op grond van drie blokken uit
// één sessie op dag 4, en werd elke andere fase daaraan afgemeten. De
// midluteale fase kreeg zo een straf van twintig procent, oftewel
// drieëndertig slagen op racetempo. Dat is onzin, en het zou als getal
// op haar scherm zijn gekomen.
export const FASE_MIN_DAGEN = 3;

// ── Een cyclusdag die geen cyclusdag is ─────────────────────────
//
// Tussen 17 mei en 29 september staat geen menstruatiestart in haar
// gegevens. cyclePosition rekent dan gewoon door en komt op cyclusdag 93
// of 127. Dat is geen late luteale fase maar een gat in de registratie,
// en zulke blokken horen nergens mee te tellen.
export const FASE_MAX_DAG_MARGE = 7;

// En een cyclus die langer duurt dan dit is er geen. Bij haar staat er
// tussen 17 mei en 29 september niets, en cyclePosition maakt daar netjes
// één cyclus van 135 dagen van, met een nette fase-indeling eroverheen.
// Filteren op de dag alleen hielp niet: dag 93 ligt keurig binnen een
// cyclus van 135. De lengte zelf is wat niet klopt.
export const CYCLUS_MAX_DAGEN = 45;
// Verschillen kleiner dan dit lees ik niet als verschil. Op haar niveau
// is dat ongeveer twee slagen op racetempo.
export const FASE_RUIS_PCT = 2;

// Hartslag per km/u. Lager is efficiënter: minder slagen voor dezelfde
// snelheid. Niet om aan haar te tonen als getal — het is een verhouding,
// geen hartslag — maar om fasen mee te vergelijken.
function kosten(hr, paceMin) {
  const kmu = 60 / paceMin;
  return hr / kmu;
}

export function faseEconomie({ currentDate = todayLocal(), workouts = null,
  venster = 150 } = {}) {
  const alle = blokken({ currentDate, workouts, venster })
    .filter(b => b.sec >= FASE_MIN_SEC && b.meter >= FASE_MIN_METER);
  if (!alle.length) return { known: false, why: 'Geen blokken om op te rekenen.' };

  const metFase = alle.map(b => {
    const pos = cyclePosition(b.date, { asOf: currentDate });
    return { ...b, dag: pos.known ? pos.day : null, fase: pos.phase,
      cyclusLengte: pos.length || null, kosten: kosten(b.hr, b.paceMin) };
  }).filter(b => b.dag != null && b.fase !== PHASE.UNKNOWN
    // Een dag voorbij de cycluslengte plus wat marge betekent dat er een
    // menstruatiestart ontbreekt, niet dat de cyclus zo lang duurde.
    && (!b.cyclusLengte
      || (b.cyclusLengte <= CYCLUS_MAX_DAGEN
        && b.dag <= b.cyclusLengte + FASE_MAX_DAG_MARGE))
    // Een lopende cyclus heeft nog geen lengte; dan is de dag zelf de toets.
    && b.dag <= CYCLUS_MAX_DAGEN);

  if (!metFase.length) {
    return { known: false,
      why: 'Geen blokken waarvan de cyclusfase vaststaat. Zonder twee menstruatie'
        + 'startdata is elke fase een gok, en een geraden fase is erger dan geen fase.' };
  }

  const perFase = new Map();
  for (const b of metFase) {
    if (!perFase.has(b.fase)) perFase.set(b.fase, []);
    perFase.get(b.fase).push(b);
  }

  const lijst = [...perFase].map(([fase, bs]) => {
    // Eerst per dag middelen, dan over dagen. Anders weegt een sessie met
    // vier blokken vier keer zo zwaar als een sessie met één.
    const perDag = new Map();
    for (const b of bs) {
      if (!perDag.has(b.date)) perDag.set(b.date, []);
      perDag.get(b.date).push(b);
    }
    const dagKosten = [...perDag.values()]
      .map(ds => ds.reduce((a, b) => a + b.kosten, 0) / ds.length);
    return {
      fase,
      blokken: bs.length,
      sessies: perDag.size,
      dagen: [...new Set(bs.map(b => b.dag))].sort((a, b) => a - b),
      kosten: +(dagKosten.reduce((a, b) => a + b, 0) / dagKosten.length).toFixed(2),
      gemHr: Math.round(bs.reduce((a, b) => a + b.hr, 0) / bs.length),
      gemTempo: +(bs.reduce((a, b) => a + b.paceMin, 0) / bs.length).toFixed(2),
      genoeg: perDag.size >= FASE_MIN_DAGEN,
    };
  }).sort((a, b) => a.kosten - b.kosten);

  // ── Waar meet je de rest aan af? ──────────────────────────────
  //
  // Niet aan de goedkoopste fase: die is goedkoop omdat er weinig
  // metingen in zitten, en dan krijgt elke andere fase de meetfout van
  // die ene als straf. De maatstaf is de fase met de meeste losse
  // sessies — bij haar folliculair, wat toevallig ook de fase is waarin
  // de literatuur de referentie legt.
  const metGenoeg = lijst.filter(f => f.genoeg);
  const basis = metGenoeg.length
    ? metGenoeg.reduce((a, b) => (b.sessies > a.sessies ? b : a), metGenoeg[0])
    : lijst.reduce((a, b) => (b.sessies > a.sessies ? b : a), lijst[0]);
  const met = lijst.map(f => {
    const pct = +(((f.kosten - basis.kosten) / basis.kosten) * 100).toFixed(1);
    return { ...f, versusBeste: pct, merkbaar: Math.abs(pct) >= FASE_RUIS_PCT };
  });

  return {
    known: true,
    fasen: met,
    referentie: basis.fase,
    referentieSessies: basis.sessies,
    cycli: new Set(metFase.map(b => cyclePosition(b.date, { asOf: currentDate }).cycleStart)).size,
    blokken: metFase.length,
  };
}

// ── Wat betekent dat voor één dag? ──────────────────────────────
//
// Dit is de vraag zoals zij hem stelde: hoe loop ik záterdag. Dus niet
// een tabel maar een oordeel over die ene dag, met de onzekerheid eraan
// vast en met wat het voor haar hartslag betekent.
export function faseOpDag({ datum, currentDate = todayLocal(), workouts = null,
  venster = 150, gemHr = null } = {}) {
  const pos = cyclePosition(datum, { asOf: currentDate });
  if (!pos.known || pos.phase === PHASE.UNKNOWN) {
    return { known: false, dag: pos.day ?? null, why: pos.note };
  }
  const eco = faseEconomie({ currentDate, workouts, venster });
  if (!eco.known) return { known: false, dag: pos.day, fase: pos.phase, why: eco.why };

  const deze = eco.fasen.find(f => f.fase === pos.phase) || null;

  // Hoeveel slagen scheelt dat op racetempo? Dat is de vertaling die zij
  // kan gebruiken; een percentage op een verhouding is dat niet.
  const slagen = (deze && deze.genoeg && gemHr && deze.merkbaar)
    ? Math.round(gemHr * (deze.versusBeste / 100)) : null;

  // De volgende fase, en wanneer die begint. Zij vroeg of ze het treft,
  // en dat antwoord hangt niet aan waar ze zit maar aan wat erna komt.
  const lengte = pos.length || null;
  const dagenTotLaatluteaal = (lengte && pos.day <= lengte - 5)
    ? (lengte - 4) - pos.day : null;

  return {
    known: true,
    dag: pos.day,
    fase: pos.phase,
    zekerheid: pos.certainty,
    lengte,
    cycli: eco.cycli,
    blokkenInFase: deze?.blokken ?? 0,
    dagenGemeten: deze?.dagen ?? [],
    versusBeste: deze?.versusBeste ?? null,
    merkbaar: !!deze?.merkbaar,
    referentie: eco.referentie,
    referentieSessies: eco.referentieSessies,
    sessiesInFase: deze?.sessies ?? 0,
    genoeg: !!deze?.genoeg,
    slagen,
    dagenTotLaatluteaal,
    fasen: eco.fasen,
    // ── Het oordeel in woorden ────────────────────────────────
    //
    // Hier hoort de onzekerheid in te zitten en niet eronder. Bij haar
    // heeft maar één fase genoeg losse sessies om iets over te zeggen;
    // de rest staat op één of twee. Een percentage zonder dat erbij is
    // een getal dat zelfverzekerder klinkt dan het is.
    oordeel: oordeelOverFase({ deze, referentie: eco.referentie,
      referentieSessies: eco.referentieSessies, dag: pos.day, slagen,
      dagenTotLaatluteaal }),
  };
}

// Nederlandse komma. Stond er als 4.9%, wat in een Nederlandse zin als
// een afkapping leest in plaats van als een decimaal.
const pct = n => `${String(Math.abs(n)).replace('.', ',')}%`;

function oordeelOverFase({ deze, referentie, referentieSessies, dag, slagen,
  dagenTotLaatluteaal }) {
  if (!deze) {
    return `Cyclusdag ${dag}. Je hebt in deze fase nog geen blok van vijf minuten `
      + 'of langer gelopen, dus er valt niets over te zeggen.';
  }
  const basis = `Cyclusdag ${dag}, ${deze.fase}. `;
  const meting = `Gemeten op ${deze.sessies} `
    + `${deze.sessies === 1 ? 'sessie' : 'sessies'} in deze fase, tegen `
    + `${referentieSessies} in je ${referentie}e fase.`;

  if (!deze.genoeg) {
    const richting = deze.versusBeste > 0 ? 'duurder' : 'goedkoper';
    return basis
      + `Op die paar sessies ligt deze fase ${pct(deze.versusBeste)} ${richting} `
      + `dan je ${referentie}e fase, maar dat verschil is kleiner dan wat `
      + `${deze.sessies} ${deze.sessies === 1 ? 'sessie kan' : 'sessies kunnen'} `
      + 'aantonen. '
      + `Reken er dus niet op, in geen van beide richtingen. ${meting}`
      + (dagenTotLaatluteaal != null && dagenTotLaatluteaal <= 5
        ? ` Wat wél vaststaat is de kalender: over ${dagenTotLaatluteaal} `
          + `dag${dagenTotLaatluteaal === 1 ? '' : 'en'} begint je laatluteale fase, `
          + 'en dat is bij jou je duurste.'
        : '');
  }
  if (!deze.merkbaar) {
    return basis + `Dit kost je niets ten opzichte van je ${referentie}e fase. ${meting}`;
  }
  const richting = deze.versusBeste > 0 ? 'duurder' : 'goedkoper';
  return basis + `Deze fase is bij jou ${pct(deze.versusBeste)} ${richting} `
    + `dan je ${referentie}e fase`
    + (slagen ? `, ongeveer ${Math.abs(slagen)} slagen op racetempo` : '')
    + `. ${meting}`;
}
