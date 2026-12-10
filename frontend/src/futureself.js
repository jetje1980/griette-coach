// ── Future Self: één toekomstbeeld per dag ──────────────────────
//
// WAT ZIJ VROEG (addendum V4, VERLANGEN)
//
// "Een grote, fotografische motivatiekaart op Vandaag. Gebruik mijn eigen
// finishfoto's, doelbeelden en persoonlijke foto's. Combineer deze met één
// concreet toekomstperspectief en een korte, datagedragen coachboodschap."
// En: "Laat de coach iedere dag maximaal één relevant toekomstperspectief
// kiezen." En: "Gebruik nooit schuldgevoel als motivatiemechanisme."
//
// ─────────────────────────────────────────────────────────────────
// DE DRIE REGELS DIE DIT BESTAND BINDEN
//
// 1 · ÉÉN PER DAG, EN DEZELFDE DE HELE DAG
//     Een kaart die bij elke keer openen iets anders zegt, is geen
//     perspectief maar ruis. De keuze hangt daarom aan de datum, niet aan
//     het moment van kijken.
//
// 2 · GEEN KANDIDAAT ZONDER BEWIJS
//     Elk perspectief heeft een veld `bewijs`: het getal of de datum
//     waarop het rust. Is dat er niet, dan valt de kandidaat af. Zo kan
//     deze kaart geen vooruitgang verzinnen — ook niet per ongeluk, ook
//     niet op een dag waarop er toevallig weinig anders te zeggen is.
//     Dat is de harde vertaling van "verzin geen vooruitgang".
//
// 3 · GEEN TEKORT, GEEN BELOFTE
//     Niet "je hebt nog 7,6 kg te gaan" en niet "in november loop je 2:20".
//     Wel: wat er is, en wat eraan komt. Zij heeft letterlijk gevraagd om
//     het eerste niet, en een gegarandeerde prognose is in haar geval ook
//     nog eens onwaar — haar hartslagrespons is in iets meer dan een jaar
//     aantoonbaar verschoven zonder dat iemand dat zag aankomen.
// ─────────────────────────────────────────────────────────────────

import { todayLocal, daysBetween } from './datetime';
import { streefbeeld } from './streefbeeld';
import { maandBeeld, coachRegel } from './mijlpalen';
import { ritme } from './ritme';
import { planVoortgang, planOp } from './science2move';

// Binnen hoeveel dagen een race of mijlpaal álles overstemt. Drie weken:
// dichtbij genoeg dat het de dag kleurt, ver genoeg dat het niet de hele
// voorbereiding opslokt.
export const NABIJ_DAGEN = 21;

export const SOORT = {
  RACE: 'race',
  MIJLPAAL: 'mijlpaal',
  LICHAAM: 'lichaam',
  HARDLOPEN: 'hardlopen',
  ZELFZORG: 'zelfzorg',
  RITME: 'ritme',
  PLAN: 'plan',
};

// ── Welk beeld hoort bij welk perspectief ───────────────────────
//
// Niet elk beeld past bij elk verhaal. Een finishfoto onder een regel over
// slaap is decoratie; een finishfoto onder een regel over de race is het
// punt. Dit is de voorkeursvolgorde per soort; het scherm pakt de eerste
// die bestaat en valt anders terug op wat er wél is.
export const BEELDVOORKEUR = {
  [SOORT.RACE]: ['doelfoto', 'nieuwste', 'koelkast'],
  [SOORT.MIJLPAAL]: ['koelkast', 'doelfoto', 'nieuwste'],
  [SOORT.LICHAAM]: ['nieuwste', 'doelfoto', 'koelkast'],
  [SOORT.HARDLOPEN]: ['doelfoto', 'nieuwste', 'koelkast'],
  [SOORT.ZELFZORG]: ['koelkast', 'nieuwste', 'doelfoto'],
  [SOORT.RITME]: ['nieuwste', 'koelkast', 'doelfoto'],
  [SOORT.PLAN]: ['doelfoto', 'koelkast', 'nieuwste'],
};

