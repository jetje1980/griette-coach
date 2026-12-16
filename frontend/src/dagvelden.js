// ── De velden die zij elke dag invult ───────────────────────────
//
// Deze lijsten stonden in LichaamScreen, en daarmee stond haar
// dagelijkse invoer op het tabblad voor de lánge lijn. Zij vroeg twee
// keer waar zij haar slaap kwijt kon en vond het niet; dat is geen
// toeval maar een plek die niet klopt.
//
// Nu staan de keuzelijsten hier, zodat Vandaag en Lijn dezelfde woorden
// gebruiken. Twee lijsten met andere labels voor hetzelfde veld is hoe
// je gegevens krijgt die niet te vergelijken zijn.
//
// Dit bestand bevat alleen vorm, geen inhoud over haar: welke klachten
// er te kiezen zijn, niet welke zij heeft.

export const SYMPTOMS_LIST = [
  { id: 'symptom_pem',        label: 'PEM-crash' },
  { id: 'symptom_exhaustion', label: 'Zware moeheid' },
  { id: 'symptom_breathless', label: 'Kortademig' },
  { id: 'symptom_brainfog',   label: 'Hersenmist' },
  { id: 'symptom_pain',       label: 'Spier/gewrichtspijn' },
  { id: 'symptom_headache',   label: 'Hoofdpijn' },
  { id: 'symptom_hayfever',   label: 'Hooikoorts' },
  { id: 'symptom_overdrive',  label: 'Overdrive' },
];

// ── Waar komt dit volgens jou vandaan? ──────────────────────────
//
// De app leidde de oorzaak zelf af uit de gegevens, en dat heeft één
// ingebouwde blinde vlek: elke moeheid komt uiteindelijk in de buurt van
// de long covid-laag terecht, omdat dat de laag is die het scherpst
// kijkt. Maar niet elke slechte dag is post-exertioneel. Soms is het de
// cyclus, soms een drukke week, en dan is stilliggen precies de
// verkeerde raad. Zij weet dat vaak zelf en beter.
export const OORZAAK_OPTS = [
  { id: 'pem',      label: 'Na-ijling van inspanning (PEM)' },
  { id: 'cyclus',   label: 'Cyclus / hormonaal' },
  { id: 'druk',     label: 'Gewoon druk gehad' },
  { id: 'slaap',    label: 'Slecht geslapen' },
  { id: 'stress',   label: 'Spanning / stress' },
  { id: 'ziek',     label: 'Ziek / infectie' },
  { id: 'migraine', label: 'Migraine' },
  { id: 'geenidee', label: 'Geen idee' },
];

// De vraag die het advies werkelijk stuurt. Bij een drukke week of een
// hormonale dip helpt bewegen meestal; bij post-exertionele malaise kost
// het. Dat verschil is aan haar, niet aan een formule.
export const BEWEGING_OPTS = [
  { id: 'helpt',    label: 'Bewegen helpt / lucht op' },
  { id: 'neutraal', label: 'Maakt niet veel uit' },
  { id: 'kost',     label: 'Bewegen kost me nu' },
];

export const SLAAPQ_OPTS = [
  { v: 0, label: 'Slecht' }, { v: 1, label: 'Wisselend' },
  { v: 2, label: 'Goed' }, { v: 3, label: 'Uitstekend' },
];

export const SCALE3_OPTS = [
  { v: 0, label: 'Laag' }, { v: 1, label: 'Matig' },
  { v: 2, label: 'Goed' }, { v: 3, label: 'Hoog' },
];

export const SLEEP_H_OPTS = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9];

// ── Wat er van vandaag al ingevuld is ───────────────────────────
//
// Het scherm gebruikt dit om één regel te tonen in plaats van een
// openstaand formulier. Wat er staat is wat zij heeft ingevuld; een veld
// dat leeg is wordt niet genoemd als tekort, alleen niet genoemd.
export function ingevuld(log) {
  const uit = [];
  if (log?.sleep_hours != null) {
    uit.push(`${String(log.sleep_hours).replace('.', ',')} uur geslapen`);
  }
  const q = SLAAPQ_OPTS.find(o => o.v === log?.sleep_quality);
  if (q) uit.push(q.label.toLowerCase());
  const e = SCALE3_OPTS.find(o => o.v === log?.energy);
  if (e) uit.push(`energie ${e.label.toLowerCase()}`);
  const klachten = SYMPTOMS_LIST.filter(s => log?.[s.id]);
  if (klachten.length) {
    uit.push(klachten.length === 1
      ? klachten[0].label.toLowerCase()
      : `${klachten.length} klachten`);
  }
  return uit;
}
