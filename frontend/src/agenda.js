// ── Afspraken die om een training heen staan ────────────────────
//
// Zij meldde: donderdag om 13:00 een massage. Dat is geen trainingsregel
// maar een feit van die ene dag, en het verandert wel wat er die dag
// verstandig is. Twee manieren om dat te verwerken zijn beide verkeerd:
// het negeren (dan staat er een plan dat niet bij haar dag past), of het
// in de code zetten als "donderdag massage" (dan staat er volgende week
// nog een massage die er niet is).
//
// Dus staat het hier als gegeven, naast haar trainingen, met een datum.
// Ze kan er zelf dingen bij zetten, en het plan leest het.

export const AGENDA_KEY = 'gc_agenda';

// Wat een afspraak betekent voor de training van die dag. Niet elke
// afspraak doet iets; deze soorten wel.
export const AFSPRAAK = {
  MASSAGE: {
    id: 'massage',
    label: 'Massage',
    // Een massage is geen rust. Stevig weefselwerk geeft dezelfde soort
    // napijn als een krachttraining, en dat venster is één tot twee dagen.
    // Twee dagen voor een race valt dat precies op de racedag.
    voorNa: 'na',
    // ── Twee soorten advies, en maar één hing aan de loop ─────
    //
    // "Loop ervóór" geldt alleen op een dag dat ze loopt. De waarschuwing
    // over diep weefselwerk zo kort voor een wedstrijd geldt altijd: die
    // napijn duurt één tot twee dagen en valt dan op de racedag, of ze die
    // dag zelf loopt of niet. Ik had ze samen achter één voorwaarde gezet,
    // en toen verdween de belangrijkste helft op een rustdag.
    hoe: ({ dagenTotRace, heeftLoop }) => [
      heeftLoop
        ? 'Loop vóór de massage, niet erna — een massage laat je benen los en slap '
          + 'aanvoelen, en daarop ijk je niets.'
        : null,
      dagenTotRace != null && dagenTotRace <= 3
        ? `Zeg er bij dat je over ${dagenTotRace} dag${dagenTotRace === 1 ? '' : 'en'} `
          + 'een wedstrijd loopt en dat je licht wilt: uitstrijken en losmaken, geen '
          + 'diep triggerpointwerk. Diep werk geeft napijn die één tot twee dagen '
          + 'duurt, en dat valt dan op je racedag.'
        : null,
    ].filter(Boolean).join(' ') || null,
  },
  OVERIG: { id: 'overig', label: 'Afspraak', voorNa: null, hoe: () => null },
};

export function loadAgenda() {
  try {
    const lijst = JSON.parse(localStorage.getItem(AGENDA_KEY) || '[]');
    return Array.isArray(lijst) ? lijst.filter(a => a?.date) : [];
  } catch { return []; }
}

export function saveAgenda(lijst) {
  const net = (Array.isArray(lijst) ? lijst : [])
    .filter(a => a?.date)
    .map(a => ({
      date: String(a.date),
      tijd: a.tijd ? String(a.tijd) : null,
      wat: a.wat ? String(a.wat) : null,
      soort: a.soort === 'massage' ? 'massage' : 'overig',
    }))
    .sort((a, b) => (a.date + (a.tijd || '')).localeCompare(b.date + (b.tijd || '')));
  localStorage.setItem(AGENDA_KEY, JSON.stringify(net));
  return net;
}

export function afsprakenOp(datum, lijst = null) {
  return (lijst || loadAgenda()).filter(a => a.date === datum);
}

// Wat er op deze dag rond de afspraak geregeld moet worden. Geeft null
// als er niets te regelen is, zodat de kaart leeg blijft in plaats van
// een regel te tonen die niets zegt.
export function agendaHoe({ datum, dagenTotRace = null, lijst = null, heeftLoop = false }) {
  const op = afsprakenOp(datum, lijst);
  if (!op.length) return null;

  const regels = op.map(a => {
    const soort = a.soort === 'massage' ? AFSPRAAK.MASSAGE : AFSPRAAK.OVERIG;
    const naam = a.wat || soort.label;
    const tijd = a.tijd ? ` om ${a.tijd}` : '';
    const hoe = soort.hoe({ dagenTotRace, heeftLoop });
    return { naam, tijd: a.tijd || null, soort: soort.id, regel: `${naam}${tijd}.`, hoe };
  });

  return {
    afspraken: regels,
    // Eén regel voor bovenaan de dagkaart.
    kop: regels.map(r => r.regel).join(' '),
    hoe: regels.map(r => r.hoe).filter(Boolean).join(' ') || null,
  };
}
