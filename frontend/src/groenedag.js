// ── De groene dag ───────────────────────────────────────────────
//
// Het enige mechanisme dat zij aantoonbaar volhoudt. Kijk naar wat er in
// haar data overleeft en wat niet:
//
//   dagboek invullen   147 dagen      8 minuten circuit   31%
//   wegen               94 keer       krachttraining      16 keer
//   rusthartslag       100 keer       hardlopen           1,9 van 4
//   Netflix op de kamer altijd        eiwit bijhouden     gestopt
//
// Alles wat niets kost houdt ze vol. Alles wat activatie vraagt valt weg
// — of het nu acht minuten of veertig duurt. Dat is geen discipline-
// verschil maar hetzelfde brein dat op het ene ontwerp aanslaat en op
// het andere niet.
//
// Daarom deze regel, en hij is de hele reden dat dit bestand bestaat:
//
//   ─────────────────────────────────────────────────────────────
//   EEN GROENE DAG MOET HAALBAAR ZIJN OP JE SLECHTSTE DAG.
//   ─────────────────────────────────────────────────────────────
//
// Een groene dag die een looptraining vraagt breekt ze in week één, en
// dan is de reeks dood. Een groene dag die "ik heb mezelf gemeten" is,
// haalt ze ook met migraine. Het dagsignaal is de bódem, niet het doel.
// Het doel staat ernaast en mág gemist worden.
//
// En twee vrije missers per maand, automatisch verrekend. Wat een reeks
// doodt is zelden de gemiste dag zelf maar het idee dat hij gebroken is
// — en zij heeft chronisch schuldgevoel en verzandt daarin. Coulance in
// het ontwerp doet wat wilskracht hier niet kan.

import { todayLocal, addDays } from './datetime';

// Twee vrije missers per kalendermaand. Niet per reeks: dan moet je
// onthouden wanneer de reeks begon, en dat is precies het soort
// boekhouding dat ze niet gaat bijhouden.
export const VRIJE_MISSERS = 2;

// De bodem. Drie manieren om hem te halen, en elke manier kan op een
// dag dat je nauwelijks uit bed komt.
export const BODEM = [
  { id: 'gewogen', label: 'gewogen', veld: 'weight' },
  { id: 'rusthartslag', label: 'rusthartslag', veld: 'hr_rest' },
  { id: 'batterij', label: 'batterij ingevuld', veld: 'battery_end' },
];

export function bodemGehaald(log = {}) {
  const gedaan = BODEM.filter(b => {
    const v = log?.[b.veld];
    return v != null && v !== '' && !(typeof v === 'number' && Number.isNaN(v));
  });
  return { groen: gedaan.length > 0, via: gedaan.map(b => b.label) };
}

// Het extraatje: je hebt óók gedaan wat er voorgesteld werd. Nooit een
// voorwaarde — een plus die je mist is geen gemis.
export function plusGehaald(log = {}) {
  return log?.voorstel_gedaan === true;
}

function maandVan(datum) { return datum.slice(0, 7); }

