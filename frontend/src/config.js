// ── Haar profiel staat in haar opslag, niet in deze code ─────────
//
// Hier stonden haar leeftijd, startgewicht, diagnoses en haar medicatie
// met dosering. Dat is gezondheidsdata, en die hoort niet in een
// repository — ook niet in een privéte, want de geschiedenis blijft
// staan. De code weet nu hóé hij het profiel leest, niet wát erin staat.
//
// Opslag: gc_body_config en gc_medicatie in localStorage, gespiegeld
// naar Supabase. Staat er niets, dan blijven de velden leeg: er wordt
// niets geschat en niets ingevuld.
//
// Let op de volgorde. Dit bestand wordt gelezen vóórdat de cloud is
// opgehaald, dus op een nieuw toestel is het profiel bij de eerste
// render nog leeg. App.jsx roept daarom herlaadProfiel() aan zodra de
// hydratie klaar is en toont de app pas daarna — anders rekent een
// scherm één keer met niets en onthoudt dat.
const PROFIEL_KEY = 'gc_body_config';
const MEDICATIE_KEY = 'gc_medicatie';

// Alleen de vorm, geen inhoud. Elk veld dat de app opvraagt staat hier,
// zodat een ontbrekend profiel een leeg vak oplevert en geen foutmelding.
const LEEG_PROFIEL = {
  name: null,
  startWeight: null,
  goalWeight: null,
  minWeight: null,       // ondergrens — nooit onder, ongeacht tempo
  startDate: null,
  // Het werkplafond is een afspraak, geen meting. Het getal dat met haar
  // begeleiding is afgesproken staat in haar profiel; de gemeten VT1 uit
  // de CPET van februari 2025 staat apart in het hartslagmodel. Twee
  // bronnen, twee getallen — zie hrModel.easyCeilingLine().
  hrZone: { low: null, high: null },
};

const LEGE_MEDICATIE = { dagelijks: [], zo_nodig: [], supplementen: [] };

function lees(key, leeg) {
  try {
    const opgeslagen = JSON.parse(localStorage.getItem(key) || 'null');
    return opgeslagen ? { ...leeg, ...opgeslagen } : { ...leeg };
  } catch { return { ...leeg }; }
}

// Deze houden hun identiteit zolang de app draait; herlaadProfiel() vult
// ze bij. Zou er een nieuw object van komen, dan blijven modules die het
// al geïmporteerd hebben naar het oude wijzen.
export const USER = { ...LEEG_PROFIEL };
export const MEDS = [];
export const PRN_MEDS = [];
export const SUPPLEMENTS = [];

function vulAan(lijst, nieuw) {
  lijst.length = 0;
  if (Array.isArray(nieuw)) lijst.push(...nieuw);
}

export function herlaadProfiel() {
  Object.assign(USER, lees(PROFIEL_KEY, LEEG_PROFIEL));
  const med = lees(MEDICATIE_KEY, LEGE_MEDICATIE);
  vulAan(MEDS, med.dagelijks);
  vulAan(PRN_MEDS, med.zo_nodig);
  vulAan(SUPPLEMENTS, med.supplementen);
  return USER;
}

// Waar de app op wacht. Zonder startdatum is er geen tijdlijn, en dan
// heeft doorrekenen geen zin.
export function profielGeladen() {
  return Boolean(USER.startDate);
}

herlaadProfiel();

export function saveBodyConfig(patch) {
  const next = { ...lees(PROFIEL_KEY, LEEG_PROFIEL), ...patch };
  localStorage.setItem(PROFIEL_KEY, JSON.stringify(next));
  Object.assign(USER, next);
  return next;
}

// Gewoontes ondersteunen herstel, spiermassa en energie — geen
// restrictieprotocollen. "Geen suiker"/"weinig zout" zijn bewust
// vervangen: harde restrictie kan herstel en performance schaden.
export const HABITS = [
  { id: 'water',       label: 'Voldoende drinken',  emoji: '💧' },
  { id: 'protein',     label: 'Eiwit bij elke maaltijd', emoji: '🥩' },
  { id: 'no_sugar',    label: 'Bewust met suiker',  emoji: '🍬' },
  { id: 'no_salt',     label: 'Zout naar behoefte', emoji: '🧂' },
  { id: 'bed_on_time', label: 'Bed vóór 23u',       emoji: '🛏️' },
  { id: 'low_stress',  label: 'Stress laag',        emoji: '🧘' },
];