function dagGetal(datum) {
  // Een stabiel getal per dag. Geen willekeur: dezelfde dag geeft altijd
  // dezelfde keuze, ook na een herstart of op een ander toestel.
  let h = 0;
  for (const ch of String(datum)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

function dagenWoord(n) {
  if (n === 0) return 'vandaag';
  if (n === 1) return 'morgen';
  if (n < 14) return `over ${n} dagen`;
  const w = Math.round(n / 7);
  if (w < 9) return `over ${w} weken`;
  const m = Math.round(n / 30.44);
  return `over ${m} maanden`;
}

// ── De kandidaten ───────────────────────────────────────────────
//
// Elke kandidaat is {id, soort, boven, kop, regel, bewijs}.
//
//   boven   het onderwerp, klein en in kapitalen boven de kop — zoals zij
//           het liet zien: "BERENLOOP 2027" boven "Sterk over de finish."
//   kop     het toekomstbeeld zelf, één korte zin
//   regel   de datagedragen zin eronder
//   bewijs  waar die zin op rust
//
// Zonder bewijs geen kandidaat. En `kop` is nooit een belofte: "Sterk
// over de finish" mag, een eindtijd die een jaar vooruit wordt beloofd
// niet.
export function kandidaten({ currentDate = todayLocal(), logs = {},
  doel = null, races = null, mijlpalen = null } = {}) {
  const uit = [];
  const veilig = (fn, val = null) => { try { return fn(); } catch { return val; } };

  // 1 · De eerstvolgende race.
  // streefbeeld() geeft {regels, doelfoto, kop}; de regels zijn wat we
  // hier nodig hebben, op id.
  const beeld = veilig(() => streefbeeld({ currentDate, logs, doel, races }), null);
  const lijnen = Object.fromEntries((beeld?.regels || []).map(r => [r.id, r]));
  const alleRaces = veilig(() => (races || []), []) || [];
  const race = alleRaces
    .filter(r => r && r.enabled !== false && r.date && r.date >= currentDate)
    .sort((a, b) => a.date.localeCompare(b.date))[0] || null;
  if (race?.date && race?.name) {
    const dagen = daysBetween(currentDate, race.date);
    uit.push({
      id: `race:${race.id || race.name}`,
      soort: SOORT.RACE,
      boven: race.name,
      kop: 'Sterk over de finish.',
      regel: [race.distanceKm ? `${race.distanceKm} km` : null,
        dagenWoord(dagen)].filter(Boolean).join(' · '),
      bewijs: `race op ${race.date}`,
      dagen,
    });
  }

  // 2 · De eerstvolgende mijlpaal uit haar eigen Trello.
  const maand = veilig(() => maandBeeld({ currentDate, store: mijlpalen }), null);
  const volgende = maand?.volgende || null;
  if (volgende?.titel && volgende?.datum) {
    const dagen = Number.isFinite(volgende.dagen)
      ? volgende.dagen : daysBetween(currentDate, volgende.datum);
    uit.push({
      id: `mijlpaal:${volgende.datum}:${volgende.titel}`,
      soort: SOORT.MIJLPAAL,
      boven: volgende.titel,
      kop: dagenWoord(dagen) === 'vandaag' ? 'Vandaag is het zover.'
        : `Het komt ${dagenWoord(dagen)}.`,
      regel: veilig(() => coachRegel(volgende), null)
        || 'Dit staat in je eigen jaar, niet in dat van de app.',
      bewijs: `Trello, ${volgende.datum}`,
      dagen,
    });
  }

  // 3 · Het lichaam. Alleen als er een gemeten "nu" is — anders zou dit
  //     een wens zijn die zich voordoet als een vooruitzicht.
  const gewicht = lijnen.gewicht;
  if (gewicht?.nu && gewicht?.doel) {
    uit.push({
      id: 'lichaam:gewicht',
      soort: SOORT.LICHAAM,
      boven: 'Rank en slank',
      kop: `Jij op ${gewicht.doel}.`,
      // Bewust het getal van nu en het getal van straks naast elkaar,
      // zonder het verschil als tekort te benoemen.
      regel: `Nu ${gewicht.nu}. Dat getal beweegt mee met wat je elke dag doet.`,
      bewijs: `zevendaags gemiddelde ${gewicht.nu}`,
    });
  }
  const figuur = lijnen.figuur;
  if (figuur?.nu && !/—/.test(figuur.nu)) {
    uit.push({
      id: 'lichaam:figuur',
      soort: SOORT.LICHAAM,
      boven: 'Sterker worden',
      kop: 'Slank én sterk, niet alleen kleiner.',
      regel: `Je maten nu: ${figuur.nu}. Blijven die staan, dan is het gelukt.`,
      bewijs: figuur.nu,
    });
  }

  // 4 · Hardlopen, met het doeltempo uit de doelrace.
  const hard = lijnen.hardlopen;
  if (hard?.doel && hard?.nu) {
    uit.push({
      id: 'hardlopen:tempo',
      soort: SOORT.HARDLOPEN,
      boven: 'Jouw tempo',
      kop: `Jij op ${hard.doel}.`,
      regel: `Je loopt nu ${hard.nu}.`,
      bewijs: hard.nu,
    });
  }

  // 6 · Het ritme, als eerste berekend omdat de zelfzorgregel erop leunt.
  const r = veilig(() => ritme({ currentDate, logs }), null);

  // 5 · Zelfzorg. Alleen als er iets gemeten is.
  //
  //     Zonder deze voorwaarde kwam deze kandidaat óók op bij een lege
  //     app, met de tekst "0 dagen op rij. Eén meting vandaag en hij
  //     staat." Dat is een motivatiekaart die zichzelf vult op een dag
  //     dat er niets is — precies wat regel 2 hierboven verbiedt. De
  //     test ving dit; ik niet.
  const zorg = lijnen.zelfzorg;
  if (zorg?.nu && r && r.groeneDagen > 0) {
    uit.push({
      id: 'zelfzorg',
      soort: SOORT.ZELFZORG,
      boven: 'Zelfzorg',
      kop: zorg.doel ? `${zorg.doel}.` : 'Elke dag iets voor jezelf.',
      regel: `${zorg.nu}.${zorg.onderweg ? ` ${zorg.onderweg}` : ''}`,
      bewijs: zorg.nu,
    });
  }

  // Het ritme zelf. Cumulatief, nooit een gebroken reeks — zij heeft daar
  // expliciet om gevraagd, en de 75-dagenteller liet zien waarom: een
  // zichtbaar tekort haalde de uitvoering omlaag in plaats van omhoog.
  // Let op: niet reeks() uit groenedag.js. Dat is de húidige reeks en die
  // kán breken; hier telt alleen wat ooit gebeurd is.
  if (r && r.groeneDagen > 0) {
    uit.push({
      id: 'ritme',
      soort: SOORT.RITME,
      boven: 'Jouw ritme',
      kop: `${r.groeneDagen} dagen waarop je iets voor jezelf deed.`,
      regel: 'Dat getal gaat nooit terug naar nul.',
      bewijs: `${r.groeneDagen} dagen geteld`,
    });
  }

  // 7 · Het plan van Science2Move.
  const v = veilig(() => planVoortgang({ currentDate }), null);
  const vandaagPlan = veilig(() => planOp(currentDate), null);
  if (v?.known && v.loopdagen > 0 && v.loopdagenGehad > 0) {
    uit.push({
      id: 'plan',
      soort: SOORT.PLAN,
      boven: 'Science2Move',
      kop: vandaagPlan?.titel ? `${vandaagPlan.titel}.` : 'Je schema loopt.',
      regel: `${v.loopdagenGehad} van ${v.loopdagen} looptrainingen staan achter je.`,
      bewijs: `${v.loopdagenGehad}/${v.loopdagen}`,
    });
  }

  return uit.filter(k => k.bewijs);
}

// ── De keuze van vandaag ────────────────────────────────────────
//
// Een race of mijlpaal binnen drie weken wint: dan is dát het beeld dat
// de dag kleurt, en niet een roulerende gedachte over je dijomtrek. Verder
// rouleert hij, stabiel per dag.
export function futureSelf({ currentDate = todayLocal(), logs = {},
  doel = null, races = null, mijlpalen = null } = {}) {
  const lijst = kandidaten({ currentDate, logs, doel, races, mijlpalen });
  if (!lijst.length) {
    return { gekozen: null, aantal: 0, reden: 'geen-bewijs',
      beeldvoorkeur: ['doelfoto', 'nieuwste', 'koelkast'] };
  }

  const nabij = lijst
    .filter(k => (k.soort === SOORT.RACE || k.soort === SOORT.MIJLPAAL)
      && Number.isFinite(k.dagen) && k.dagen <= NABIJ_DAGEN)
    .sort((a, b) => a.dagen - b.dagen)[0];

  const gekozen = nabij || lijst[dagGetal(currentDate) % lijst.length];
  return {
    gekozen,
    aantal: lijst.length,
    reden: nabij ? 'nabij' : 'rouleert',
    beeldvoorkeur: BEELDVOORKEUR[gekozen.soort]
      || ['doelfoto', 'nieuwste', 'koelkast'],
  };
}
