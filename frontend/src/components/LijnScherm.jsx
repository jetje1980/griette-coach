// ── Lijn: de lange lijn ─────────────────────────────────────────
//
// Het tweede van drie tabbladen. Hier staat wat over weken en maanden
// gaat: je gewicht, je kracht, je duur, je mijlpaal. Niet wat je vandaag
// doet — dat staat op Vandaag en nergens anders.
//
// Dit scherm vervangt Week, Progressie, Coach en het grootste deel van
// Lichaam. Die vier beantwoordden elk een stukje van dezelfde vraag
// ("hoe gaat het"), elk met hun eigen getallen, en dat is precies de
// dubbeling die hier weg moest.
//
// De gewichtsinvoer woont hier. Die stond op de racetab en is daar
// weggehaald met de rest van de analyses; toen was hij nergens meer te
// bereiken. Dit is zijn thuis: gewicht is een doel over maanden, geen
// onderdeel van een raceplan.

import React, { useMemo, useState } from 'react';
import { hoeder, meter } from '../coachRollen';
import { loadDoel, saveDoel, bmi, gewichtTrend } from '../lichaamsdoel';
import { energieBeeld } from '../fase0';
import { todayLocal } from '../datetime';
import LichaamScreen from './LichaamScreen';
import FotoVergelijk from './FotoVergelijk';
import RaceGoalEditor from './RaceGoalEditor';

function Kaart({ titel, kleur = 'var(--sage)', children, test }) {
  return (
    <div className="os-card" style={{ marginBottom: 12 }} {...(test ? { [test]: '1' } : {})}>
      <div className="card-header">
        <div className="card-accent" style={{ background: kleur }} />
        <div className="card-title">{titel}</div>
      </div>
      <div className="card-body">{children}</div>
    </div>
  );
}

