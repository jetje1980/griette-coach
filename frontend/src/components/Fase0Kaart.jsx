// ── Fase 0 op het scherm: drie tikken ───────────────────────────
//
// De vraag die alle planning van vandaag als aanname heeft: is er
// capaciteit die verkeerd verdeeld wordt, of is er geen capaciteit. Zie
// fase0.js voor waarom precies deze drie velden en geen vijftien.
//
// Twee dingen die dit scherm bewust níet doet:
//
//   Het toont geen achterstand. Geen "7 van de 28", geen percentage,
//   geen rood vakje voor een dag die je oversloeg. Zij heeft chronisch
//   schuldgevoel en verzandt daarin, en een teller die zegt hoeveel je
//   mist is precies de motor daarvan. De teller loopt op.
//
//   Het zegt niets over verbanden tot er tien gekoppelde dagen zijn.
//   Eerder deze week bouwde ik een lijn door haar hartslagblokken die
//   vijf slagen verschil voorspelde over vijfenzeventig seconden per
//   kilometer, en een argument op een streak van "48 van 48" die in
//   werkelijkheid 15 van 48 was. Allebei had ik niet mogen uitspreken.

import React, { useState, useEffect } from 'react';
import { VELDEN, ALLEEN_OPTIES, AFSPRAAK_OPTIES, fase0Dag, energieBeeld, watVragen }
  from '../fase0';

