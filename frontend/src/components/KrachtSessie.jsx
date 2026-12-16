// ── De krachtsessie, om echt te doen ────────────────────────────
//
// Zij vroeg: niet een kalenderkaart met het woord 'krachttraining',
// maar een sessie die je kunt uitvoeren. Dit is dat scherm.
//
// Drie dingen zijn hier bewust zo:
//
// Overslaan kost niets. Geen rood kruis, geen "je hebt 1 gemist", geen
// inhaalvoorstel. Een overgeslagen oefening vraagt alleen waaróm, en
// dat antwoord is optioneel.
//
// De timer start nooit vanzelf en staat nooit op een getal uit de
// bron. Alleen een expliciet aantal seconden in het startvoorstel
// wordt een timer; "60min" uit een oude WhatsApp wordt dat nooit.
//
// Een ontbrekende of kapotte instructielink blokkeert niets. De
// techniektekst staat op de kaart zelf, letterlijk uit de bronsessie,
// met de datum erbij.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { stelSessieVoor, extraOefeningen, logSessie, progressieVan,
  veiligheidspoort, POORT } from '../kracht';
import { todayLocal } from '../datetime';

const RPE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function Timer({ sec, onKlaar }) {
  const [over, setOver] = useState(sec);
  const [loopt, setLoopt] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!loopt) return undefined;
    ref.current = setInterval(() => {
      setOver(v => {
        if (v <= 1) { clearInterval(ref.current); setLoopt(false); onKlaar?.(); return 0; }
        return v - 1;
      });
    }, 1000);
    return () => clearInterval(ref.current);
  }, [loopt, onKlaar]);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}
      data-kracht-timer>
      <button type="button" onClick={() => setLoopt(l => !l)}
        style={{ minHeight: 40, minWidth: 76, borderRadius: 8, fontSize: 12,
          fontWeight: 700, border: '1px solid var(--border)',
          background: loopt ? 'var(--gold)' : 'transparent', color: 'inherit' }}>
        {loopt ? 'pauze' : 'start'}
      </button>
      <span style={{ fontSize: 18, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
        {over}s
      </span>
      <button type="button" onClick={() => { setLoopt(false); setOver(sec); }}
        style={{ minHeight: 40, borderRadius: 8, fontSize: 11, padding: '0 10px',
          border: '1px solid var(--border)', background: 'transparent', color: 'var(--sub)' }}>
        opnieuw
      </button>
    </div>
  );
}

