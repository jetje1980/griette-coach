// ── Behaald: de pagina waar gevierd wordt ───────────────────────
//
// WAT ZIJ VROEG
//
// "Ik mis een soort hero pagina met behaalde doelen / mijlpalen,
// confetti, uitslagen, beeld / strava uitslag. Het doel is dat het een
// fijne pagina is voor mij om naar toe te gaan en mij herinnert dat ik
// zeker resultaten, doelen en mijlpalen kan behalen."
//
// Zij koos twee dingen: een tijdlijn met foto's en mijlpalen, en
// racekaarten met haar echte uitslag.
//
// WAT HIER WEL EN NIET IN KOMT
//
// Wel: wat er gebeurd is. Een race die gelopen is, een mijlpaal die
// gehaald is, een foto die gemaakt is. Alles met een datum, alles
// terug te vinden.
//
// Niet: wat er niet gebeurd is. Geen lege plekken waar iets had
// gemoeten, geen "je hebt deze maand nog niets". Een tijdlijn die ook
// de gaten toont is een tekortenlijst met een ander jasje aan, en dat
// is precies het mechanisme dat zij verboden heeft.
//
// Niet: een race die nog moet komen. Een doel in de toekomst hoort op
// Plan; hier staat alleen wat af is. Anders viert deze pagina iets wat
// nog niet bestaat.
//
// Niet: een tijd of tempo dat hier wordt uitgerekend uit iets anders.
// Wat op een racekaart staat komt uit de training zoals die binnenkwam.
// Ontbreekt de hartslag, dan staat de hartslag er niet.

import { todayLocal } from './datetime';
import { bewijs, SOORTLABEL } from './bewijs';

const lees = (k, leeg) => {
  try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? leeg; }
  catch { return leeg; }
};

export const SOORT = { RACE: 'race', MIJLPAAL: 'mijlpaal', FOTO: 'foto' };

const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni',
  'juli', 'augustus', 'september', 'oktober', 'november', 'december'];

export function datumLang(datum) {
  if (!datum) return '';
  const d = new Date(`${datum}T12:00:00`);
  return `${d.getDate()} ${MAANDEN[d.getMonth()]} ${d.getFullYear()}`;
}

// Een tijd in minuten naar u:mm:ss of mm:ss. Zelfde vorm als op de
// racekaart elders in de app; zie raceGoals.formatTime.
export function tijdLabel(minuten) {
  if (minuten == null || !(minuten > 0)) return null;
  const t = Math.round(minuten * 60);
  const u = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0');
  return u > 0 ? `${u}:${mm}:${ss}` : `${m}:${ss}`;
}