export default function LijnScherm({ logs = {}, currentDate = todayLocal(),
  saveField, saveFields, deleteLog, showFlash, isFuture, setDate,
  openTrainingOp, log }) {
  const [metingen, setMetingen] = useState(false);
  const [fotos, setFotos] = useState(false);
  const [races, setRaces] = useState(false);
  const [doelInvoer, setDoelInvoer] = useState('');

  const m = useMemo(() => meter({ currentDate, logs }), [currentDate, logs]);
  const lijn = useMemo(() => hoeder({ currentDate, logs, m }), [currentDate, logs, m]);
  const trend = useMemo(() => gewichtTrend({ logs, currentDate }), [logs, currentDate]);
  const energie = useMemo(() => energieBeeld({ currentDate, logs }), [currentDate, logs]);
  const doel = lijn.doel;

  function bewaarDoel() {
    const v = parseFloat(String(doelInvoer).replace(',', '.'));
    if (Number.isNaN(v) || v < 40 || v > 120) return;
    saveDoel({ ...doel, doelKg: v });
    setDoelInvoer('');
    showFlash?.({ icon: '✓', text: `Doel op ${String(v).replace('.', ',')} kg` });
  }

  return (
    <div data-lijnscherm>

      {/* ── Gewicht ────────────────────────────────────────────
          Het getal van vandaag is haar ritueel — zonder dagelijks wegen
          laat ze het hangen, en dat weegt zwaarder dan de ruis. De
          zevendaagse lijn is het oordeel. */}
      <Kaart titel="Gewicht" kleur="var(--clay)" test="data-lijn-gewicht">
        <div style={{ display: 'flex', gap: 18, alignItems: 'baseline' }}>
          <div>
            <div style={{ fontSize: 9.5, color: 'var(--ghost)', fontWeight: 700,
              textTransform: 'uppercase', letterSpacing: '0.4px' }}>vandaag</div>
            <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'var(--font-serif)' }}>
              {m.gewichtVandaag != null ? String(m.gewichtVandaag).replace('.', ',') : '—'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 9.5, color: 'var(--ghost)', fontWeight: 700,
              textTransform: 'uppercase', letterSpacing: '0.4px' }}>zeven dagen</div>
            <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'var(--font-serif)',
              color: 'var(--sage)' }} data-lijn-gem>
              {m.gewicht7 != null ? String(m.gewicht7).replace('.', ',') : '—'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 9.5, color: 'var(--ghost)', fontWeight: 700,
              textTransform: 'uppercase', letterSpacing: '0.4px' }}>doel</div>
            <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'var(--font-serif)' }}>
              {String(doel.doelKg).replace('.', ',')}
            </div>
          </div>
        </div>

        <div style={{ fontSize: 11, color: 'var(--sub)', lineHeight: 1.5, marginTop: 8 }}>
          Het getal van vandaag is je ritueel; de zevendaagse lijn is het oordeel.
          Een waterdag van +0,8 verandert die lijn niet.
          {m.gewicht7 != null && (
            <> Bij {doel.lengteCm} cm is {String(m.gewicht7).replace('.', ',')} kg een
              BMI van {String(bmi(m.gewicht7, doel.lengteCm)).replace('.', ',')}.</>
          )}
        </div>

        {lijn.teGaan != null && lijn.teGaan > 0 && (
          <div style={{ fontSize: 11.5, lineHeight: 1.5, marginTop: 6 }} data-lijn-tegaan>
            Nog {String(lijn.teGaan).replace('.', ',')} kg tot {String(doel.doelKg).replace('.', ',')}.
            Op {String(doel.maxKgPerWeek).replace('.', ',')} kg per week is dat
            ongeveer {lijn.wekenNodig} weken.
            {trend.known && (
              <> Je gaat nu {String(Math.abs(trend.perWeek)).replace('.', ',')} kg
                per week {trend.perWeek < 0 ? 'omlaag' : 'omhoog'}.</>
            )}
          </div>
        )}

        <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--border)',
          display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="text" inputMode="decimal" data-lijn-doelinvoer
            value={doelInvoer} onChange={e => setDoelInvoer(e.target.value)}
            placeholder={String(doel.doelKg).replace('.', ',')}
            style={{ width: 80, padding: '7px 10px', fontSize: 13,
              border: '1px solid var(--border)', borderRadius: 7 }} />
          <button type="button" className="btn btn-ghost" onClick={bewaarDoel}
            data-lijn-doelopslaan style={{ padding: '7px 12px' }}>
            doel aanpassen
          </button>
          <span style={{ fontSize: 10, color: 'var(--ghost)' }}>
            bodem {String(doel.bodemKg).replace('.', ',')} kg
          </span>
        </div>
      </Kaart>

      {/* ── Kracht en duur ─────────────────────────────────────
          De twee dingen die haar doelen dragen, met de voorwaarde erbij. */}
      <Kaart titel="Kracht en duur" test="data-lijn-opbouw">
        <div style={{ display: 'flex', gap: 22 }}>
          <div>
            <div style={{ fontSize: 9.5, color: 'var(--ghost)', fontWeight: 700,
              textTransform: 'uppercase', letterSpacing: '0.4px' }}>kracht per week</div>
            <div style={{ fontSize: 20, fontWeight: 800,
              fontFamily: 'var(--font-serif)' }} data-lijn-kracht>
              {String(m.krachtPerWeek).replace('.', ',')}
            </div>
            <div style={{ fontSize: 10, color: 'var(--ghost)' }}>
              voorwaarde: {doel.krachtPerWeek}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 9.5, color: 'var(--ghost)', fontWeight: 700,
              textTransform: 'uppercase', letterSpacing: '0.4px' }}>langste blok</div>
            <div style={{ fontSize: 20, fontWeight: 800,
              fontFamily: 'var(--font-serif)' }} data-lijn-blok>
              {String(m.langsteBlokMin).replace('.', ',')} min
            </div>
            <div style={{ fontSize: 10, color: 'var(--ghost)' }}>aaneengesloten</div>
          </div>
          <div>
            <div style={{ fontSize: 9.5, color: 'var(--ghost)', fontWeight: 700,
              textTransform: 'uppercase', letterSpacing: '0.4px' }}>loopdagen</div>
            <div style={{ fontSize: 20, fontWeight: 800,
              fontFamily: 'var(--font-serif)' }}>{m.runsLaatste7}</div>
            <div style={{ fontSize: 10, color: 'var(--ghost)' }}>laatste 7 dagen</div>
          </div>
        </div>
      </Kaart>

      {/* ── De mijlpaal ────────────────────────────────────────
          Eén tegelijk, gekozen door de Hoeder. Vier sporen tegelijk in
          beeld is weer ruis. */}
      <Kaart titel="Waar je naartoe werkt" kleur="var(--gold)" test="data-lijn-mijlpaal">
        <div style={{ fontSize: 15, fontWeight: 800, fontFamily: 'var(--font-serif)' }}>
          {lijn.mijlpaal.wat}
        </div>
        <div style={{ fontSize: 11.5, color: 'var(--sub)', marginTop: 3 }}>
          {lijn.mijlpaal.nu} · trap: {lijn.mijlpaal.trap}
        </div>
        <div style={{ fontSize: 10.5, color: 'var(--ghost)', lineHeight: 1.5,
          marginTop: 6 }}>
          Elke capaciteit doorloopt drie trappen: bereiken, vasthouden, verbeteren.
          Vasthouden is een mijlpaal, geen tussenstand — dat is bij jou de moeilijkste.
        </div>
      </Kaart>

      {/* ── Waar je energie heen gaat ──────────────────────────
          Fase 0. Zegt niets tot er tien gekoppelde dagen zijn. */}
      <Kaart titel="Waar je energie heen gaat" kleur="var(--clay)" test="data-lijn-energie">
        <div style={{ fontSize: 11.5, lineHeight: 1.5 }}>{energie.kop}</div>
        {energie.known && (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11,
            marginTop: 8, fontVariantNumeric: 'tabular-nums' }}>
            <tbody>
              {energie.groepen.map(g => (
                <tr key={g.waarde}>
                  <td style={{ padding: '3px 8px 3px 0' }}>{g.label}</td>
                  <td style={{ padding: '3px 8px 3px 0', textAlign: 'right',
                    color: 'var(--ghost)' }}>{g.n}×</td>
                  <td style={{ padding: '3px 0', textAlign: 'right',
                    fontWeight: 800 }}>{g.batterij}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Kaart>

      {/* ── Races ──────────────────────────────────────────────
          Hier, want een race is een doel over maanden. De racetab zelf
          verschijnt pas zes weken vooraf en verdwijnt erna — dat is de
          Hoeder die verlopen dingen laat verlopen. Maar toevoegen en
          aanpassen moet altijd kunnen, en dat kon na de opschoning
          nergens meer. */}
      <button type="button" onClick={() => setRaces(v => !v)}
        data-lijn-races={races ? 'open' : 'dicht'}
        style={{ background: 'none', border: 'none', padding: 0, marginBottom: 10,
          color: 'var(--sage)', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
        {races ? '▾ je races' : '▸ je races'}
      </button>
      {races && <RaceGoalEditor logs={logs} currentDate={currentDate} />}

      {/* ── Foto's naast elkaar ────────────────────────────────
          Eén van haar vier mijlpaalsporen, en het enige dat verandering
          laat zien die geen getal is. Dit stuk kwam uit ProgressieScreen,
          dat verder helemaal uit terugkijkende analyses bestond; dit is
          het deel dat blijft. */}
      <button type="button" onClick={() => setFotos(v => !v)}
        data-lijn-fotos={fotos ? 'open' : 'dicht'}
        style={{ background: 'none', border: 'none', padding: 0, marginBottom: 10,
          color: 'var(--sage)', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
        {fotos ? '▾ je foto\u2019s naast elkaar' : '▸ je foto\u2019s naast elkaar'}
      </button>
      {fotos && <FotoVergelijk />}

      {/* ── Metingen en correcties ─────────────────────────────
          Alles wat je invult of rechtzet. Dichtgeklapt, want het is geen
          dagelijkse vraag. */}
      <button type="button" onClick={() => setMetingen(v => !v)}
        data-lijn-metingen={metingen ? 'open' : 'dicht'}
        style={{ background: 'none', border: 'none', padding: 0, marginBottom: 10,
          color: 'var(--sage)', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
        {metingen ? '▾ metingen, foto’s en trainingen corrigeren'
          : '▸ metingen, foto’s en trainingen corrigeren'}
      </button>
      {metingen && (
        <LichaamScreen
          log={log} logs={logs} currentDate={currentDate} setDate={setDate}
          saveField={saveField} saveFields={saveFields} deleteLog={deleteLog}
          showFlash={showFlash} isFuture={isFuture} openTrainingOp={openTrainingOp} />
      )}

    </div>
  );
}
