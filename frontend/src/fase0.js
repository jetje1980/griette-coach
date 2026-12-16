// ── Fase 0: waar gaat de energie heen ───────────────────────────
//
// Vier weken meten, geen plan. De vraag die hieronder ligt is de enige
// die er nu toe doet, en hij is nog niet beantwoord: alle planning die
// we bedachten gaat ervan uit dat er capaciteit is die verkeerd verdeeld
// wordt. Dat is een aanname.
//
// Waarom precies deze drie velden en niet vijftien:
//
//   Haar dagboek heeft 115 verschillende velden. Breed maar dun: energie
//   staat op 76 van de 147 dagen, eiwit stopt in september, batterij
//   stopt op 7 oktober. En het beslissende probleem is dat bijna niets
//   gekóppeld is — om "als X dan Y" te kunnen zeggen heb je X en Y nodig
//   op verbonden dagen, vaak genoeg herhaald.
//
//   Drie velden elke dag zijn meer waard dan vijftien velden af en toe.
//   Dat is geen vereenvoudiging om het simpel te houden; het is de
//   voorwaarde om ooit iets te kunnen voorspellen.
//
// De velden leven in haar bestaande dagboek (gc_log_<datum>) en niet in
// een eigen store. Dat is met opzet: dat dagboek synct al, haar 42
// bestaande batterijmetingen staan er al in, en een tweede plek voor
// dagelijkse metingen is precies de fout die deze app al tien keer
// gemaakt heeft.

import { todayLocal, addDays } from './datetime';

export const VELDEN = {
  // Bestond al. 42 metingen tussen 15 juni en 7 oktober; daarna niets.
  BATTERIJ: 'battery_end',
  // Nieuw. De sterkste kandidaat-voorspeller die we hebben: zaterdag en
  // zondag starten met dezelfde batterij (68 en 69) en verschillen vier
  // keer in activiteit (15% tegen 62%).
  ALLEEN: 'alleen_vandaag',
  // Nieuw. Haar eigen hypothese: onderbroken dagen trekken leeg.
  AFSPRAKEN: 'afspraken_met_mensen',
};

export const ALLEEN_OPTIES = [
  { waarde: 'ja', label: 'Alleen', hint: 'Niemand thuis, geen afspraken met mensen' },
  { waarde: 'deels', label: 'Deels', hint: 'Een deel van de dag alleen' },
  { waarde: 'nee', label: 'Met mensen', hint: 'Vrijwel de hele dag mensen om me heen' },
];

export const AFSPRAAK_OPTIES = [
  { waarde: 0, label: 'geen' },
  { waarde: 1, label: '1–2' },
  { waarde: 3, label: '3 of meer' },
];

// Vanaf hier telt fase 0. Zij wilde vandaag beginnen in plaats van op
// 14 december, omdat ze deze week rust heeft.
export const FASE0_START = '2026-12-09';
export const FASE0_WEKEN = 4;

// ── Wanneer vraag je wat ─────────────────────────────────────────
//
// Zij koos gesplitst: 's ochtends de twee dingen die ze dan al weet, 's
// avonds alleen het getal. En die avondtik moet heel klein zijn.
//
// Dat is geen cosmetiek. Haar batterij eindigt in de buurt van tien van
// de honderd; op dat punt is elke extra handeling er één te veel, en
// haar eigen patroon is dat tweede momenten sneuvelen. Dus verandert de
// kaart van vorm met het uur: overdag staan er twee vragen en geen
// invoerveld, 's avonds staat er één getal en verder niets.
export const AVOND_VANAF = 18;

export function isAvond(nu = new Date()) {
  return nu.getHours() >= AVOND_VANAF;
}

// Wat er nú gevraagd moet worden. Een dag uit het verleden toont alles,
// want dan is er geen moment meer om te splitsen.
export function watVragen({ dag, nu = new Date(), isVandaag = true }) {
  if (!isVandaag) return { ochtend: true, avond: true, vorm: 'alles' };
  const avond = isAvond(nu);
  const ochtendKlaar = dag.alleen != null && dag.afspraken != null;
  // 's Avonds alleen het getal — tenzij de ochtendvragen nog openstaan,
  // want die kwijtraken is erger dan één scherm extra.
  if (avond && ochtendKlaar) return { ochtend: false, avond: true, vorm: 'alleen-avond' };
  if (avond) return { ochtend: true, avond: true, vorm: 'alles' };
  // Overdag geen batterijveld: dat getal bestaat nog niet.
  return { ochtend: true, avond: false, vorm: 'alleen-ochtend' };
}