function Knoppen({ opties, waarde, onKies, breed = false }) {
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {opties.map(o => {
        const aan = waarde === o.waarde;
        return (
          <button key={String(o.waarde)} type="button"
            data-fase0-keuze={String(o.waarde)} data-aan={aan ? '1' : '0'}
            onClick={() => onKies(o.waarde)}
            style={{
              flex: breed ? 1 : 'none',
              background: aan ? 'var(--sage)' : 'var(--wash)',
              color: aan ? '#fff' : 'var(--ink)',
              border: `1px solid ${aan ? 'var(--sage)' : 'var(--border)'}`,
              borderRadius: 7, padding: '7px 12px', fontSize: 12,
              fontWeight: aan ? 800 : 600, cursor: 'pointer',
            }}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export default function Fase0Kaart({ log, logs = {}, saveField, currentDate }) {
  const dag = fase0Dag(currentDate, logs);
  const [batterij, setBatterij] = useState('');
  const [bezig, setBezig] = useState(null);

  useEffect(() => {
    setBatterij(dag.batterij != null ? String(dag.batterij) : '');
  }, [currentDate, dag.batterij]);

  async function zet(veld, waarde) {
    setBezig(veld);
    try { await saveField(veld, waarde); } finally { setBezig(null); }
  }

  async function bewaarBatterij() {
    const v = parseInt(batterij, 10);
    if (Number.isNaN(v) || v < 0 || v > 100) return;
    await zet(VELDEN.BATTERIJ, v);
  }

  const beeld = energieBeeld({ currentDate, logs });
  const hint = ALLEEN_OPTIES.find(o => o.waarde === dag.alleen)?.hint;

  // ── De kaart verandert van vorm met het uur ───────────────────
  //
  // Zij koos gesplitst, met een hele kleine avondtik. 's Avonds staat ze
  // rond de tien van de honderd; dan is één getal het maximum. Zie
  // watVragen() in fase0.js.
  const nuDatum = new Date();
  const p = n => String(n).padStart(2, '0');
  const vandaagStr = `${nuDatum.getFullYear()}-${p(nuDatum.getMonth() + 1)}-${p(nuDatum.getDate())}`;
  const vragen = watVragen({ dag, isVandaag: currentDate === vandaagStr });

  return (
    <div className="os-card" style={{ marginBottom: 12 }} data-fase0>
      <div className="card-header">
        <div className="card-accent" style={{ background: 'var(--clay)' }} />
        <div className="card-title">Waar gaat je energie heen</div>
      </div>
      <div className="card-body" data-fase0-vorm={vragen.vorm}>

        {vragen.vorm === 'alleen-avond' ? (
          <>
            <div style={{ fontSize: 11.5, color: 'var(--sub)', lineHeight: 1.5,
              marginBottom: 8 }}>
              Eén ding nog: hoeveel batterij had je over vandaag?
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="number" inputMode="numeric" min="0" max="100"
                value={batterij} onChange={e => setBatterij(e.target.value)}
                onBlur={bewaarBatterij} data-fase0-batterij
                placeholder="0–100" autoComplete="off"
                style={{ width: 110, padding: '11px 14px', fontSize: 20,
                  fontWeight: 800, textAlign: 'center',
                  border: '1px solid var(--border)', borderRadius: 9 }} />
              <span style={{ fontSize: 11, color: 'var(--ghost)' }}>
                {dag.batterij != null ? `✓ ${dag.batterij} bewaard` : 'van de 100'}
                {bezig ? ' · opslaan…' : ''}
              </span>
            </div>
            <div style={{ fontSize: 10, color: 'var(--ghost)', marginTop: 6 }}>
              Vanochtend stond er al: {ALLEEN_OPTIES.find(o => o.waarde === dag.alleen)?.label}
              {dag.afspraken != null
                ? `, ${AFSPRAAK_OPTIES.find(o => o.waarde === dag.afspraken)?.label} afspraken`
                : ''}.
            </div>
          </>
        ) : (<>

        <div style={{ fontSize: 11, color: 'var(--sub)', lineHeight: 1.5,
          marginBottom: 10 }}>
          Vier weken, drie dingen per dag. Geen plan, geen doelen — alleen de
          vraag of er energie is die verkeerd verdeeld wordt, of dat er geen
          energie is.
        </div>

        <div style={{ fontSize: 9.5, color: 'var(--ghost)', fontWeight: 700,
          textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: 4 }}>
          Was je vandaag alleen?
        </div>
        <Knoppen opties={ALLEEN_OPTIES} waarde={dag.alleen} breed
          onKies={v => zet(VELDEN.ALLEEN, v)} />
        {hint && (
          <div style={{ fontSize: 10, color: 'var(--ghost)', marginTop: 4 }}>{hint}</div>
        )}

        <div style={{ fontSize: 9.5, color: 'var(--ghost)', fontWeight: 700,
          textTransform: 'uppercase', letterSpacing: '0.4px',
          margin: '12px 0 4px' }}>
          Afspraken mét mensen
        </div>
        <Knoppen opties={AFSPRAAK_OPTIES} waarde={dag.afspraken} breed
          onKies={v => zet(VELDEN.AFSPRAKEN, v)} />

        {/* Overdag geen batterijveld: dat getal bestaat dan nog niet, en
            een leeg vak dat je niet kunt invullen leest als een gemiste
            taak. */}
        {vragen.avond && (<>
        <div style={{ fontSize: 9.5, color: 'var(--ghost)', fontWeight: 700,
          textTransform: 'uppercase', letterSpacing: '0.4px',
          margin: '12px 0 4px' }}>
          Batterij aan het eind van de dag
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="number" inputMode="numeric" min="0" max="100"
            value={batterij} onChange={e => setBatterij(e.target.value)}
            onBlur={bewaarBatterij} data-fase0-batterij
            placeholder="0–100"
            style={{ width: 90, padding: '7px 10px', fontSize: 13,
              border: '1px solid var(--border)', borderRadius: 7 }} />
          <span style={{ fontSize: 10.5, color: 'var(--ghost)' }}>
            {dag.batterij != null
              ? `staat op ${dag.batterij}`
              : 'hoeveel had je nog over'}
            {bezig ? ' · opslaan…' : ''}
          </span>
        </div>

        </>)}
        </>)}

        {/* ── De teller loopt op ──────────────────────────────────
            Niet "x van de 28". Wat er staat, staat er. */}
        <div style={{ marginTop: 12, paddingTop: 8,
          borderTop: '1px solid var(--border)' }} data-fase0-voortgang={beeld.gemeten}>
          <div style={{ fontSize: 11, lineHeight: 1.5 }}>{beeld.kop}</div>
          {beeld.known && (
            <>
              <table style={{ width: '100%', borderCollapse: 'collapse',
                fontSize: 11, marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>
                <tbody>
                  {beeld.groepen.map(g => (
                    <tr key={g.waarde} data-fase0-groep={g.waarde}>
                      <td style={{ padding: '3px 8px 3px 0' }}>{g.label}</td>
                      <td style={{ padding: '3px 8px 3px 0', textAlign: 'right',
                        color: 'var(--ghost)' }}>{g.n}×</td>
                      <td style={{ padding: '3px 0', textAlign: 'right',
                        fontWeight: 800 }}>{g.batterij}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>

      </div>
    </div>
  );
}
