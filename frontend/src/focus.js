// ── Eén focus per blok ──────────────────────────────────────────
//
// WAAROM DIT BESTAAT
//
// Een regel van Cathelijne die de app niet had:
//
//   "Snelle 5 km en halve marathon niet tegelijk trainen; eerst de een,
//    dan de ander."
//
// En het mechanisme erachter, uitgeschreven in
// export/06-VIJF-KM-OF-HALVE.md: de twee afstanden worden door iets
// anders begrensd. De 5 km door je VO2max en je lactaattolerantie, de
// halve door je drempel, je economie en je brandstof. De training die
// het ene plafond omhoog brengt maakt de sessie voor het andere slechter
// — de lange duurloop laat vermoeidheid achter die de intervalsessie
// verpest, en VO2max-werk in de laatste weken voor een halve verbetert
// die halve niet.
//
// ─────────────────────────────────────────────────────────────────
// WAT DEZE MODULE WEL EN NIET DOET
//
// Hij kiest niet. Dat is met opzet: welke van haar doelen het belang-
// rijkst is, is geen rekensom en niet aan de app. Wat de app wél kan, en
// moet, is weigeren om stilletjes naar twee kanten te plannen — want dat
// is precies wat er gebeurde: tien racetijden op één scherm, en een
// jaarplan met beide doelen erin zonder dat iemand zei dat dat niet kan.
//
// Dus: hij ziet het conflict, legt uit waarom, en vraagt haar te kiezen.
// Haar keuze wordt bewaard, en daarna richt de opbouw zich op één soort.

import { todayLocal, daysBetween } from './datetime';

const KEY = 'gc_focus';

// Een trainingsblok. Twee doelraces van verschillende soort binnen deze
// afstand van elkaar vragen tegengestelde training, en dan botst het.
// Twaalf weken is de kortste periode waarin een racespecifiek blok plus
// zijn taper past; staan twee doelen verder uit elkaar, dan zijn het twee
// blokken en is er geen conflict.
export const BLOK_WEKEN = 12;

export const SOORT = {
  SNELHEID: {
    id: 'SNELHEID', label: 'snelheid',
    wat: 'een snelle 5 km',
    grens: 'je VO2max en je lactaattolerantie',
    training: 'korte harde intervallen boven je drempel',
  },
  DUUR: {
    id: 'DUUR', label: 'duur',
    wat: 'een halve marathon',
    grens: 'je lactaatdrempel, je loopeconomie en je brandstof',
    training: 'lange rustige lopen en tempoblokken onder je drempel',
  },
};

// Welke soort training vraagt een race van deze afstand? De 10 km valt
// er precies tussenin en vraagt van beide iets; die botst met geen van
// de twee en krijgt dus geen soort.
export function soortVan(distanceKm) {
  const km = Number(distanceKm);
  if (!Number.isFinite(km)) return null;
  if (km <= 6) return SOORT.SNELHEID.id;
  if (km >= 15) return SOORT.DUUR.id;
  return null;
}

export function loadFocus() {
  try {
    const v = localStorage.getItem(KEY);
    return v === SOORT.SNELHEID.id || v === SOORT.DUUR.id ? v : null;
  } catch { return null; }
}

export function saveFocus(soort) {
  try {
    if (soort == null) localStorage.removeItem(KEY);
    else if (soort === SOORT.SNELHEID.id || soort === SOORT.DUUR.id) {
      localStorage.setItem(KEY, soort);
    }
  } catch { /* opslag kan geweigerd worden; dan is er geen keuze bewaard */ }
  return loadFocus();
}

// ── Het conflict ────────────────────────────────────────────────
//
// Alleen doelraces botsen. Een checkpoint of een race die zij uitloopt
// zonder tijd vraagt geen eigen blok en staat dus niemand in de weg —
// dat is ook precies de uitweg die Cathelijne zelf noemt.
export function focusConflict({ races = [], currentDate = todayLocal() } = {}) {
  const doelen = races
    .filter(r => r && r.enabled !== false && r.type === 'TARGET')
    .filter(r => r.date && r.date >= currentDate)
    .map(r => ({ ...r, soort: soortVan(r.distanceKm) }))
    .filter(r => r.soort)
    .sort((a, b) => a.date.localeCompare(b.date));

  for (let i = 0; i < doelen.length; i++) {
    for (let j = i + 1; j < doelen.length; j++) {
      const a = doelen[i], b = doelen[j];
      if (a.soort === b.soort) continue;
      const dagen = daysBetween(a.date, b.date);
      if (dagen > BLOK_WEKEN * 7) continue;
      const snel = a.soort === SOORT.SNELHEID.id ? a : b;
      const lang = a.soort === SOORT.DUUR.id ? a : b;
      return {
        conflict: true,
        races: [a, b],
        weken: Math.round(dagen / 7),
        kop: `${snel.name} en ${lang.name} staan ${Math.round(dagen / 7)} weken `
          + 'van elkaar, en het zijn allebei doelraces.',
        waarom: `Een snelle 5 km wordt begrensd door ${SOORT.SNELHEID.grens}; `
          + `een halve door ${SOORT.DUUR.grens}. Het eerste vraagt `
          + `${SOORT.SNELHEID.training}, het tweede ${SOORT.DUUR.training} — en `
          + 'die twee zitten elkaar in de weg: de lange duurloop laat '
          + 'vermoeidheid achter die de intervalsessie verpest, en '
          + 'VO2max-werk in de laatste weken voor een halve maakt die halve '
          + 'niet sneller.',
        uitweg: `Kies één focus. De andere race blijft staan, maar als `
          + 'checkpoint: uitlopen zonder tijd. Dat is wat je coach bedoelt met '
          + '"eerst de een, dan de ander".',
      };
    }
  }
  return { conflict: false, races: [], kop: null };
}

// ── Welke focus geldt nu ────────────────────────────────────────
//
// Haar keuze gaat voor. Staat die niet, dan volgt de focus uit de
// eerstvolgende doelrace — want dan is er ook geen conflict en is er
// niets te kiezen.
export function huidigeFocus({ races = [], currentDate = todayLocal() } = {}) {
  const gekozen = loadFocus();
  if (gekozen) {
    return { soort: gekozen, bron: 'keuze',
      waarom: `Jij koos ${SOORT[gekozen].label} als focus.` };
  }
  const eerste = races
    .filter(r => r && r.enabled !== false && r.type === 'TARGET'
      && r.date && r.date >= currentDate)
    .map(r => ({ ...r, soort: soortVan(r.distanceKm) }))
    .filter(r => r.soort)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  if (eerste) {
    return { soort: eerste.soort, bron: 'race',
      waarom: `Volgt uit je eerstvolgende doelrace: ${eerste.name}.` };
  }
  return { soort: null, bron: null,
    waarom: 'Geen doelrace, dus geen focus — en dat is prima. '
      + 'De basis is voor beide soorten dezelfde.' };
}
