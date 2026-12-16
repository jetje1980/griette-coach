// ── Toen & Nu: vooruitgang die je kunt nakijken ─────────────────
//
// WAT ZIJ VROEG
//
// Eerst (na de analyse van haar rusthartslag): "bouw dan die monitoring
// over langere periode" — het patroon dat destijds niemand zag:
// hetzelfde tempo, een stijgende hartslag, over maanden.
//
// En daarna, in addendum V4: "Maak vooruitgang zichtbaar met persoonlijke
// vergelijkingen over langere perioden: hartslag bij vergelijkbaar tempo,
// duurvermogen, kracht, rusthartslag, herstel en lichaamscompositie.
// Vergelijk alleen voldoende vergelijkbare metingen. Houd rekening met
// cyclus, medicatie, meetkwaliteit en omstandigheden. Verzin geen
// vooruitgang en geef geen gegarandeerde prognoses."
//
// Dat is één module, niet twee.
//
// ─────────────────────────────────────────────────────────────────
// HET GEVAL WAAR DIT VOOR GEBOUWD IS
//
// In de geschiedenis van deze gebruiker zit een periode waarin het tempo
// gelijk bleef terwijl de hartslag bij dat tempo maand na maand opliep,
// en waarin de rusthartslag in iets meer dan een jaar flink steeg. Dat is
// pas achteraf opgemerkt.
//
// Dat is geen detail dat je mist omdat je niet oplet. Het is onzichtbaar
// in elke losse training: één verhoogde meting is een normale dag. Het is
// alleen zichtbaar als je de mediaan van een maand naast die van de maand
// ervoor legt, bij hetzelfde tempo. Precies dat doet dit bestand.
//
// (De meetwaarden zelf staan bewust niet in dit bestand. Ze horen bij de
// persoonsgegevens en niet in de broncode; zie de analyse in het
// privé-archief.)
//
// ─────────────────────────────────────────────────────────────────
// VIER REGELS DIE DIT EERLIJK HOUDEN
//
// 1 · ALLEEN VERGELIJKBARE METINGEN
//     Een hoge hartslag bij een snelle interval zegt niets over een
//     lagere hartslag bij een rustige duurloop. Daarom worden alleen
//     trainingen binnen dezelfde tempoband vergeleken, en die band komt
//     uit haar eigen mediaan.
//
// 2 · GEEN OORDEEL ONDER DE RUIS
//     De drempel is niet een rond getal dat ik mooi vind, maar de
//     spreiding van haar eigen metingen in het referentievenster. Een
//     verschil kleiner dan de ruis is geen verschil.
//
// 3 · GEEN OORZAAK
//     Deze module stelt vast dát er iets verschuift, nooit waardoor. Niet
//     long covid, niet de cyclus, niet medicatie. Omstandigheden worden
//     wél vermeld — als context om naar te kijken, niet als verklaring.
//     Zij heeft daar expliciet om gevraagd, en het is ook gewoon waar:
//     met deze gegevens is causaliteit niet vast te stellen.
//
// 4 · GEEN PROGNOSE
//     Geen eindtijd die een jaar vooruit wordt beloofd. Haar
//     hartslagrespons is in iets meer dan een jaar aantoonbaar
//     verschoven; elke voorspelling van vóór die verschuiving was fout.
//     Wat er is, en wat er verandert. Meer niet.
// ─────────────────────────────────────────────────────────────────

import { todayLocal, addDays, daysBetween } from './datetime';
import { series } from './timeline';

export const STAAT = {
  PROGRESSIE: 'progressie',
  STABIEL: 'stabiel',
  MOGELIJK_VERMOEID: 'mogelijk vermoeid',
  VERSLECHTEREND: 'verslechterende trend',
  ONVOLDOENDE: 'onvoldoende gegevens',
};

// De vensters uit de coachopdracht. 7 dagen is bijna altijd te kort voor
// een oordeel en staat er vooral om te laten zien dát het te kort is.
export const VENSTERS = [7, 28, 90];

// Hoeveel metingen een venster minstens moet hebben. Onder de vier is de
// mediaan een toevalstreffer.
export const MIN_METINGEN = 4;