export function fase0Dag(datum, logs = {}) {
  const log = logs?.[datum] || {};
  return {
    datum,
    batterij: Number.isFinite(Number(log[VELDEN.BATTERIJ]))
      ? Number(log[VELDEN.BATTERIJ]) : null,
    alleen: log[VELDEN.ALLEEN] ?? null,
    afspraken: Number.isFinite(Number(log[VELDEN.AFSPRAKEN]))
      ? Number(log[VELDEN.AFSPRAKEN]) : null,
  };
}

export function compleet(dag) {
  return dag.batterij != null && dag.alleen != null && dag.afspraken != null;
}

// ── Hoe ver zijn we ─────────────────────────────────────────────
//
// Niet als percentage van een doel dat gehaald moet worden — dat zou een
// achterstand zijn, en een achterstand is precies wat deze app nooit mag
// tonen. Dit is een teller die oploopt: hoeveel weten we al.
export function voortgang({ currentDate = todayLocal(), logs = {},
  start = FASE0_START } = {}) {
  const dagen = [];
  let d = start;
  while (d <= currentDate) { dagen.push(fase0Dag(d, logs)); d = addDays(d, 1); }
  const vol = dagen.filter(compleet);
  return {
    verstreken: dagen.length,
    gemeten: vol.length,
    dagen: vol,
    // Onder dit aantal zeg ik niets over verbanden. Met minder dan tien
    // gekoppelde dagen is elk verschil ruis, en een coach die dat toch
    // uitspreekt verliest zijn geloofwaardigheid bij de eerste keer dat
    // het niet uitkomt.
    genoeg: vol.length >= 10,
    kop: vol.length >= 10
      ? `${vol.length} dagen gemeten — genoeg om iets te zien.`
      : `${vol.length} ${vol.length === 1 ? 'dag' : 'dagen'} gemeten. `
        + `Vanaf tien kan ik er iets over zeggen.`,
  };
}

function gem(xs) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

// ── Wat zeggen de metingen ──────────────────────────────────────
//
// Bewust grof: gemiddelden per groep, geen regressie. Een regressie op
// twintig dagen suggereert een nauwkeurigheid die er niet is — dat ging
// eerder deze week al mis met een lijn door haar hartslagblokken die vijf
// slagen verschil voorspelde over een bereik van vijfenzeventig seconden
// per kilometer.
export function energieBeeld({ currentDate = todayLocal(), logs = {},
  start = FASE0_START } = {}) {
  const v = voortgang({ currentDate, logs, start });
  if (!v.genoeg) return { known: false, ...v };

  const groepen = ALLEEN_OPTIES.map(o => {
    const dagen = v.dagen.filter(d => d.alleen === o.waarde);
    return {
      ...o,
      n: dagen.length,
      batterij: dagen.length ? Math.round(gem(dagen.map(d => d.batterij))) : null,
      afspraken: dagen.length ? +gem(dagen.map(d => d.afspraken)).toFixed(1) : null,
    };
  }).filter(g => g.n > 0);

  const metDagen = groepen.filter(g => g.n >= 3);
  const hoog = metDagen.length
    ? metDagen.reduce((a, b) => (b.batterij > a.batterij ? b : a)) : null;
  const laag = metDagen.length
    ? metDagen.reduce((a, b) => (b.batterij < a.batterij ? b : a)) : null;
  const verschil = (hoog && laag && hoog !== laag) ? hoog.batterij - laag.batterij : null;

  // Hetzelfde langs de andere as: afspraken.
  const perAfspraak = AFSPRAAK_OPTIES.map(o => {
    const dagen = v.dagen.filter(d => d.afspraken === o.waarde);
    return { ...o, n: dagen.length,
      batterij: dagen.length ? Math.round(gem(dagen.map(d => d.batterij))) : null };
  }).filter(g => g.n >= 3);

  return {
    known: true,
    ...v,
    groepen,
    perAfspraak,
    verschil,
    kop: verschil != null && Math.abs(verschil) >= 10
      ? `Op een dag ${laag.label.toLowerCase()} eindig je ${Math.abs(verschil)} `
        + `punten lager dan op een dag ${hoog.label.toLowerCase()}.`
      : verschil != null
        ? 'Tot nu toe scheelt het weinig tussen dagen alleen en dagen met mensen.'
        : 'Nog te weinig dagen per soort om ze te vergelijken.',
  };
}
