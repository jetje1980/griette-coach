// ── Mijlpalen per maand, uit haar eigen planning ────────────────
//
// WAT ZIJ VROEG
//
// "Ik hou ook van visualisatie van mijlpalen. Dus dat we maandmijlpalen
// en progressie visualiseren. Dat kan toewerken naar een race zijn of
// festival etc. Je kan mn trello maandkaarten uitlezen om te lezen en
// analyseren wat er allemaal per maand aan mijlpalen staat. Ik wil wel
// dat de app mee ververst en coacht als ik mn trello heb bijgewerkt."
//
// ─────────────────────────────────────────────────────────────────
// WAT DE APP WEL EN NIET KAN, EN DAT MOET HIER STAAN
//
// De app draait in haar browser op GitHub Pages. Hij kan Trello niet
// lezen: daar hoort een sleutel bij, en een sleutel in een pagina die
// iedereen kan opvragen is geen sleutel. Trello lezen doe ík, in een
// sessie.
//
// Dus is dit bestand een lezer en geen koppeling. Het leest één plek in
// de opslag — gc_mijlpalen — die door zo'n sessie wordt gevuld en via
// Supabase op haar telefoon komt. Het zegt er ook bij hoe oud die
// gegevens zijn, want een mijlpalenlijst die stil veroudert is erger dan
// geen lijst: dan werkt zij naar een datum toe die al verschoven is.
//
// Die eerlijkheid is de enige reden dat `bijgewerkt` hier geen detail is
// maar deel van het antwoord.

import { todayLocal, daysBetween, NL_MONTHS } from './datetime';

export const KEY = 'gc_mijlpalen';

// Hoe lang een lijst "actueel" heet. Zij werkt haar Trello wekelijks bij,
// dus na twee weken zonder verversing is de kans groot dat er iets mist.
export const VERS_DAGEN = 14;

// ── De lus sluiten ──────────────────────────────────────────────
//
// Zij koos: geen dagelijkse achtergrondtaak die haar Trello leest, maar
// bijwerken wanneer zij erom vraagt. Dat is een goede keuze — maar hij
// werkt alleen als de app zegt wannéér het tijd is om te vragen, en met
// welke woorden.
//
// Zonder deze zin is "bijwerken als ik erom vraag" in de praktijk
// "nooit meer bijgewerkt": zij ziet een nette lijst en heeft geen reden
// om te twijfelen. Dus staat de vraag in de app, niet in haar hoofd.
export const VRAAG = 'Zeg "lees mijn Trello opnieuw" en ik werk hem bij.';

// De soorten die iets veranderen aan de coaching. Dit is geen opsmuk: een
// race vraagt een taper, een festival vraagt een korte nacht en een reis
// vraagt dat er niets zwaars op de heenweg staat.
export const SOORT = {
  race: { label: 'race', icoon: '🏁',
    coach: 'Hier hoort een taper voor. De racekaart neemt het over.' },
  festival: { label: 'festival', icoon: '🎪',
    coach: 'Reken op een korte nacht. Zet er niets zwaars achter.' },
  reis: { label: 'reis', icoon: '✈️',
    coach: 'Op reisdagen is wandelen de bodem, niet lopen.' },
  werk: { label: 'werk', icoon: '💼',
    coach: 'Een volle werkdag is bij jou een dag waarop zelfzorg wegvalt. '
      + 'Plan het ervoor, niet erna.' },
  feest: { label: 'feest', icoon: '🎂',
    coach: 'Eten en laat worden hoort erbij. De weegschaal zegt de dag erna '
      + 'niets.' },
  persoonlijk: { label: 'persoonlijk', icoon: '◆', coach: null },
};

export function loadMijlpalen() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!v || typeof v !== 'object') return null;
    return v;
  } catch { return null; }
}

export function saveMijlpalen(store) {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* geweigerd */ }
  return loadMijlpalen();
}

const maandSleutel = (datum) => datum.slice(0, 7);
const maandNaam = (sleutel) => {
  const [j, m] = sleutel.split('-');
  return `${NL_MONTHS[Number(m) - 1]} ${j}`;
};

// ── Het beeld van deze maand ────────────────────────────────────
//
// Eén maand tegelijk, met de volgende erachter zodra die dichtbij komt.
// Niet het hele jaar: twaalf maanden in beeld is een kalender, en een
// kalender heeft zij al.
export function maandBeeld({ currentDate = todayLocal(), store = null } = {}) {
  const s = store || loadMijlpalen();
  if (!s?.maanden) {
    return { known: false,
      waarom: 'Er staan nog geen mijlpalen. Die komen uit je Trello-maandkaarten '
        + 'en worden hier gezet als ik ze inlees.' };
  }

  const nu = maandSleutel(currentDate);
  const maand = s.maanden[nu] || null;
  const ouderdom = s.bijgewerkt
    ? daysBetween(String(s.bijgewerkt).slice(0, 10), currentDate) : null;

  // Alle mijlpalen die nog komen, over de maandgrens heen — want een
  // festival op 2 maart hoort op 28 februari al in beeld te staan.
  const komend = Object.entries(s.maanden)
    .flatMap(([sleutel, m]) => (m?.mijlpalen || [])
      .map(x => ({ ...x, maand: sleutel })))
    .filter(x => x.datum && x.datum >= currentDate)
    .sort((a, b) => a.datum.localeCompare(b.datum))
    .map(x => ({ ...x,
      dagen: daysBetween(currentDate, x.datum),
      soort: SOORT[x.soort] ? x.soort : 'persoonlijk' }));

  return {
    known: true,
    maand: nu,
    maandNaam: maandNaam(nu),
    gewichtDoel: maand?.gewichtDoel ?? null,
    kop: maand?.kop || null,
    // Deze maand, en wat er daarna het eerst aankomt.
    dezeMaand: komend.filter(x => x.maand === nu),
    volgende: komend[0] || null,
    komend: komend.slice(0, 6),
    bijgewerkt: s.bijgewerkt || null,
    ouderdom,
    // Dit is het eerlijke deel: als de lijst oud is, zeg dat er dan iets
    // kan missen in plaats van hem te presenteren als de waarheid.
    vers: ouderdom == null ? null : ouderdom <= VERS_DAGEN,
    verouderd: ouderdom != null && ouderdom > VERS_DAGEN
      ? `Deze lijst is ${ouderdom} dagen oud. Heb je je Trello daarna bijgewerkt, `
        + `dan staat hier nog niet alles. ${VRAAG}`
      : null,
    // Ook als de lijst nog vers is: waar hij vandaan komt en hoe hij
    // bijgewerkt wordt. Eén regel, klein, altijd.
    herkomst: s.bron || null,
    vraag: VRAAG,
  };
}

// Wat een mijlpaal met de training doet. Niet voor elke soort iets — en
// waar niets hoort, staat niets.
export function coachRegel(mijlpaal) {
  if (!mijlpaal) return null;
  const s = SOORT[mijlpaal.soort];
  if (!s?.coach) return null;
  return { icoon: s.icoon, tekst: s.coach, dagen: mijlpaal.dagen };
}
