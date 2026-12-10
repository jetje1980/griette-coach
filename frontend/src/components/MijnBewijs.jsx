// ── Mijn Bewijs op het scherm ───────────────────────────────────
//
// Afgeleide mijlpalen uit haar eigen trainingsgegevens, plus wat zij er
// zelf bij zet. Elk item draagt zichtbaar waar het vandaan komt.
//
// WAAROM DE SOORT ZICHTBAAR IS
//
// "Opnieuw begonnen" en "verstandig bijgesteld" zien er anders uit dan
// "prestatie", en dat is het punt. Als een hervatting hetzelfde oogt als
// een persoonlijk record, leest de verzameling alsnog als een ranglijst —
// en dan telt alleen het harde werk weer mee.
//
// WAT ER NIET STAAT
//
// Geen confetti, geen badges, geen niveaus. Zij heeft daar expliciet om
// gevraagd, en het past bij wat deze verzameling is: een geheugen, geen
// spel.

import React, { useMemo, useState } from 'react';
import { bewijs, voegEigenToe, verwijderEigen, SOORT, SOORTLABEL } from '../bewijs';
import { todayLocal } from '../datetime';

const KLEUR = {
  [SOORT.PRESTATIE]: 'var(--gold)',
  [SOORT.CONSISTENTIE]: 'var(--sage)',
  [SOORT.HERVATTING]: 'var(--clay)',
  [SOORT.AANPASSING]: 'var(--sub)',
  [SOORT.EIGEN]: 'var(--ink)',
};

export default function MijnBewijs({ currentDate, logs }) {
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState(false);
  const [datum, setDatum] = useState(currentDate || todayLocal());
  const [titel, setTitel] = useState('');

  const b = useMemo(() => {
    try { return bewijs({ currentDate, logs }); }
    catch { return { items: [], aantal: 0 }; }
  }, [currentDate, logs, tick]);

  return (
    <div data-mijnbewijs={b.aantal}>
      {b.items.length === 0 && (
        <div style={{ fontSize: 11.5, color: 'var(--sub)', lineHeight: 1.5 }}>
          Nog geen mijlpalen uit je gegevens. Ze verschijnen vanzelf zodra er
          genoeg trainingen staan om iets mee te vergelijken — en je kunt er
          zelf altijd eentje bij zetten.
        </div>
      )}

      {b.items.map(x => (
        <div key={x.id} data-bewijs={x.soort} data-bewijs-datum={x.datum}
          style={{ display: 'flex', gap: 9, padding: '8px 0',
            borderBottom: '1px solid var(--border)' }}>
          <div style={{ width: 3, borderRadius: 2, flexShrink: 0,
            background: KLEUR[x.soort] || 'var(--border)' }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 9, fontWeight: 800, letterSpacing: '0.4px',
              textTransform: 'uppercase', color: KLEUR[x.soort] }}>
              {SOORTLABEL[x.soort]}
            </div>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 1 }}>
              {x.titel}
            </div>
            {x.tekst && (
              <div style={{ fontSize: 11, color: 'var(--sub)', lineHeight: 1.45,
                marginTop: 2 }}>{x.tekst}</div>
            )}
            <div style={{ fontSize: 9.5, color: 'var(--ghost)', marginTop: 3 }}
              data-bewijs-bron>{x.datum} · {x.bewijs}</div>
          </div>
          {x.soort === SOORT.EIGEN && (
            <button type="button" data-bewijs-weg
              onClick={() => { verwijderEigen(x.id); setTick(t => t + 1); }}
              style={{ background: 'none', border: 'none', color: 'var(--ghost)',
                fontSize: 14, cursor: 'pointer', padding: '0 2px' }}
              aria-label="verwijderen">×</button>
          )}
        </div>
      ))}

      {!open ? (
        <button type="button" data-bewijs-toevoegen onClick={() => setOpen(true)}
          style={{ marginTop: 9, fontSize: 11, fontWeight: 700,
            color: 'var(--sage)', background: 'none', border: 'none',
            padding: 0, cursor: 'pointer' }}>
          + zelf een herinnering toevoegen
        </button>
      ) : (
        <div style={{ marginTop: 9, display: 'flex', flexDirection: 'column',
          gap: 6 }} data-bewijs-formulier>
          <input type="date" value={datum} onChange={e => setDatum(e.target.value)}
            style={{ fontSize: 12, padding: '6px 8px', borderRadius: 7,
              border: '1px solid var(--border)', background: 'var(--card)' }} />
          <input type="text" value={titel} placeholder="Wat wil je onthouden?"
            onChange={e => setTitel(e.target.value)}
            style={{ fontSize: 12, padding: '6px 8px', borderRadius: 7,
              border: '1px solid var(--border)', background: 'var(--card)' }} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" data-bewijs-bewaar disabled={!titel.trim()}
              onClick={() => {
                voegEigenToe({ datum, titel: titel.trim() });
                setTitel(''); setOpen(false); setTick(t => t + 1);
              }}
              style={{ fontSize: 11, fontWeight: 700, padding: '6px 12px',
                borderRadius: 7, border: 'none', background: 'var(--sage)',
                color: '#F6F1E7', cursor: titel.trim() ? 'pointer' : 'default',
                opacity: titel.trim() ? 1 : 0.5 }}>bewaren</button>
            <button type="button" onClick={() => { setOpen(false); setTitel(''); }}
              style={{ fontSize: 11, padding: '6px 10px', borderRadius: 7,
                border: '1px solid var(--border)', background: 'transparent',
                color: 'var(--sub)', cursor: 'pointer' }}>annuleren</button>
          </div>
        </div>
      )}
    </div>
  );
}
