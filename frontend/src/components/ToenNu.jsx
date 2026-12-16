// ── Toen & Nu op het scherm ─────────────────────────────────────
//
// Per signaal: wat het toen was, wat het nu is, hoeveel metingen daar
// onder liggen, en welke drempel gehaald moest worden. Dat laatste staat
// er omdat "stabiel" anders niet te onderscheiden is van "we hebben niet
// goed gekeken".
//
// De vensterkeuze (28 of 90 dagen) staat bovenaan en niet verstopt: het
// antwoord op "gaat het goed" hangt bij haar aantoonbaar af van hoe ver
// je terugkijkt: in de periode waarin het misging zag elke losse week er
// prima uit.
//
// Er staat nooit een oorzaak bij. Zie toennu.js voor waarom dat een
// ontwerpbesluit is en geen tekortkoming.

import React, { useMemo, useState } from 'react';
import { toenNu, STAAT } from '../toennu';

const KLEUR = {
  [STAAT.PROGRESSIE]: 'var(--sage)',
  [STAAT.STABIEL]: 'var(--sub)',
  [STAAT.MOGELIJK_VERMOEID]: 'var(--gold)',
  [STAAT.VERSLECHTEREND]: 'var(--alert)',
  [STAAT.ONVOLDOENDE]: 'var(--ghost)',
};

function getal(v, eenheid) {
  if (v == null || !Number.isFinite(v)) return '—';
  if (eenheid === 'min/km') {
    const m = Math.floor(v); const s = Math.round((v - m) * 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }
  if (eenheid === 'kg') return `${v.toFixed(1).replace('.', ',')}`;
  return String(Math.round(v));
}

export default function ToenNu({ currentDate, logs }) {
  const [dagen, setDagen] = useState(28);
  const t = useMemo(() => {
    try { return toenNu({ logs, currentDate, dagen }); }
    catch { return null; }
  }, [logs, currentDate, dagen]);

  if (!t) return null;

  return (
    <div data-toennu={t.staat} data-toennu-venster={dagen}>
      <div style={{ display: 'flex', gap: 6, marginBottom: 9 }}>
        {[28, 90].map(d => (
          <button key={d} type="button" data-toennu-knop={d}
            onClick={() => setDagen(d)}
            style={{ fontSize: 11, fontWeight: 700, padding: '4px 10px',
              borderRadius: 999, cursor: 'pointer',
              border: `1px solid ${dagen === d ? 'var(--ink)' : 'var(--border)'}`,
              background: dagen === d ? 'var(--ink)' : 'transparent',
              color: dagen === d ? '#F6F1E7' : 'var(--sub)' }}>
            {d} dagen
          </button>
        ))}
      </div>

      <div style={{ fontSize: 12.5, fontWeight: 800, color: KLEUR[t.staat] }}
        data-toennu-oordeel={t.staat}>
        {t.staat}
      </div>
      <div style={{ fontSize: 11, color: 'var(--ghost)', marginTop: 1 }}>
        {t.bruikbaar} van {t.signalen.length} signalen bruikbaar · laatste{' '}
        {dagen} dagen tegen de {dagen} daarvóór
      </div>

      {t.waarschuwing && (
        <div data-toennu-waarschuwing style={{ fontSize: 11, lineHeight: 1.5,
          marginTop: 8, padding: 9, borderRadius: 9,
          background: 'var(--alert-l)', color: 'var(--ink)' }}>
          {t.waarschuwing}
        </div>
      )}

      <div style={{ marginTop: 10 }}>
        {t.signalen.map(s => (
          <div key={s.id} data-toennu-signaal={s.id} data-toennu-staat={s.staat}
            style={{ display: 'flex', alignItems: 'baseline', gap: 8,
              padding: '7px 0', borderTop: '1px solid var(--border)' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 11.5, fontWeight: 700 }}>{s.label}</div>
              <div style={{ fontSize: 10, color: 'var(--ghost)', marginTop: 1 }}>
                {s.staat === STAAT.ONVOLDOENDE
                  ? `${s.nN || 0} nu, ${s.toenN || 0} toen — te weinig om te vergelijken`
                  : `${s.nN} metingen nu, ${s.toenN} toen · drempel `
                    + `${getal(s.drempel, s.eenheid)} ${s.eenheid}`}
              </div>
              {/* Het voorbehoud hoort bij het getal en niet onderaan de
                  kaart: wie alleen deze regel leest moet het meekrijgen.
                  Zie duurVoorbehoud in toennu.js voor waarom. */}
              {s.voorbehoud && (
                <div data-toennu-voorbehoud={s.id} style={{ fontSize: 10,
                  color: 'var(--sub)', marginTop: 3, lineHeight: 1.45 }}>
                  {s.voorbehoud}
                </div>
              )}
            </div>
            {s.staat !== STAAT.ONVOLDOENDE && (
              <div style={{ textAlign: 'right', flexShrink: 0,
                fontVariantNumeric: 'tabular-nums' }}>
                <div style={{ fontSize: 12.5, fontWeight: 800,
                  color: KLEUR[s.staat] }}>
                  {getal(s.toen, s.eenheid)} → {getal(s.nu, s.eenheid)}
                </div>
                <div style={{ fontSize: 10, color: 'var(--ghost)' }}>
                  {s.eenheid}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {t.omstandigheden.length > 0 && (
        <div data-toennu-omstandigheden style={{ marginTop: 9, paddingTop: 8,
          borderTop: '1px dashed var(--border)' }}>
          <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.4px',
            textTransform: 'uppercase', color: 'var(--ghost)' }}>
            in deze periode
          </div>
          <div style={{ fontSize: 11, color: 'var(--sub)', lineHeight: 1.5,
            marginTop: 2 }}>
            {t.omstandigheden.join(' · ')}
          </div>
          {/* Deze zin hoort erbij en mag niet weg. Zonder hem leest het
              rijtje hierboven vanzelf als de verklaring. */}
          <div style={{ fontSize: 10, color: 'var(--ghost)', lineHeight: 1.45,
            marginTop: 3 }}>
            Dit staat erbij om naar te kijken, niet als verklaring. Wat de
            verschuiving veroorzaakt, zegt deze meting niet.
          </div>
        </div>
      )}
    </div>
  );
}