// Tempo als 6:30, met de minuten en seconden die er echt uit komen.
export function tempoLabel(minutenPerKm) {
  if (minutenPerKm == null || !(minutenPerKm > 0)) return null;
  const t = Math.round(minutenPerKm * 60);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

const nl = n => String(n).replace('.', ',');

// ── De races die zij gelopen heeft ──────────────────────────────
//
// Een racekaart bestaat pas als er een training op die datum staat.
// Het doel alleen is niet genoeg: dan zou een race die zij overgeslagen
// heeft hier als prestatie verschijnen.
export function races({ currentDate = todayLocal() } = {}) {
  const doelen = lees('gc_race_goals', [])
    .filter(r => r?.date && r.date <= currentDate);
  const workouts = lees('gc_workouts', []);

  const uit = [];
  for (const doel of doelen) {
    // De langste loop van die dag. Een uitloopje na de finish mag de
    // uitslag niet overschrijven.
    const opDieDag = workouts
      .filter(w => w?.date === doel.date && (w.activityType || 'run') === 'run')
      .sort((a, b) => (Number(b.duration) || 0) - (Number(a.duration) || 0));
    const w = opDieDag[0];
    if (!w) continue;

    const km = Number(w.distance) || null;
    const min = Number(w.duration) || null;
    uit.push({
      soort: SOORT.RACE,
      id: `race_${doel.id || doel.date}`,
      datum: doel.date,
      naam: doel.name || 'Race',
      afstandKm: km,
      afstandLabel: km ? `${nl(km.toFixed(2))} km` : null,
      tijd: tijdLabel(min),
      tempo: km > 0 && min > 0 ? tempoLabel(min / km) : null,
      hartslag: Number(w.averageHR) || null,
      maxHartslag: Number(w.maxHR) || null,
      hoogtemeters: Number(w.elevation) || null,
      splits: (w.splits || [])
        .filter(s => s && s.km != null)
        .map(s => ({
          km: s.km,
          tempo: s.pace || null,
          hartslag: s.avgHr != null ? Math.round(s.avgHr) : null,
          // De laatste split is bijna nooit een hele kilometer. Dat
          // hoort erbij te staan, anders lijkt een korte slotkilometer
          // een plotselinge versnelling.
          deelKm: s.distance != null && s.distance < 900
            ? nl((s.distance / 1000).toFixed(2)) : null,
        })),
      url: w.externalUrl || null,
      ondergrond: doel.terrain || null,
    });
  }
  return uit.sort((a, b) => b.datum.localeCompare(a.datum));
}

// ── De tijdlijn ─────────────────────────────────────────────────
//
// Races, mijlpalen en foto's op één stroom, nieuwste eerst. De foto's
// komen van buiten: die staan in IndexedDB en dit bestand rekent, het
// haalt niet op. Het scherm geeft ze mee als { datum: [...] }.
export function tijdlijn({ currentDate = todayLocal(), logs = {},
  fotos = {} } = {}) {
  const uit = [...races({ currentDate })];

  for (const m of bewijs({ currentDate, logs, maxPerSoort: 99 }).items) {
    uit.push({
      soort: SOORT.MIJLPAAL,
      id: `mijlpaal_${m.id || `${m.datum}_${m.titel}`}`,
      datum: m.datum,
      titel: m.titel,
      tekst: m.tekst || null,
      label: SOORTLABEL[m.soort] || null,
      // Waar deze mijlpaal vandaan komt. Dat stond in Mijn Bewijs met
      // reden: zonder bron leest de verzameling als een ranglijst, en
      // dan telt alleen het harde werk weer mee.
      bron: m.bewijs || null,
    });
  }

  for (const [datum, lijst] of Object.entries(fotos || {})) {
    if (!datum || datum > currentDate || !lijst?.length) continue;
    uit.push({
      soort: SOORT.FOTO,
      id: `foto_${datum}`,
      datum,
      fotos: lijst,
    });
  }

  // Nieuwste eerst, en binnen een dag de race bovenaan: die is de
  // aanleiding, de rest is context.
  const rang = { [SOORT.RACE]: 0, [SOORT.MIJLPAAL]: 1, [SOORT.FOTO]: 2 };
  return uit.sort((a, b) => b.datum.localeCompare(a.datum)
    || rang[a.soort] - rang[b.soort]);
}

// ── Per jaar, zodat de tijdlijn een vorm heeft ──────────────────
export function perJaar(items) {
  const uit = [];
  for (const it of items) {
    const jaar = it.datum.slice(0, 4);
    const laatste = uit[uit.length - 1];
    if (laatste && laatste.jaar === jaar) laatste.items.push(it);
    else uit.push({ jaar, items: [it] });
  }
  return uit;
}

// ── Wanneer er gevierd mag worden ───────────────────────────────
//
// Confetti bij iets nieuws, en daarna niet meer. Zij vroeg om vieren,
// niet om een feestje dat elke keer opnieuw afgaat als zij de pagina
// opent; dat is het soort beloning dat na drie keer niets meer betekent.
//
// Wat gezien is wordt onthouden per id. Komt er niets nieuws bij, dan
// gebeurt er niets.
export const GEZIEN_KEY = 'gc_hero_gezien';

export function nieuweItems(items) {
  const gezien = new Set(lees(GEZIEN_KEY, []));
  return items.filter(x => !gezien.has(x.id));
}

export function markeerGezien(items) {
  const gezien = new Set(lees(GEZIEN_KEY, []));
  for (const x of items) gezien.add(x.id);
  // Begrensd: de lijst hoeft niet eeuwig te groeien.
  const lijst = [...gezien].slice(-500);
  try { localStorage.setItem(GEZIEN_KEY, JSON.stringify(lijst)); } catch {}
  return lijst;
}