// De breedte van de tempoband, in minuten per kilometer, rond haar eigen
// mediaan. Dezelfde 0,75 als in trendalarm.js: binnen drie kwartier per
// kilometer is een loopje vergelijkbaar, daarbuiten is het een ander soort
// training.
export const BAND_BREEDTE = 0.75;

// Het kleinste verschil dat we überhaupt een verschil noemen, ook als de
// spreiding kleiner is. Drie slagen, gelijk aan de grens die haar coach
// in haar eigen regels aanhield.
export const MIN_VERSCHIL = { hr: 3, rusthr: 2, tempo: 0.15, gewicht: 0.8 };

// ── Rekenhulp ───────────────────────────────────────────────────

function mediaan(a) {
  if (!a?.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// Mediaan van de absolute afwijkingen. Robuuster dan een standaarddeviatie
// bij kleine reeksen met uitschieters, en dat is precies wat hier staat:
// twaalf trainingen waarvan er één op een hete dag viel.
function spreiding(a) {
  const m = mediaan(a);
  if (m == null) return null;
  return mediaan(a.map(x => Math.abs(x - m)));
}

// ── De metingen ─────────────────────────────────────────────────

// ── Waar de looptrainingen vandaan komen ────────────────────────
//
// Hier stond alleen de daglogboek-variant, en die vond nooit iets: van
// haar 1481 dagen bevatte er geen één een run_distance_km of
// run_hr_avg. Die velden worden nergens geschreven — wat Strava en
// TrainingPeaks binnenbrengen landt in gc_workouts. Gevolg: drie van de
// vijf signalen op dit scherm stonden permanent op "te weinig om te
// vergelijken", terwijl de metingen er gewoon waren. Dat is precies de
// fout die CLAUDE.md beschrijft: zelf in een la kijken in plaats van
// het aan de tijdlijn vragen.
//
// Nu komt het uit de tijdlijn, de enige projectie. Daardoor ziet dit
// scherm dezelfde trainingen als Plan en Lijn, en werkt een correctie of
// een nieuwe Strava-activiteit meteen door.
//
// De logboekvariant blijft staan als tweede bron: handmatig ingevoerde
// loopgegevens mogen niet stil verdwijnen. Per datum wint de tijdlijn,
// want daar staat de gemeten training.
function loopUitTijdlijn(asOf) {
  const perTraining = new Map();
  for (const metric of ['distance', 'duration', 'avg_hr']) {
    for (const o of series(metric, { asOf })) {
      if ((o.meta?.activityType || 'run') !== 'run') continue;
      if (typeof o.value !== 'number') continue;
      const id = o.meta?.workoutId || o.observedAt;
      const t = perTraining.get(id) || { datum: o.observedAt };
      t[metric] = o.value;
      perTraining.set(id, t);
    }
  }

  // Twee trainingen op één dag: de langste telt. Optellen zou een
  // ochtendrondje en een avondrondje tot één onmogelijk tempo smelten.
  const perDag = new Map();
  for (const t of perTraining.values()) {
    if (!(t.distance > 0) || !(t.duration > 0)) continue;
    const vorige = perDag.get(t.datum);
    if (vorige && vorige.min >= t.duration) continue;
    perDag.set(t.datum, {
      datum: t.datum, km: t.distance, min: t.duration,
      hr: t.avg_hr > 0 ? t.avg_hr : null,
      tempo: t.duration / t.distance,
    });
  }
  return [...perDag.values()];
}

function loopMetingen(logs, asOf = null) {
  const perDag = new Map();

  for (const [datum, l] of Object.entries(logs || {})) {
    const km = Number(l?.run_distance_km);
    const min = Number(l?.run_minutes);
    const hr = Number(l?.run_hr_avg);
    if (!(km > 0) || !(min > 0)) continue;
    perDag.set(datum, { datum, km, min, hr: hr > 0 ? hr : null, tempo: min / km });
  }

  for (const m of loopUitTijdlijn(asOf)) perDag.set(m.datum, m);

  return [...perDag.values()].sort((a, b) => a.datum.localeCompare(b.datum));
}

function veldMetingen(logs, veld) {
  return Object.entries(logs || {})
    .map(([datum, l]) => {
      const v = Number(l?.[veld]);
      return v > 0 ? { datum, waarde: v } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.datum.localeCompare(b.datum));
}

const inVenster = (datum, van, tot) => datum >= van && datum <= tot;

// ── Eén vergelijking ────────────────────────────────────────────
//
// Twee aansluitende vensters van gelijke lengte: "nu" eindigt vandaag,
// "toen" eindigt waar "nu" begint. Gelijke lengte is geen detail — een
// mediaan over negentig dagen naast een mediaan over zeven dagen
// vergelijkt vooral het aantal metingen.
function vergelijk({ nu, toen, minVerschil, omlaagIsBeter }) {
  if (nu.length < MIN_METINGEN || toen.length < MIN_METINGEN) {
    return { staat: STAAT.ONVOLDOENDE, nu: null, toen: null,
      nN: nu.length, toenN: toen.length, verschil: null, drempel: null };
  }
  const mNu = mediaan(nu);
  const mToen = mediaan(toen);
  const ruis = spreiding(toen) ?? 0;
  // De drempel is de grootste van: de ruis in het referentievenster, en
  // het kleinste verschil dat überhaupt telt. Zo kan een heel rustige
  // reeks niet elke kleine beweging tot trend bombarderen, en een heel
  // rommelige reeks niet elk signaal wegmiddelen.
  const drempel = Math.max(ruis, minVerschil);
  const verschil = mNu - mToen;

  let staat = STAAT.STABIEL;
  if (Math.abs(verschil) >= drempel) {
    const beter = omlaagIsBeter ? verschil < 0 : verschil > 0;
    staat = beter ? STAAT.PROGRESSIE : STAAT.MOGELIJK_VERMOEID;
  }
  return { staat, nu: mNu, toen: mToen, nN: nu.length, toenN: toen.length,
    verschil, drempel, spreidingToen: ruis, spreidingNu: spreiding(nu) };
}

// ── Hartslag bij vergelijkbaar tempo ────────────────────────────
//
// Het signaal dat haar hele verhaal draagt. De tempoband komt uit de
// mediaan van álle metingen in beide vensters samen: zou hij per venster
// worden bepaald, dan verschuift de band mee met de verandering en meet
// je niets.
export function hartslagBijTempo({ logs = {}, currentDate = todayLocal(),
  dagen = 28 } = {}) {
  const alle = loopMetingen(logs, currentDate);
  const nuVan = addDays(currentDate, -(dagen - 1));
  const toenVan = addDays(currentDate, -(2 * dagen - 1));
  const toenTot = addDays(nuVan, -1);

  const relevant = alle.filter(x => x.hr != null
    && inVenster(x.datum, toenVan, currentDate));
  if (relevant.length < 2 * MIN_METINGEN) {
    return { staat: STAAT.ONVOLDOENDE, band: null, nN: 0, toenN: 0,
      nu: null, toen: null, verschil: null };
  }

  const band = mediaan(relevant.map(x => x.tempo));
  const binnen = x => Math.abs(x.tempo - band) <= BAND_BREEDTE;

  const nu = relevant.filter(x => binnen(x) && inVenster(x.datum, nuVan, currentDate));
  const toen = relevant.filter(x => binnen(x) && inVenster(x.datum, toenVan, toenTot));

  const r = vergelijk({ nu: nu.map(x => x.hr), toen: toen.map(x => x.hr),
    minVerschil: MIN_VERSCHIL.hr, omlaagIsBeter: true });
  return { ...r, band, bandBreedte: BAND_BREEDTE, dagen,
    tempoNu: mediaan(nu.map(x => x.tempo)),
    tempoToen: mediaan(toen.map(x => x.tempo)),
    ...duurVoorbehoud(nu, toen) };
}

// ── Het voorbehoud dat erbij hoort ──────────────────────────────
//
// Hartslag bij hetzelfde tempo is pas een eerlijke vergelijking als de
// trainingen even lang zijn. Een loop van een uur heeft bij exact
// hetzelfde tempo een hogere gemiddelde hartslag dan een rondje van
// twintig minuten — dat is hartslagdrift, geen conditieverlies.
//
// Dit werd een echt probleem zodra gc_workouts werd meegelezen: in het
// ene venster stonden rondjes van twintig tot dertig minuten, in het
// andere lopen van drie kwartier tot een uur. Het scherm zei
// "verslechterende trend" en zweeg over de reden dat de trainingen zelf
// veranderd waren. Dat is de app die meer beweert dan hij weet.
//
// Het oordeel verandert hier niet door — de meting is de meting. Wat
// erbij komt is wat de lezer nodig heeft om hem te wegen.
const VOORBEHOUD_RATIO = 1.3;   // dertig procent verschil in duur

function duurVoorbehoud(nu, toen) {
  const dNu = mediaan(nu.map(x => x.min).filter(v => v > 0));
  const dToen = mediaan(toen.map(x => x.min).filter(v => v > 0));
  if (!(dNu > 0) || !(dToen > 0)) return { duurNu: null, duurToen: null };

  const ratio = dNu > dToen ? dNu / dToen : dToen / dNu;
  if (ratio < VOORBEHOUD_RATIO) {
    return { duurNu: Math.round(dNu), duurToen: Math.round(dToen) };
  }
  const langer = dNu > dToen;
  return {
    duurNu: Math.round(dNu), duurToen: Math.round(dToen),
    voorbehoud: `Je trainingen duren nu ${langer ? 'langer' : 'korter'} dan toen `
      + `(${Math.round(dToen)} → ${Math.round(dNu)} min). Een langere training `
      + 'heeft bij hetzelfde tempo een hogere gemiddelde hartslag, dus een deel '
      + `van dit verschil komt daarvandaan en niet uit je conditie.`,
  };
}

// ── Tempo bij vergelijkbare hartslag ────────────────────────────
//
// De spiegel van het vorige. Dezelfde inspanning, een ander tempo: dat is
// de vorm waarin conditieverbetering zich het eerst laat zien.
export function tempoBijHartslag({ logs = {}, currentDate = todayLocal(),
  dagen = 28, bandBpm = 6 } = {}) {
  const alle = loopMetingen(logs, currentDate);
  const nuVan = addDays(currentDate, -(dagen - 1));
  const toenVan = addDays(currentDate, -(2 * dagen - 1));
  const toenTot = addDays(nuVan, -1);

  const relevant = alle.filter(x => x.hr != null
    && inVenster(x.datum, toenVan, currentDate));
  if (relevant.length < 2 * MIN_METINGEN) {
    return { staat: STAAT.ONVOLDOENDE, band: null, nN: 0, toenN: 0 };
  }
  const band = mediaan(relevant.map(x => x.hr));
  const binnen = x => Math.abs(x.hr - band) <= bandBpm;

  const nu = relevant.filter(x => binnen(x) && inVenster(x.datum, nuVan, currentDate));
  const toen = relevant.filter(x => binnen(x) && inVenster(x.datum, toenVan, toenTot));

  const r = vergelijk({ nu: nu.map(x => x.tempo), toen: toen.map(x => x.tempo),
    minVerschil: MIN_VERSCHIL.tempo, omlaagIsBeter: true });
  // Hetzelfde voorbehoud als hierboven, om dezelfde reden: bij een
  // langere training zakt het gemiddelde tempo ook zonder dat er iets
  // met haar conditie aan de hand is.
  return { ...r, band, bandBpm, dagen, ...duurVoorbehoud(nu, toen) };
}

// ── Een eenvoudig veld over twee vensters ───────────────────────
export function veldTrend({ logs = {}, currentDate = todayLocal(), dagen = 28,
  veld = 'hr_rest', minVerschil = MIN_VERSCHIL.rusthr,
  omlaagIsBeter = true } = {}) {
  const alle = veldMetingen(logs, veld);
  const nuVan = addDays(currentDate, -(dagen - 1));
  const toenVan = addDays(currentDate, -(2 * dagen - 1));
  const toenTot = addDays(nuVan, -1);
  const nu = alle.filter(x => inVenster(x.datum, nuVan, currentDate)).map(x => x.waarde);
  const toen = alle.filter(x => inVenster(x.datum, toenVan, toenTot)).map(x => x.waarde);
  return { ...vergelijk({ nu, toen, minVerschil, omlaagIsBeter }), dagen, veld };
}

// ── Duurvermogen ────────────────────────────────────────────────
//
// De langste aaneengesloten training per venster. Geen weektotaal: dat
// stijgt ook als zij vaker een kort rondje doet, en dat is iets anders.
export function duurvermogen({ logs = {}, currentDate = todayLocal(),
  dagen = 28 } = {}) {
  const alle = loopMetingen(logs, currentDate);
  const nuVan = addDays(currentDate, -(dagen - 1));
  const toenVan = addDays(currentDate, -(2 * dagen - 1));
  const toenTot = addDays(nuVan, -1);
  const nu = alle.filter(x => inVenster(x.datum, nuVan, currentDate));
  const toen = alle.filter(x => inVenster(x.datum, toenVan, toenTot));
  // Dezelfde ondergrens als de rest. Hier stond eerst 2, en dat was een
  // gat: met drie trainingen per venster gaven alle andere signalen
  // "onvoldoende gegevens" terwijl dit signaal "stabiel" zei — en
  // daarmee werd het eindoordeel stabiel. Eén meegaand signaal mag niet
  // in zijn eentje rust melden.
  if (nu.length < MIN_METINGEN || toen.length < MIN_METINGEN) {
    return { staat: STAAT.ONVOLDOENDE, nu: null, toen: null,
      nN: nu.length, toenN: toen.length, dagen };
  }
  const langsteNu = Math.max(...nu.map(x => x.min));
  const langsteToen = Math.max(...toen.map(x => x.min));
  const verschil = langsteNu - langsteToen;
  // Hier is tien procent de grens, want een langste training is per
  // definitie één meting en heeft geen spreiding om tegen af te zetten.
  const drempel = Math.max(5, langsteToen * 0.1);
  return {
    staat: Math.abs(verschil) < drempel ? STAAT.STABIEL
      : (verschil > 0 ? STAAT.PROGRESSIE : STAAT.MOGELIJK_VERMOEID),
    nu: langsteNu, toen: langsteToen, verschil, drempel,
    nN: nu.length, toenN: toen.length, dagen,
  };
}

// ── Omstandigheden ──────────────────────────────────────────────
//
// Context om naar te kijken, uitdrukkelijk geen verklaring. Zij heeft
// gevraagd "verklaar afwijkingen niet automatisch vanuit long covid", en
// datzelfde geldt voor de cyclus: een patroon is geen oorzaak.
export function omstandigheden({ logs = {}, currentDate = todayLocal(),
  dagen = 28 } = {}) {
  const nuVan = addDays(currentDate, -(dagen - 1));
  const uit = [];
  const binnen = Object.entries(logs || {})
    .filter(([d]) => inVenster(d, nuVan, currentDate));

  const ziek = binnen.filter(([, l]) => l?.symptom_ill || l?.sick).length;
  if (ziek) uit.push(`${ziek} ${ziek === 1 ? 'dag' : 'dagen'} met ziektemelding`);

  const migraine = binnen.filter(([, l]) => Number(l?.headache_severity) >= 2).length;
  if (migraine) uit.push(`${migraine} ${migraine === 1 ? 'dag' : 'dagen'} met hoofdpijn`);

  const slecht = binnen.filter(([, l]) => Number(l?.sleep_hours) > 0
    && Number(l.sleep_hours) < 6).length;
  if (slecht) uit.push(`${slecht} ${slecht === 1 ? 'nacht' : 'nachten'} onder zes uur`);

  const metHr = binnen.filter(([, l]) => Number(l?.run_hr_avg) > 0).length;
  const gelopen = binnen.filter(([, l]) => Number(l?.run_distance_km) > 0).length;
  if (gelopen && metHr < gelopen) {
    uit.push(`${gelopen - metHr} van ${gelopen} looptrainingen zonder hartslag`);
  }

  return uit;
}

// ── Alles bij elkaar ────────────────────────────────────────────
//
// Per venster een oordeel per signaal, plus één samenvattende staat. Die
// samenvatting is bewust streng: één signaal dat omlaag wijst in het
// venster van negentig dagen weegt zwaarder dan drie die stabiel zijn.
// Zo had deze module destijds aangeslagen.
export function toenNu({ logs = {}, currentDate = todayLocal(),
  dagen = 28 } = {}) {
  const signalen = [
    { id: 'hr-bij-tempo', label: 'Hartslag bij hetzelfde tempo',
      eenheid: 'bpm', ...hartslagBijTempo({ logs, currentDate, dagen }) },
    { id: 'tempo-bij-hr', label: 'Tempo bij dezelfde hartslag',
      eenheid: 'min/km', ...tempoBijHartslag({ logs, currentDate, dagen }) },
    { id: 'rusthartslag', label: 'Rusthartslag', eenheid: 'bpm',
      ...veldTrend({ logs, currentDate, dagen, veld: 'hr_rest',
        minVerschil: MIN_VERSCHIL.rusthr, omlaagIsBeter: true }) },
    { id: 'duur', label: 'Langste training', eenheid: 'min',
      ...duurvermogen({ logs, currentDate, dagen }) },
    { id: 'gewicht', label: 'Gewicht', eenheid: 'kg',
      ...veldTrend({ logs, currentDate, dagen, veld: 'weight',
        minVerschil: MIN_VERSCHIL.gewicht, omlaagIsBeter: true }) },
  ];

  const bruikbaar = signalen.filter(s => s.staat !== STAAT.ONVOLDOENDE);
  const zorgelijk = bruikbaar.filter(s => s.staat === STAAT.MOGELIJK_VERMOEID);
  const vooruit = bruikbaar.filter(s => s.staat === STAAT.PROGRESSIE);

  // ── De drempels zijn met opzet niet symmetrisch ─────────────
  //
  // Een zorgelijk signaal mag alleen staan; "het gaat goed" mag dat niet.
  // Dat is geen voorzichtigheid om de voorzichtigheid: destijds zag het er
  // op elk afzonderlijk signaal maandenlang uit alsof er niets aan de
  // hand was, en juist het aantal signalen dat dezelfde kant op wees
  // maakte het verhaal. Rust melden op basis van één meting is de fout
  // die toen gemaakt is.
  //
  // (Jaartallen en meetwaarden horen bij de persoonsgegevens en staan
  // daarom niet in de broncode.)
  let staat = STAAT.ONVOLDOENDE;
  if (zorgelijk.length >= 2) staat = STAAT.VERSLECHTEREND;
  else if (zorgelijk.length === 1) staat = STAAT.MOGELIJK_VERMOEID;
  else if (bruikbaar.length >= 2) {
    staat = vooruit.length ? STAAT.PROGRESSIE : STAAT.STABIEL;
  }

  return {
    dagen,
    staat,
    signalen,
    bruikbaar: bruikbaar.length,
    omstandigheden: omstandigheden({ logs, currentDate, dagen }),
    // Uitdrukkelijk: hier staat geen oorzaak. Wat er verandert is
    // vastgesteld; waarom het verandert niet. Dat is geen bescheidenheid
    // maar de staat van de gegevens.
    oorzaak: null,
    waarschuwing: staat === STAAT.VERSLECHTEREND
      ? 'Twee of meer signalen wijzen dezelfde kant op. Dat is het soort '
        + 'patroon dat eerder pas een jaar later werd opgemerkt. Waardoor '
        + 'het komt, zegt deze meting niet.'
      : null,
  };
}

// Alle drie de vensters tegelijk. Zeven dagen zal bijna altijd
// "onvoldoende gegevens" geven, en dat hoort zichtbaar te zijn: het is
// het antwoord op de vraag waarom één slechte week nog niets betekent.
export function alleVensters({ logs = {}, currentDate = todayLocal() } = {}) {
  return VENSTERS.map(d => toenNu({ logs, currentDate, dagen: d }));
}