function Oefening({ o, index, waarde, onWijzig }) {
  const [open, setOpen] = useState(false);
  const pr = useMemo(() => progressieVan(o.id), [o.id]);
  const gedaan = waarde.completed;
  const over = waarde.overgeslagen;

  return (
    <div className="os-card" data-kracht-oefening={o.id}
      style={{ marginBottom: 8, opacity: over ? 0.6 : 1,
        borderLeft: `3px solid ${gedaan ? 'var(--gold)' : 'var(--border)'}` }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontSize: 11, color: 'var(--ghost)', width: 14 }}>{index + 1}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 800 }}>{o.naam}</div>
          <div style={{ fontSize: 11, color: 'var(--gold)' }}>
            {o.dose || 'geen startvoorstel in de bron — vul zelf in'}
          </div>
        </div>
        <button type="button" onClick={() => onWijzig({ completed: !gedaan,
          overgeslagen: false })}
          data-kracht-af
          style={{ minHeight: 40, minWidth: 44, borderRadius: 8, fontSize: 16,
            border: '1px solid var(--border)', color: 'inherit',
            background: gedaan ? 'var(--gold)' : 'transparent' }}>
          {gedaan ? '✓' : '○'}
        </button>
      </div>

      {o.timerSec && !over && <Timer sec={o.timerSec} />}

      <button type="button" onClick={() => setOpen(v => !v)} data-kracht-meer
        style={{ marginTop: 6, minHeight: 36, fontSize: 11, border: 'none',
          background: 'transparent', color: 'var(--sub)', padding: 0 }}>
        {open ? 'minder' : 'techniek, historie en invullen'}
      </button>

      {open && (
        <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed var(--border)' }}>
          {o.techniek && (
            <div style={{ fontSize: 11, lineHeight: 1.5 }} data-kracht-techniek>
              {o.techniek}
              <div style={{ fontSize: 10, color: 'var(--ghost)' }}>
                Letterlijk uit je sessie van {o.techniekDatum}
                {o.vindplaatsen ? ` · ${o.vindplaatsen}× in je historie` : ''}
              </div>
            </div>
          )}
          {o.letOp && (
            <div style={{ fontSize: 10.5, color: 'var(--rust)', marginTop: 4 }}>
              {o.letOp}
            </div>
          )}
          {o.historisch && (
            <div style={{ fontSize: 10.5, color: 'var(--sub)', marginTop: 4 }}
              data-kracht-historisch>
              Vroeger: {o.historisch}. Dat is waar je stond, niet waar je nu begint.
            </div>
          )}
          {o.ambigu?.length > 0 && (
            <div style={{ fontSize: 10.5, color: 'var(--clay)', marginTop: 4 }}
              data-kracht-ambigu>
              In de bron staat hier “{o.ambigu[0].tekst}” ({o.ambigu[0].datum}), terwijl
              dezelfde oefening elders in seconden staat. Daarom geen timer; kies zelf.
            </div>
          )}
          {o.materiaal?.length > 0 && (
            <div style={{ fontSize: 10.5, color: 'var(--sub)', marginTop: 4 }}>
              Nodig: {o.materiaal.join(', ')}
            </div>
          )}
          {o.links?.length > 0 && (
            <div style={{ fontSize: 10.5, marginTop: 4 }}>
              {o.links.map((u, i) => (
                <a key={i} href={u} target="_blank" rel="noreferrer"
                  style={{ color: 'var(--sub)', marginRight: 8 }} data-kracht-link>
                  instructie {i + 1} ↗
                </a>
              ))}
              <div style={{ fontSize: 9.5, color: 'var(--ghost)' }}>
                Oude links uit je sessies. Niet gecontroleerd; werkt hij niet, dan
                staat de techniek hierboven.
              </div>
            </div>
          )}
          {pr.bekend && (
            <div style={{ fontSize: 10.5, color: 'var(--sub)', marginTop: 4 }}
              data-kracht-progressie>
              Jij deed deze {pr.keer}× sinds {pr.eerste}. Laatst ({pr.laatste}):
              {' '}{pr.laatsteSec ? `${pr.laatsteSec} sec` : ''}
              {pr.laatsteReps ? `${pr.laatsteReps} herhalingen` : ''}
              {pr.laatsteGewicht ? ` · ${pr.laatsteGewicht} kg` : ''}
              {!pr.laatsteSec && !pr.laatsteReps && !pr.laatsteGewicht
                ? ` ${pr.laatsteDose || 'afgevinkt'}` : ''}
            </div>
          )}

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            {[['sets', 'sets'], ['reps', 'herh.'], ['sec', 'sec'], ['gewicht', 'kg']]
              .map(([veld, label]) => (
                <label key={veld} style={{ fontSize: 10, color: 'var(--sub)' }}>
                  {label}<br />
                  <input type="number" inputMode="numeric"
                    data-kracht-veld={veld}
                    value={waarde[veld] ?? ''}
                    onChange={e => onWijzig({ [veld]: e.target.value === ''
                      ? null : Number(e.target.value) })}
                    style={{ width: 54, minHeight: 40, fontSize: 13,
                      borderRadius: 6, border: '1px solid var(--border)',
                      background: 'transparent', color: 'inherit', padding: '0 6px' }} />
                </label>
              ))}
          </div>
          <input type="text" placeholder="klacht of opmerking (mag leeg)"
            data-kracht-klacht value={waarde.klacht ?? ''}
            onChange={e => onWijzig({ klacht: e.target.value || null })}
            style={{ width: '100%', minHeight: 40, marginTop: 8, fontSize: 12,
              borderRadius: 6, border: '1px solid var(--border)',
              background: 'transparent', color: 'inherit', padding: '0 8px' }} />

          <button type="button" data-kracht-over
            onClick={() => onWijzig({ overgeslagen: !over, completed: false })}
            style={{ marginTop: 8, minHeight: 40, fontSize: 11, padding: '0 10px',
              borderRadius: 8, border: '1px solid var(--border)',
              background: 'transparent', color: 'var(--sub)' }}>
            {over ? 'toch doen' : 'overslaan'}
          </button>
          {over && (
            <input type="text" placeholder="waarom overgeslagen? (mag leeg)"
              data-kracht-reden value={waarde.reden ?? ''}
              onChange={e => onWijzig({ reden: e.target.value || null })}
              style={{ width: '100%', minHeight: 40, marginTop: 6, fontSize: 12,
                borderRadius: 6, border: '1px solid var(--border)',
                background: 'transparent', color: 'inherit', padding: '0 8px' }} />
          )}
        </div>
      )}
    </div>
  );
}

