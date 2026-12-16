// ── Vier jaar Garmin-geschiedenis erbij ─────────────────────────
//
// WAT ZIJ VROEG
//
// "Voeg al deze bestanden toe als data en trainingsplannen die mn coach
// had in de periode dat ze me coachte." En op de vraag wat er moet
// gebeuren waar Garmin en haar eigen invoer elkaar tegenspreken:
// **jouw eigen invoer wint; Garmin vult alleen de dagen waar jij niets
// invulde.**
//
// Die regel is bindend en staat hieronder in één functie, zodat er nooit
// een tweede plek komt die het anders doet.
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DIT IN DE APP ZIT EN NIET IN EEN SCRIPT
//
// De data moest ergens heen: 1363 dagen uit haar TrainingPeaks-export,
// van 16 november 2022 tot 10 augustus 2026. Dat kan met de hand in de
// database, maar dan is het één keer gebeurd en niemand kan het nakijken.
//
// Hier is het een bestand in de app plus een functie met tests. Dat
// betekent: de samenvoegregel is te lezen, te testen en terug te draaien,
// en als er ooit een tweede export bijkomt is het dezelfde weg.
//
// ─────────────────────────────────────────────────────────────────
// WAT ER WEL EN NIET WORDT GEBRUIKT
//
// Vier velden worden door de app gelezen: weight, hr_rest, hrv en
// sleep_hours. De rest gaat mee in het dagboek met een garmin_-naam en
// wordt nog nergens gelezen:
//
//   garmin_batterij_min/max/gem   Body Battery van die dag
//   garmin_stress_max/gem         stressniveau
//   garmin_slaap_diep/rem/licht   slaapfasen in uren
//   garmin_wakker                 wakker in bed
//
// Die namen beginnen met garmin_ omdat ze iets anders zijn dan wat zij
// zelf invult. Haar `battery_end` is haar eigen lezing van haar dag;
// Garmins batterij is een schatting uit hartslagvariabiliteit. Op één
// veld gezet weet je daarna niet meer wat je leest — en dan is de reeks
// waardeloos.

import { todayLocal } from './datetime';

// De versie staat in de sleutel. Komt er een nieuwe export, dan wordt dit
// 2 en loopt de import opnieuw — zonder dat de vorige iets stuk maakt,
// want de regel blijft dat bestaande velden winnen.
export const KLAAR_KEY = 'gc_tp_import';
export const VERSIE = 1;
// Het pad gaat via de basis-URL van de build en niet via een relatief
// pad. De app staat op /griette-coach/, en een relatief pad werkt daar
// wel maar breekt zodra de app ooit vanaf een andere map wordt
// uitgeleverd — en dan valt de geschiedenis stil zonder dat iemand het
// merkt, want een mislukte import is met opzet stil.
const BASIS = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
export const BESTAND = `${BASIS}data/tp-metrieken.json`.replace(/\/{2,}/g, '/');

export const GEBRUIKT = ['weight', 'hr_rest', 'hrv', 'sleep_hours'];

// ── De samenvoegregel ───────────────────────────────────────────
//
// Per veld, nooit per dag. Dat lijkt een detail en is het niet: per dag
// samenvoegen is één regel korter en gooit haar eigen weging weg zodra
// Garmin die dag ook iets wist.
//
// Een veld dat zij leeg liet (null of undefined) geldt als niet
// ingevuld — anders zou een leeg vakje Garmins meting blokkeren.
export function voegSamen(bestaand, garmin, datum) {
  const uit = { ...(garmin || {}), date: datum };
  let toegevoegd = 0, behouden = 0;
  for (const [k, v] of Object.entries(bestaand || {})) {
    if (v === null || v === undefined) continue;
    if (k in uit && uit[k] !== v) behouden += 1;
    uit[k] = v;
  }
  for (const k of Object.keys(garmin || {})) {
    if (!(k in (bestaand || {})) || bestaand[k] === null
      || bestaand[k] === undefined) toegevoegd += 1;
  }
  return { log: uit, toegevoegd, behouden };
}

// ── De import ───────────────────────────────────────────────────
//
// Leest het bestand, loopt de dagen door en schrijft alleen waar er iets
// bijkomt. Dagen in de toekomst slaat hij over: een export kan een dag
// bevatten die hier nog niet geweest is, en een dagboek vooruit vullen
// maakt de rest van de app in de war.
export async function importeerTrainingPeaks({ nu = todayLocal(),
  haal = null, opslag = null, schrijf = null } = {}) {
  const store = opslag || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store) return { gedaan: false, waarom: 'geen opslag' };

  try {
    if (Number(store.getItem(KLAAR_KEY)) >= VERSIE) {
      return { gedaan: false, waarom: 'al gedaan', versie: VERSIE };
    }
  } catch { /* opslag kan weigeren; dan gewoon proberen */ }

  let data;
  try {
    data = haal ? await haal(BESTAND) : await (await fetch(BESTAND)).json();
  } catch (e) {
    // Niet stilvallen en niet markeren als gedaan: dan probeert hij het
    // volgende keer opnieuw in plaats van de geschiedenis stil te laten.
    return { gedaan: false, waarom: `bestand niet gelezen: ${e.message}` };
  }
  if (!data || typeof data !== 'object') {
    return { gedaan: false, waarom: 'bestand heeft niet de verwachte vorm' };
  }

  const zet = schrijf || ((key, waarde) => store.setItem(key, JSON.stringify(waarde)));
  let dagen = 0, nieuw = 0, velden = 0, behouden = 0, overgeslagen = 0;

  for (const [datum, garmin] of Object.entries(data)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) continue;
    if (datum > nu) { overgeslagen += 1; continue; }
    const key = `gc_log_${datum}`;
    let bestaand = null;
    try {
      const ruw = store.getItem(key);
      bestaand = ruw ? JSON.parse(ruw) : null;
    } catch { bestaand = null; }

    const r = voegSamen(bestaand, garmin, datum);
    if (!r.toegevoegd) continue;          // niets nieuws: niet schrijven
    zet(key, r.log);
    dagen += 1;
    if (!bestaand) nieuw += 1;
    velden += r.toegevoegd;
    behouden += r.behouden;
  }

  try { store.setItem(KLAAR_KEY, String(VERSIE)); } catch { /* geweigerd */ }

  return { gedaan: true, versie: VERSIE, dagen, nieuw, velden, behouden,
    overgeslagen,
    samenvatting: `${velden} metingen over ${dagen} dagen toegevoegd, `
      + `waarvan ${nieuw} dagen die nog helemaal leeg waren. `
      + `${behouden} keer bleef jouw eigen invoer staan waar Garmin iets `
      + 'anders zei.' };
}
