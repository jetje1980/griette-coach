// ── Welke dag kijk ik aan? ──────────────────────────────────────
//
// Dit stond onderaan Vandaag. Niet een beetje onderaan: ná het beeld,
// ná je ritme, ná het voorstel, ná de fotoinvoer — helemaal onderaan,
// samen met de pijltjes om van dag te wisselen. Je moest langs het hele
// scherm scrollen om te zien welke dag je bekeek, en nog verder om
// gisteren alsnog in te vullen.
//
// Een datum is geen voetnoot. Hij hoort op de plek waar je kijkt
// voordat je iets anders leest, en de pijltjes horen daarbij.
import React from 'react';
import { todayLocal, addDays } from '../datetime';

const DAGEN = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag',
  'vrijdag', 'zaterdag'];
const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli',
  'augustus', 'september', 'oktober', 'november', 'december'];

export default function DagKop({ currentDate = todayLocal(), shiftDay = null,
  maxFuture = null }) {
  const d = new Date(`${currentDate}T12:00:00`);
  const isVandaag = currentDate === todayLocal();
  const grens = maxFuture || addDays(todayLocal(), 7);

  return (
    <div data-dagkop={currentDate}
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: 8, padding: '10px 2px 6px' }}>
      <div style={{ minWidth: 0 }}>
        <div className="os-eyebrow">{DAGEN[d.getDay()]}</div>
        <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1,
          fontFamily: 'var(--font-serif)' }}>
          {d.getDate()} {MAANDEN[d.getMonth()]}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
        <button type="button" onClick={() => shiftDay?.(-1)} data-kop-terug
          aria-label="een dag terug"
          style={{ minHeight: 44, minWidth: 44, borderRadius: 10, fontSize: 16,
            border: '1px solid var(--border)', background: 'transparent',
            color: 'inherit' }}>‹</button>
        {!isVandaag && (
          <button type="button" onClick={() => shiftDay?.(0)} data-kop-vandaag
            style={{ minHeight: 44, padding: '0 12px', borderRadius: 10, fontSize: 12,
              fontWeight: 700, border: '1px solid var(--sage)',
              background: 'transparent', color: 'var(--sage)' }}>vandaag</button>
        )}
        <button type="button" onClick={() => shiftDay?.(1)} data-kop-vooruit
          disabled={currentDate >= grens} aria-label="een dag vooruit"
          style={{ minHeight: 44, minWidth: 44, borderRadius: 10, fontSize: 16,
            border: '1px solid var(--border)', background: 'transparent',
            color: 'inherit', opacity: currentDate >= grens ? 0.35 : 1 }}>›</button>
      </div>
    </div>
  );
}