export default function KrachtSessie({ datum = todayLocal(), titel = null,
  onKlaar = null }) {
  const voorstel = useMemo(() => stelSessieVoor({ datum, titel }), [datum, titel]);
  const extra = useMemo(() => extraOefeningen(), []);
  const poort = useMemo(() => veiligheidspoort({ datum }), [datum]);
  const [rijen, setRijen] = useState(() =>
    (voorstel?.oefeningen || []).map(o => ({ ...o })));
  const [toegevoegd, setToegevoegd] = useState([]);
  const [rpe, setRpe] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [klachten, setKlachten] = useState('');
  const [bewaard, setBewaard] = useState(null);

  if (!voorstel) return null;
  const alles = [...rijen, ...toegevoegd];
  const gedaan = alles.filter(o => o.completed).length;

  const wijzig = (id, patch) => {
    setRijen(rs => rs.map(r => (r.id === id ? { ...r, ...patch } : r)));
    setToegevoegd(rs => rs.map(r => (r.id === id ? { ...r, ...patch } : r)));
  };

  const bewaar = (gestopt) => {
    const rij = logSessie({
      datum, blok: voorstel.blok, sessie: voorstel.sessie,
      oefeningen: alles, rpe, feedback, klachten: klachten || null, gestopt,
      voorstel: { oefeningen: voorstel.oefeningen.map(o => ({ id: o.id, dose: o.dose })) },
    });
    setBewaard(rij);
    onKlaar?.(rij);
  };

  return (
    <div data-kracht-sessie={voorstel.blok}>
      <div className="os-card" style={{ marginBottom: 8 }}>
        <div style={{ fontSize: 9.5, fontWeight: 700, color: 'var(--muted)',
          textTransform: 'uppercase', letterSpacing: '0.4px' }}>
          Blok {voorstel.blok} · {voorstel.blokTitel}
        </div>
        <div style={{ fontSize: 10.5, color: 'var(--rust)', lineHeight: 1.45,
          marginTop: 3 }} data-kracht-herkomst>
          Uit je eigen oefeningen bij Cathelijne, niet uit Science2Move. Een
          voorstel, geen voorschrift — kies wat vandaag past.
        </div>
        {/* De veiligheidspoort. Die staat vóór de oefeningen en niet
            eronder: als er een klacht is, hoort dat het eerste te zijn
            wat zij leest, niet iets wat na het afvinken verschijnt. */}
        <div style={{ fontSize: 10.5, lineHeight: 1.45, marginTop: 6,
          color: poort.mag ? 'var(--sub)' : 'var(--clay)' }} data-kracht-poort={poort.poort}>
          {poort.poort === POORT.ONBEKEND ? poort.advies
            : poort.mag ? poort.advies
              : `Geen opbouw nu — ${poort.redenen[0]?.wat} (${poort.redenen[0]?.wanneer}). `
                + poort.advies}
        </div>
      </div>

      {alles.map((o, i) => (
        <Oefening key={o.id} o={o} index={i} waarde={o}
          onWijzig={patch => wijzig(o.id, patch)} />
      ))}

      {voorstel.optioneel.length > 0 && (
        <details style={{ marginBottom: 8 }} data-kracht-optioneel>
          <summary style={{ fontSize: 11, color: 'var(--sub)', minHeight: 36 }}>
            Nog {voorstel.optioneel.length} oefening(en) uit dit blok
          </summary>
          {voorstel.optioneel.filter(o => !toegevoegd.some(t => t.id === o.id))
            .map(o => (
              <button key={o.id} type="button" data-kracht-erbij={o.id}
                onClick={() => setToegevoegd(t => [...t, { ...o }])}
                style={{ display: 'block', width: '100%', textAlign: 'left',
                  minHeight: 40, fontSize: 12, marginTop: 4, borderRadius: 8,
                  border: '1px solid var(--border)', background: 'transparent',
                  color: 'inherit', padding: '0 10px' }}>
                + {o.naam}
              </button>
            ))}
        </details>
      )}

      {extra.later.length > 0 && (
        <details style={{ marginBottom: 8 }} data-kracht-later>
          <summary style={{ fontSize: 11, color: 'var(--ghost)', minHeight: 36 }}>
            Zwaardere varianten uit je historie ({extra.later.length})
          </summary>
          <div style={{ fontSize: 10.5, color: 'var(--rust)', padding: '4px 0' }}>
            Deze horen niet bij de start. Alleen als je belastbaarheid dat toelaat,
            en dan met opzet en niet omdat de app ze voorstelt.
          </div>
          {extra.later.map(o => (
            <div key={o.id} style={{ fontSize: 11, padding: '2px 0' }}>· {o.naam}</div>
          ))}
        </details>
      )}

      <div className="os-card">
        <div style={{ fontSize: 11, fontWeight: 700 }}>
          Hoe ging het? ({gedaan} van {alles.length} gedaan)
        </div>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6 }}>
          {RPE.map(n => (
            <button key={n} type="button" data-kracht-rpe={n}
              onClick={() => setRpe(n)}
              style={{ minHeight: 40, minWidth: 30, borderRadius: 8, fontSize: 12,
                border: '1px solid var(--border)', color: 'inherit',
                background: rpe === n ? 'var(--gold)' : 'transparent' }}>
              {n}
            </button>
          ))}
        </div>
        <div style={{ fontSize: 10, color: 'var(--ghost)', marginTop: 3 }}>
          1 is heel licht, 10 is alles wat je had.
        </div>
        <input type="text" placeholder="klachten tijdens of na de sessie (mag leeg)"
          data-kracht-klachten value={klachten}
          onChange={e => setKlachten(e.target.value)}
          style={{ width: '100%', minHeight: 40, marginTop: 8, fontSize: 12,
            borderRadius: 6, border: '1px solid var(--border)',
            background: 'transparent', color: 'inherit', padding: '0 8px' }} />
        <textarea placeholder="hoe voelde het? (mag leeg)" rows={2}
          data-kracht-feedback value={feedback}
          onChange={e => setFeedback(e.target.value)}
          style={{ width: '100%', marginTop: 6, fontSize: 12, borderRadius: 6,
            border: '1px solid var(--border)', background: 'transparent',
            color: 'inherit', padding: 6 }} />
        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
          <button type="button" data-kracht-bewaar onClick={() => bewaar(false)}
            style={{ flex: 1, minHeight: 44, borderRadius: 8, fontSize: 13,
              fontWeight: 700, border: 'none', background: 'var(--gold)',
              color: 'var(--ink)' }}>
            Bewaren
          </button>
          <button type="button" data-kracht-stop onClick={() => bewaar(true)}
            style={{ minHeight: 44, borderRadius: 8, fontSize: 12, padding: '0 12px',
              border: '1px solid var(--border)', background: 'transparent',
              color: 'var(--sub)' }}>
            Gestopt
          </button>
        </div>
        {bewaard && (
          <div style={{ fontSize: 11, color: 'var(--gold)', marginTop: 6 }}
            data-kracht-bewaard>
            Bewaard. Over een dag en over twee dagen vraag ik hoe het daarna ging —
            dat is bij jou het signaal dat er anders niet in komt.
          </div>
        )}
      </div>
    </div>
  );
}
