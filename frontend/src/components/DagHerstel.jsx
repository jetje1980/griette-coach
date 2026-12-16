// ── Je dag invullen, op Vandaag ─────────────────────────────────
//
// Slaap, energie en klachten stonden op Lijn, onder een subtabblad.
// Lijn gaat over de lange lijn: gewicht over maanden, foto's naast
// elkaar, trends. Haar dagelijkse invoer hoorde daar niet. Zij vroeg
// twee keer waar zij haar slaap kwijt kon en vond het niet.
//
// Nu staat het waar de dag staat. Dichtgeklapt is het één regel met wat
// er al ingevuld is; open zijn het vier vragen. Niet meer dan vier:
// elke extra vraag is een reden om het morgen over te slaan, en dan
// mist de veiligheidspoort juist de gegevens waarop hij draait.
//
// Wat hier níét staat: bloeddruk, body battery, maten, notities. Die
// vult zij niet dagelijks in en staan op Lijn. Eén plek per vraag.

import React, { useState } from 'react';
import { SYMPTOMS_LIST, OORZAAK_OPTS, SLAAPQ_OPTS, SCALE3_OPTS,
  SLEEP_H_OPTS, ingevuld } from '../dagvelden';

function Keuze({ label, children }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '0.4px',
        textTransform: 'uppercase', color: 'var(--ghost)', marginBottom: 5 }}>
        {label}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{children}</div>
    </div>
  );
}

export default function DagHerstel({ log, saveField, isFuture = false }) {
  const [open, setOpen] = useState(false);
  const regel = ingevuld(log);

  // Vooruit invullen kan niet: zij weet vanmiddag nog niet hoe zij
  // vannacht geslapen heeft.
  if (isFuture) return null;

  const klachten = SYMPTOMS_LIST.filter(s => log?.[s.id]);

  const toggleOorzaak = (id) => {
    const arr = log?.feeling_causes || [];
    const aan = arr.includes(id);
    let nieuw;
    if (aan) nieuw = arr.filter(x => x !== id);
    else if (id === 'geenidee') nieuw = ['geenidee'];
    else nieuw = [...arr.filter(x => x !== 'geenidee'), id];
    saveField('feeling_causes', nieuw);
  };

  return (
    <div data-dagherstel={open ? 'open' : 'dicht'}
      data-dagherstel-ingevuld={regel.length}>
      <button type="button" data-dagherstel-knop onClick={() => setOpen(o => !o)}
        style={{ width: '100%', textAlign: 'left', background: 'none',
          border: 'none', padding: 0, cursor: 'pointer', minHeight: 44,
          display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ fontSize: 12.5, fontWeight: 700, display: 'block' }}>
            Hoe gaat het vandaag?
          </span>
          <span style={{ fontSize: 11, color: 'var(--sub)', display: 'block',
            lineHeight: 1.4 }} data-dagherstel-regel>
            {regel.length ? regel.join(' · ') : 'slaap, energie en klachten'}
          </span>
        </span>
        <span style={{ fontSize: 12, color: 'var(--ghost)' }}>
          {open ? '−' : '+'}
        </span>
      </button>

      {open && (
        <div style={{ marginTop: 10 }} data-dagherstel-velden>
          <Keuze label="Hoeveel uur geslapen">
            {SLEEP_H_OPTS.map(h => (
              <button key={h} type="button" data-slaapuren={h}
                className={`os-toggle-chip ${log?.sleep_hours === h ? 'active green' : ''}`}
                onClick={() => saveField('sleep_hours',
                  log?.sleep_hours === h ? null : h)}
                style={{ fontSize: 13 }}>{String(h).replace('.', ',')}u</button>
            ))}
          </Keuze>

          <Keuze label="Hoe sliep je">
            {SLAAPQ_OPTS.map(o => (
              <button key={o.v} type="button" data-slaapkwaliteit={o.v}
                className={`os-toggle-chip ${log?.sleep_quality === o.v ? 'active green' : ''}`}
                onClick={() => saveField('sleep_quality',
                  log?.sleep_quality === o.v ? null : o.v)}
                style={{ fontSize: 13 }}>{o.label}</button>
            ))}
          </Keuze>

          <Keuze label="Energie">
            {SCALE3_OPTS.map(o => (
              <button key={o.v} type="button" data-energie={o.v}
                className={`os-toggle-chip ${log?.energy === o.v ? 'active green' : ''}`}
                onClick={() => saveField('energy', log?.energy === o.v ? null : o.v)}
                style={{ fontSize: 13 }}>{o.label}</button>
            ))}
          </Keuze>

          <Keuze label="Klachten vandaag">
            {SYMPTOMS_LIST.map(s => (
              <button key={s.id} type="button" data-klacht={s.id}
                className={`os-toggle-chip ${log?.[s.id] ? 'active' : ''}`}
                onClick={() => saveField(s.id, !log?.[s.id])}
                style={{ fontSize: 13 }}>{s.label}</button>
            ))}
          </Keuze>

          {/* De oorzaakvraag komt pas als er iets te verklaren is. Hem
              altijd tonen maakt van een goede dag een vragenlijst, en
              zonder klacht is er ook niets om aan toe te schrijven. */}
          {klachten.length > 0 && (
            <Keuze label="Waar komt dit volgens jou vandaan?">
              {OORZAAK_OPTS.map(o => (
                <button key={o.id} type="button" data-dagoorzaak={o.id}
                  className={`os-toggle-chip ${(log?.feeling_causes || []).includes(o.id) ? 'active' : ''}`}
                  onClick={() => toggleOorzaak(o.id)}
                  style={{ fontSize: 13 }}>{o.label}</button>
              ))}
            </Keuze>
          )}

          <div style={{ fontSize: 10.5, color: 'var(--ghost)', lineHeight: 1.5 }}>
            Dit telt mee in je veiligheidspoort. Niets invullen mag ook —
            dan rekent hij met wat hij wél weet.
          </div>
        </div>
      )}
    </div>
  );
}