// ── De reeks ────────────────────────────────────────────────────
//
// Telt terug vanaf vandaag. Een dag zonder bodem breekt de reeks niet
// zolang er in die maand nog vrije missers over zijn.
export function reeks({ currentDate = todayLocal(), logs = {}, vanaf = null } = {}) {
  let d = currentDate;
  let lengte = 0;
  let groen = 0;
  const gebruikt = {};   // per maand
  const dagen = [];

  // Vandaag telt alleen mee als hij groen is; een dag die nog bezig is
  // mag de reeks niet breken. Dat is geen boekhoudtruc: om negen uur
  // 's ochtends heb je nog niets gemist.
  const vandaagGroen = bodemGehaald(logs?.[currentDate] || {}).groen;
  if (!vandaagGroen) d = addDays(currentDate, -1);

  for (let i = 0; i < 400; i++) {
    if (vanaf && d < vanaf) break;
    const log = logs?.[d];
    const b = bodemGehaald(log || {});
    if (b.groen) {
      dagen.push({ datum: d, groen: true, plus: plusGehaald(log) });
    } else {
      // Eerst toetsen, dan pas tellen. Andersom telde de dag waarop de
      // reeks afbreekt nog mee als gebruikte vrije dag, en dan stond er
      // bij een vlekkeloze reeks dat er al een vrije dag op was.
      const maand = maandVan(d);
      if ((gebruikt[maand] || 0) >= VRIJE_MISSERS) break;
      gebruikt[maand] = (gebruikt[maand] || 0) + 1;
      dagen.push({ datum: d, groen: false, coulance: true });
    }
    d = addDays(d, -1);
  }

  // ── Niet-gelogde dagen van vóór je geschiedenis zijn geen missers ──
  //
  // Hierboven liep de teller gewoon door in het verleden, en elke dag
  // zonder log telde als gemiste dag. Bij vijf groene dagen stond er
  // daarna "0 vrije dagen over deze maand" — terwijl ze niets gemist
  // had. Een vangnet dat je opeet voordat je het nodig hebt, is erger
  // dan geen vangnet: het is een aftelklok.
  //
  // Dus: knip aan de oude kant alles weg tot de eerste groene dag. Een
  // reeks begint bij een groene dag, niet bij een gat.
  while (dagen.length && !dagen[dagen.length - 1].groen) {
    const weg = dagen.pop();
    const maand = maandVan(weg.datum);
    gebruikt[maand] = Math.max(0, (gebruikt[maand] || 1) - 1);
  }
  lengte = dagen.length;
  groen = dagen.filter(x => x.groen).length;

  const maandNu = maandVan(currentDate);
  return {
    lengte,
    groen,
    dagen: dagen.reverse(),
    vandaagGroen,
    missersDezeMaand: gebruikt[maandNu] || 0,
    missersOver: Math.max(0, VRIJE_MISSERS - (gebruikt[maandNu] || 0)),
  };
}

// ── Wat er op het scherm staat ──────────────────────────────────
//
// Nooit een tekort. Geen "x van de y", geen percentage, geen rood vakje
// voor een dag die niet lukte. De teller loopt op; wat er staat, staat
// er.
export function groeneDag({ currentDate = todayLocal(), logs = {} } = {}) {
  const log = logs?.[currentDate] || {};
  const b = bodemGehaald(log);
  const r = reeks({ currentDate, logs });
  const plus = plusGehaald(log);

  return {
    groen: b.groen,
    via: b.via,
    plus,
    reeks: r.lengte,
    missersOver: r.missersOver,
    dagen: r.dagen.slice(-14),
    kop: b.groen
      ? (r.lengte > 1
        ? `Groene dag. ${r.lengte} op rij.`
        : 'Groene dag.')
      : 'Nog even: één meting maakt vandaag groen.',
    // Wat er nog voor nodig is, als hij nog niet groen is. Eén van de
    // drie is genoeg, en dat hoort er expliciet bij te staan — anders
    // leest het als drie taken.
    hoe: b.groen ? null
      : `Wegen, je rusthartslag of je batterij — één is genoeg.`,
    // De coulance wordt alleen genoemd als hij relevant is. Hem altijd
    // tonen maakt van een vangnet een aftelklok.
    // Alleen noemen als er nog iets over is. "0 vrije dagen over deze
    // maand" stond op een groene dag met een reeks van zes, en dat leest
    // als een waarschuwing — precies de aftelklok die dit vangnet moest
    // voorkomen. Een vangnet dat op is, hoef je niet aan te kondigen:
    // de reeks begint dan gewoon opnieuw, en dat is geen straf.
    coulance: r.missersDezeMaand > 0 && r.missersOver > 0
      ? `${r.missersOver} vrije ${r.missersOver === 1 ? 'dag' : 'dagen'} over deze maand.`
      : null,
  };
}
