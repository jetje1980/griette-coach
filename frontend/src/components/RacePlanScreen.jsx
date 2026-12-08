import React, { useState, useMemo } from 'react';
import { racePlan, swapDays, INVOER, DAG, FASE } from '../racePlanDays';
import { loadRaceGoals } from '../raceGoalModel';
import { loadWeightPhase, saveWeightPhase, FASE as GEWICHTSFASE } from '../weightPhase';
import BackfillPanel from './BackfillPanel';
import { todayLocal, formatNLLong } from '../datetime';
import { saveGoal } from '../goals';
import { sessieTabel, volledigeTabel, bijsturing } from '../sessieVergelijking';
import { fmtPace } from '../workouts';

// Het dagplan naar Ameland.
//
// ─────────────────────────────────────────────────────────────────
// WAT DIT SCHERM MOET DOEN, EN WAT NIET
//
// Zij vroeg om alle trainingen tot 12 december op datum, met per dag wat
// er te doen is aan slaap, rust, eten en kracht — en om per dag de
// gegevens te kunnen invullen waarmee het advies scherper wordt.
//
// Wat dit scherm NIET doet: de sessie van vandaag bepalen. Die staat op
// Vandaag en komt uit de planner die de herstelcheck, de poort en de
// dosering meeweegt. Hier staat het voornemen voor de weken; vandaag staat
// er met de aantekening dat de dagkaart leidend is. Twee schermen die
// allebei zeggen wat je vandaag moet lopen, is precies hoe deze app eerder
// zichzelf tegensprak.
//
// De invulvelden schrijven naar hetzelfde daglog als alle andere schermen,
// dus er ontstaat geen tweede opslag.
// ─────────────────────────────────────────────────────────────────

const KLEUR = {
  [DAG.RUN]: 'var(--sage)',
  [DAG.RUN_KRACHT]: 'var(--sage)',
  [DAG.KRACHT]: 'var(--gold)',
  [DAG.WANDEL]: 'var(--border)',
  [DAG.RUST]: 'var(--border)',
  [DAG.RACE]: 'var(--green)',
};
const SOORT = {
  [DAG.RUN]: 'Hardlopen',
  [DAG.RUN_KRACHT]: 'Hardlopen + kracht',
  [DAG.KRACHT]: 'Kracht',
  [DAG.WANDEL]: 'Wandelen',
  [DAG.LOSMAKEN]: 'Losmaken',
  [DAG.RUST]: 'Rust',
  [DAG.RACE]: 'RACE',
};

function Veld({ id, waarde, onSave }) {
  const meta = INVOER[id];
  const [open, setOpen] = useState(false);
  if (!meta) return null;

  const invoer = () => {
    if (meta.type === 'getal') {
      return (
        <input type="number" inputMode="decimal" defaultValue={waarde ?? ''}
          data-veld={id} step="0.1"
          onBlur={e => {
            const v = e.target.value === '' ? null : Number(e.target.value.replace(',', '.'));
            if (v !== waarde) onSave(id, v);
          }}
          style={{ width: 72, fontSize: 12, padding: '4px 6px', borderRadius: 6,
            border: '1px solid var(--border)', background: 'var(--surface)',
            color: 'var(--text)' }} />
      );
    }
    if (meta.type === 'ja_nee') {
      return (
        <div style={{ display: 'flex', gap: 4 }}>
          {[['ja', true], ['nee', false]].map(([lab, v]) => (
            <button key={lab} type="button" data-veld={id} data-waarde={lab}
              onClick={() => onSave(id, waarde === v ? null : v)}
              className={`os-toggle-chip ${waarde === v ? 'active green' : ''}`}
              style={{ fontSize: 11 }}>{lab}</button>
          ))}
        </div>
      );
    }
    const opties = meta.opties || [];
    return (
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {opties.map((lab, i) => {
          const v = meta.type === 'schaal3' ? i : lab;
          return (
            <button key={lab} type="button" data-veld={id} data-waarde={String(v)}
              onClick={() => onSave(id, waarde === v ? null : v)}
              className={`os-toggle-chip ${waarde === v ? 'active green' : ''}`}
              style={{ fontSize: 11 }}>{lab}</button>
          );
        })}
      </div>
    );
  };

  return (
    <div style={{ padding: '5px 0', borderTop: '1px solid var(--border)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button type="button" onClick={() => setOpen(v => !v)}
          style={{ flex: 1, textAlign: 'left', background: 'none', border: 'none',
            padding: 0, cursor: 'pointer', fontSize: 11.5, color: 'var(--text)',
            fontWeight: 600 }}>
          {meta.label} {meta.eenheid ? <span style={{ color: 'var(--ghost)',
            fontWeight: 400 }}>({meta.eenheid})</span> : null} <span
              style={{ color: 'var(--ghost)', fontWeight: 400 }}>{open ? '▲' : 'ⓘ'}</span>
        </button>
        {invoer()}
      </div>
      {open && (
        <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.5, marginTop: 3 }}>
          {meta.waarom}
        </div>
      )}
    </div>
  );
}

function DagKaart({ dag, log, onSave, openDefault, buren, onRuil }) {
  const [open, setOpen] = useState(openDefault);
  const [ruilOpen, setRuilOpen] = useState(false);
  const kleur = KLEUR[dag.kind] || 'var(--border)';
  const gedaan = dag.done;

  return (
    <div className="os-card" data-dag={dag.date} data-dag-soort={dag.kind}
      data-dag-opslot={dag.gated ? '1' : undefined}
      style={{ marginBottom: 8, borderLeft: `3px solid ${kleur}`,
        opacity: dag.isPast && !gedaan?.logged ? 0.75 : 1 }}>

      <div onClick={() => setOpen(v => !v)} style={{ cursor: 'pointer', display: 'flex',
        alignItems: 'baseline', gap: 8 }}>
        <div style={{ width: 54, flexShrink: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 800 }}>
            {dag.dayShort} {dag.date.slice(8)}-{dag.date.slice(5, 7)}
          </div>
          <div style={{ fontSize: 9.5, color: 'var(--ghost)' }}>
            {/* daysToRace is nul op de racerij zélf, ook als die nog vier
                dagen weg is. Er stond dus "vandaag race" op zaterdag
                terwijl het dinsdag was. */}
            {dag.daysToRace === 0
              ? (dag.isToday ? 'vandaag race' : 'racedag')
              : `nog ${dag.daysToRace}`}
          </div>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12.5, fontWeight: 800 }}>
            {SOORT[dag.kind]}
            {dag.run ? <span style={{ fontWeight: 400 }}> — {dag.run.description}</span> : null}
            {dag.strength ? <span style={{ fontWeight: 400 }}> — {dag.strength.naam}</span> : null}
          </div>
          <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.45 }}>
            {dag.note}
          </div>
          {/* ── Afspraken van die dag ─────────────────────────────
              Zij meldde een massage op donderdag om 13:00. Zonder dit
              staat er een plan dat haar dag niet kent, en dan loopt ze
              ná de massage met losse benen een ijking die niets meet. */}
          {dag.agenda && (
            <div style={{ fontSize: 10.5, lineHeight: 1.45, marginTop: 4,
              color: 'var(--clay)' }} data-agenda={dag.date}>
              <strong>{dag.agenda.kop}</strong>
              {dag.agenda.hoe ? <span style={{ color: 'var(--sub)' }}> {dag.agenda.hoe}</span> : null}
            </div>
          )}
        </div>
        <div style={{ textAlign: 'right' }}>
          {dag.isToday && (
            <span style={{ fontSize: 9, fontWeight: 800, color: 'var(--gold)',
              border: '1px solid var(--gold)', borderRadius: 99, padding: '1px 6px' }}>
              vandaag
            </span>
          )}
          {gedaan?.run && (
            <div style={{ fontSize: 10, color: 'var(--sage)', fontWeight: 700 }}>✓ gelopen</div>
          )}
          {dag.lateLuteal && (
            <div style={{ fontSize: 9, color: 'var(--gold)' }}>luteaal</div>
          )}
          {dag.swappedWith && (
            <div style={{ fontSize: 9, color: 'var(--gold)' }} data-geruild={dag.swappedWith}>
              geruild
            </div>
          )}
        </div>
      </div>

      {open && (
        <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
          {dag.isToday && (
            <div style={{ fontSize: 11, color: 'var(--gold)', lineHeight: 1.5,
              marginBottom: 6 }} data-vandaag-let-op>
              Wat je vandaag écht loopt staat op Vandaag — die kaart weegt je herstelcheck
              en de poort van vandaag mee. Dit hier is het voornemen van het plan.
            </div>
          )}

          {dag.run && (
            <div style={{ fontSize: 11.5, lineHeight: 1.55, marginBottom: 6 }}>
              <strong>Loop:</strong> {dag.run.description} ({dag.run.minutes} min, niveau {dag.run.level})
              {dag.run.strides ? ` + ${dag.run.strides.label} erachter` : ''}
              {/* Hoe hard en op welke hartslag — hetzelfde voorschrift als
                  op de dagkaart, niet een tweede berekening. */}
              {dag.run.taperHoe && (
                <div data-taper-hoe style={{ marginTop: 3, fontSize: 10.5,
                  color: 'var(--sub)', lineHeight: 1.45 }}>
                  {dag.run.taperHoe}
                </div>
              )}
              {dag.run.strides?.how && (
                <div data-versnelling-hoe style={{ marginTop: 3, fontSize: 10.5,
                  color: 'var(--sub)', lineHeight: 1.45 }}>
                  {dag.run.strides.how}
                </div>
              )}
              {(dag.run.pace || dag.run.hr) && (
                <div style={{ marginTop: 3 }} data-tempo={dag.run.paceMin || ''}>
                  {dag.run.pace && (
                    <div><strong>Tempo:</strong> {dag.run.pace}
                      <span style={{ color: 'var(--ghost)' }}> — het tempo is de uitkomst,
                        je hartslag is de grens</span></div>
                  )}
                  {dag.run.hr && (
                    <div data-hartslag><strong>Hartslag:</strong> {dag.run.hr}</div>
                  )}
                </div>
              )}
              {/* ── Welke progressie hoort hier ─────────────────
                  Het doeltempo komt uit haar gemeten efficiëntie plus wat
                  per week haalbaar is, niet uit haar wenstijd. Daarnaast
                  wat de vorige vergelijkbare sessie werkelijk opleverde:
                  gemeten, en daarmee het eerlijke ijkpunt. */}
              {dag.run.target && (
                <div style={{ marginTop: 5, paddingTop: 5,
                  borderTop: '1px dashed var(--border)' }}
                  data-doel={dag.run.target.targetPace}>
                  <div style={{ fontWeight: 700, color: 'var(--sage)' }}>
                    Doel: {dag.run.target.line}
                  </div>
                  {dag.run.target.lastLine && (
                    <div style={{ color: 'var(--sub)' }} data-vorige>
                      {dag.run.target.lastLine}
                      {dag.run.target.last && !dag.run.target.last.comparable
                        && ' (andere hartslag — alleen als ruwe vergelijking)'}
                    </div>
                  )}
                  <div style={{ fontSize: 10, color: 'var(--ghost)', lineHeight: 1.45 }}>
                    {dag.run.target.why}
                  </div>
                </div>
              )}
              {!dag.run.target && dag.run.targetWhy && (
                <div style={{ fontSize: 10.5, color: 'var(--ghost)', marginTop: 4 }}
                  data-geen-doel>{dag.run.targetWhy}</div>
              )}

              {dag.run.fromPlanner && (
                <div style={{ fontSize: 10.5, color: 'var(--sage)', marginTop: 2 }}
                  data-uit-planner>
                  Uit de dagkaart van vandaag.
                  {dag.run.templateDescription
                    && dag.run.templateDescription !== dag.run.description
                    && ` Het weekpatroon wilde hier ${dag.run.templateDescription}; de coach
                        weegt je herstelcheck en de poort van vandaag mee.`}
                </div>
              )}
              {dag.run.timeOnFeet && (
                <div style={{ fontSize: 11, color: 'var(--sub)', lineHeight: 1.5 }}
                  data-tijd-op-benen={dag.run.timeOnFeet}>
                  {dag.run.timeOnFeetWhy}
                </div>
              )}
            </div>
          )}
          {dag.strength && (
            <div style={{ fontSize: 11.5, lineHeight: 1.55, marginBottom: 6 }}>
              <strong>Kracht — {dag.strength.naam}</strong>
              <ul style={{ margin: '3px 0 0', paddingLeft: 16 }}>
                {dag.strength.oefeningen.map(o => (
                  <li key={o} style={{ fontSize: 11, color: 'var(--sub)' }}>{o}</li>
                ))}
              </ul>
              <div style={{ fontSize: 10.5, color: 'var(--ghost)', marginTop: 3 }}>
                {dag.strength.waarom}
              </div>
            </div>
          )}
          {dag.challengeDay && (
            <div style={{ fontSize: 11.5, marginBottom: 6 }}>
              <strong>Challenge:</strong> dag {dag.challengeDay} van 75 — de acht minuten
            </div>
          )}

          {dag.targets.map(t => (
            <div key={t.id} style={{ marginBottom: 5 }} data-doel={t.id}>
              <div style={{ fontSize: 11.5 }}>
                <strong>{t.label}:</strong> {t.waarde}
              </div>
              <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.45 }}>
                {t.waarom}
              </div>
            </div>
          ))}

          {/* ── Ruilen met een andere dag ───────────────────────
              Ruilen en niet verplaatsen: anders staat er op de ene dag
              niets meer en op de andere twee dingen, of verliest de week
              stilletjes een training. Bij een ruil wisselen twee dagen van
              inhoud en blijft het weektotaal gelijk. */}
          {!dag.isPast && (
            <div style={{ marginTop: 8, paddingTop: 7,
              borderTop: '1px solid var(--border)' }}>
              <button type="button" data-ruil-knop={dag.date}
                onClick={() => setRuilOpen(v => !v)}
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer',
                  fontSize: 11, color: 'var(--sage)', fontWeight: 700 }}>
                {dag.swappedWith
                  ? `↔ geruild met ${dag.swappedWith.slice(8)}-${dag.swappedWith.slice(5, 7)} — terugdraaien of anders ruilen`
                  : '↔ ruilen met een andere dag'}
              </button>
              {ruilOpen && (
                <div style={{ marginTop: 5 }} data-ruil-keuzes={buren.length}>
                  <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.45,
                    marginBottom: 4 }}>
                    De twee dagen wisselen van inhoud. Wat aan de kalender hangt —
                    je cyclus, de taper, het niveau van die week — blijft bij de datum.
                  </div>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {buren.map(b => (
                      <button key={b.date} type="button" data-ruil-met={b.date}
                        className="os-toggle-chip"
                        onClick={() => { onRuil(dag.date, b.date); setRuilOpen(false); }}
                        style={{ fontSize: 11 }}>
                        {b.dayShort} {b.date.slice(8)}-{b.date.slice(5, 7)}
                        <span style={{ color: 'var(--ghost)' }}>
                          {' '}· {b.run ? 'loop' : b.strength ? 'kracht' : 'rust'}
                        </span>
                      </button>
                    ))}
                  </div>
                  {dag.swappedWith && (
                    <button type="button" data-ruil-terug
                      onClick={() => { onRuil(dag.date, dag.swappedWith); setRuilOpen(false); }}
                      style={{ background: 'none', border: 'none', padding: '4px 0 0',
                        cursor: 'pointer', fontSize: 10.5, color: 'var(--rust)' }}>
                      ruil terugdraaien
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <div style={{ marginTop: 8 }} data-invoer={dag.inputs.length}>
            <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--ghost)',
              letterSpacing: '0.4px', marginBottom: 2 }}>
              VANDAAG INVULLEN · tik op een naam om te zien wat ermee gebeurt
            </div>
            {dag.inputs.map(id => (
              <Veld key={id} id={id} waarde={log?.[id] ?? null}
                onSave={(veld, waarde) => onSave(dag.date, veld, waarde)} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function RacePlanScreen({ logs = {}, currentDate = todayLocal(), saveField,
  onWijzigTraining }) {
  const [alles, setAlles] = useState(false);
  const [tick, setTick] = useState(0);

  const race = useMemo(() => {
    const goals = loadRaceGoals().filter(g => g.enabled !== false && g.date >= currentDate);
    return goals.sort((a, b) => a.date.localeCompare(b.date))[0] || null;
  }, [currentDate]);

  const plan = useMemo(() => racePlan({
    currentDate, logs,
    raceDate: race?.date || null,
    raceName: race?.name || 'Je volgende race',
    raceKm: race?.distanceKm ?? null,
    raceSec: race?.targetTimeSec ?? null,
    raceTerrain: race?.terrain ?? null,
  }), [currentDate, logs, race, tick]);

  // Doel tegen uitkomst, per training — en wat er daarna moet veranderen.
  // De tabel wordt één keer berekend en daarna doorgegeven aan de
  // bijsturing, zodat de getallen in het advies letterlijk uit de tabel
  // erboven komen en niet uit een tweede venster.
  const tabel = useMemo(() => sessieTabel({ currentDate, logs }),
    [currentDate, logs, tick]);
  // Dezelfde tabel, doorgetrokken tot en met de race: gelopen trainingen
  // met doel én uitkomst, aanstaande met alleen het doel. Eén rij per
  // training, zodat er geen aparte planning naast een apart logboek
  // ontstaat die uit elkaar lopen.
  const volledig = useMemo(() => volledigeTabel({ currentDate, logs, dagen: plan.days }),
    [currentDate, logs, plan, tick]);
  const bij = useMemo(() => bijsturing({
    currentDate, logs, tabel, dagen: plan.days,
    targetSec: race?.targetTimeSec ?? null,
    distanceKm: race?.distanceKm ?? null,
    terrain: race?.terrain ?? 'trail',
  }), [currentDate, logs, tabel, plan, race]);

  function bewaar(datum, veld, waarde) {
    saveField?.(veld, waarde, datum);
    setTick(t => t + 1);
  }

  function ruil(a, b) {
    swapDays(a, b);
    setTick(t => t + 1);
  }

  // Een knop die een doel verzet. Het weekplafond zit in de doelenlaag, en
  // daar leest de poort hem ook — dus hoeft het schema hier niets te weten
  // van wat het plafond doet; het volgt het getal.
  function zetDoel({ metric, value }) {
    saveGoal({ domain: 'RUN', metric, target_value: String(value),
      direction: 'at_most' });
    setTick(t => t + 1);
  }

  if (!plan.known) {
    return (
      <div className="os-screen">
        <div className="os-card" style={{ fontSize: 12.5, lineHeight: 1.55 }}>
          {plan.why} Zet een racedoel met een datum in de toekomst, dan staat hier het
          dagplan ernaartoe.
        </div>
      </div>
    );
  }

  const zichtbaar = alles ? plan.days : plan.days.filter(d => d.daysToRace >= 0
    && (d.isToday || !d.isPast));

  return (
    <div className="os-screen" data-raceplan={plan.days.length}>
      {/* ── Waar je naartoe werkt ──────────────────────────── */}
      <div className="os-card" style={{ marginBottom: 12,
        borderLeft: '3px solid var(--green)' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <div style={{ fontSize: 26, fontWeight: 900, fontFamily: 'var(--font-serif)',
            lineHeight: 1 }}>{plan.daysToRace}</div>
          <div style={{ fontSize: 12.5, color: 'var(--sub)', flex: 1 }}>
            dagen tot <strong>{plan.raceName}</strong><br />
            <span style={{ fontSize: 11 }}>{formatNLLong(plan.raceDate)}</span>
          </div>
        </div>
        <div style={{ fontSize: 10.5, color: 'var(--ghost)', lineHeight: 1.5, marginTop: 6 }}>
          {plan.note}
        </div>
      </div>

      {/* ── Staat hardlopen op slot? ──────────────────────────
          Dit stond alleen op Vandaag, en dit overzicht tekende er zijn
          eigen loopdag naast. Eén poort, twee lezers — en zij las ze
          allebei. Nu staat hij hier, met dezelfde reden en dezelfde
          datum, plus wat de blokkade opheft. */}
      {plan.gate?.locksUntil && (
        <div className="os-card" style={{ marginBottom: 12,
          borderLeft: '3px solid var(--gold)' }} data-poort={plan.gate.action}>
          <div style={{ fontSize: 12.5, fontWeight: 800, lineHeight: 1.4 }}>
            🔒 Hardlopen staat op slot tot {formatNLLong(plan.gate.locksUntil)}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--sub)', lineHeight: 1.55, marginTop: 4 }}>
            {plan.gate.binding?.reason || plan.gate.blockers?.[0] || plan.gate.headline}
          </div>
          {plan.gate.binding?.unlock && (
            <div style={{ fontSize: 11.5, lineHeight: 1.55, marginTop: 5, fontWeight: 700 }}>
              {plan.gate.binding.unlock}
            </div>
          )}
          <div style={{ fontSize: 10.5, color: 'var(--ghost)', lineHeight: 1.5, marginTop: 6,
            paddingTop: 6, borderTop: '1px solid var(--border)' }}>
            De dagen hieronder staan daarom op kracht of rust tot die datum. De sessie die
            klaarligt staat op de eerste loopdag die weer mag.
          </div>
        </div>
      )}

      {/* ── Wat je nu remt ─────────────────────────────────
          Bovenaan, want dit is waar de winst ligt die geen extra
          training kost. Op volgorde van grootte, met erbij wat het
          kost en wat de eerste stap is. */}
      {plan.brakes?.remmen?.length > 0 && (
        <>
          <div className="os-section-label">Wat je nu remt</div>
          <div className="os-card" style={{ marginBottom: 12,
            borderLeft: '3px solid var(--gold)' }}
            data-remmen={plan.brakes.remmen.length}>
            <div style={{ fontSize: 12.5, fontWeight: 800, lineHeight: 1.4,
              marginBottom: 6 }}>
              {plan.brakes.kop}
            </div>
            {plan.brakes.remmen.map((r, i) => (
              <div key={r.id} data-rem={r.id}
                style={{ padding: '7px 0',
                  borderTop: i === 0 ? 'none' : '1px solid var(--border)' }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'baseline' }}>
                  <span style={{ fontSize: 10, fontWeight: 900, color: 'var(--ghost)',
                    fontFamily: 'var(--font-serif)' }}>{i + 1}</span>
                  <span style={{ fontSize: 12, fontWeight: 800, flex: 1 }}>{r.label}</span>
                </div>
                <div style={{ fontSize: 11, lineHeight: 1.5 }}>nu: {r.stand}</div>
                {r.kost && (
                  <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.45,
                    marginTop: 2 }}>{r.kost}</div>
                )}
                <div style={{ fontSize: 11, color: 'var(--sage)', lineHeight: 1.5,
                  marginTop: 2, fontWeight: 600 }}>→ {r.wat}</div>
              </div>
            ))}
            {plan.brakes.goed?.length > 0 && (
              <div style={{ fontSize: 10, color: 'var(--ghost)', lineHeight: 1.45,
                marginTop: 7, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                Staat wel goed: {plan.brakes.goed.map(g => g.label.toLowerCase()).join(', ')}.
              </div>
            )}
          </div>
        </>
      )}

      {/* ── Wat een trainer verwacht ──────────────────────── */}
      {plan.expectation?.known && (
        <>
          <div className="os-section-label">Wat is er haalbaar</div>
          <div className="os-card" style={{ marginBottom: 12,
            borderLeft: '3px solid var(--sage)' }} data-verwachting>
            <div style={{ fontSize: 13.5, fontWeight: 800, lineHeight: 1.45 }}>
              {plan.expectation.line}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--sub)', lineHeight: 1.55,
              marginTop: 4 }}>
              {plan.expectation.nowLine} {plan.expectation.gainLine}
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 7, flexWrap: 'wrap' }}>
              {[['voorzichtig', plan.expectation.low], ['verwacht', plan.expectation.mid],
                ['als alles meezit', plan.expectation.high]].map(([label, s2]) => (
                <div key={label} data-scenario={label}>
                  <div style={{ fontSize: 9.5, color: 'var(--ghost)', fontWeight: 700,
                    textTransform: 'uppercase', letterSpacing: '0.4px' }}>{label}</div>
                  <div style={{ fontSize: 15, fontWeight: 800,
                    fontFamily: 'var(--font-serif)' }}>
                    {plan.expectation.fmt.time(s2.time)}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--sub)' }}>
                    {plan.expectation.fmt.pace(s2.pace)}/km
                  </div>
                </div>
              ))}
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.5, marginTop: 7,
              paddingTop: 6, borderTop: '1px solid var(--border)' }}>
              <strong>Hoe gerekend:</strong> {plan.expectation.method}
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.5, marginTop: 3 }}>
              <strong>In twee fasen:</strong> {plan.expectation.phases}
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--gold)', lineHeight: 1.5, marginTop: 3 }}>
              {plan.expectation.conditions}
            </div>
            <div style={{ fontSize: 10, color: 'var(--ghost)', lineHeight: 1.45, marginTop: 4 }}>
              Op vlakke weg zou dit {plan.expectation.fmt.time(plan.expectation.mid.flatTime)}{' '}
              zijn ({plan.expectation.fmt.pace(plan.expectation.mid.flatPace)}/km) — het
              verschil is de ondergrond, niet je vorm.
            </div>
          </div>
        </>
      )}

      {/* ── De ijksessie ───────────────────────────────────
          Eén schone meting in plaats van zes weken schatten. Staat
          boven de doelkaart, want de uitslag hiervan verandert die
          kaart. */}
      {plan.calibration && plan.calibration.status !== 'geen' && (
        <>
          <div className="os-section-label">IJksessie</div>
          <div className="os-card" style={{ marginBottom: 12,
            borderLeft: '3px solid var(--sage)' }}
            data-ijk={plan.calibration.status}>
            <div style={{ fontSize: 12.5, fontWeight: 800, lineHeight: 1.4 }}>
              {plan.calibration.status === 'gedaan'
                ? `Gemeten op ${formatNLLong(plan.calibration.date)}`
                : `${plan.calibration.voorschrift.titel}`}
            </div>

            {plan.calibration.status === 'gedaan' ? (
              <>
                <div style={{ fontSize: 11.5, lineHeight: 1.55, marginTop: 4 }}>
                  {plan.calibration.uitslag.why}
                </div>
                <div style={{ display: 'flex', gap: 14, marginTop: 8, flexWrap: 'wrap' }}>
                  {[['efficiëntie', plan.calibration.uitslag.ef],
                    ['hartslag', plan.calibration.uitslag.hr],
                    ['minuten', plan.calibration.uitslag.minuten]].map(([l, v]) => (
                    <div key={l}>
                      <div style={{ fontSize: 9.5, color: 'var(--ghost)', fontWeight: 700,
                        textTransform: 'uppercase', letterSpacing: '0.4px' }}>{l}</div>
                      <div style={{ fontSize: 15, fontWeight: 800,
                        fontFamily: 'var(--font-serif)' }}>{v}</div>
                    </div>
                  ))}
                </div>
                {plan.calibration.uitslag.meetWaarschuwing && (
                  <div style={{ fontSize: 11, color: 'var(--gold)', lineHeight: 1.5,
                    marginTop: 6, fontWeight: 600 }} data-ijk-meetfout>
                    {plan.calibration.uitslag.meetWaarschuwing}
                  </div>
                )}
                {plan.calibration.tegenDoel && (
                  <div style={{ fontSize: 11.5, color: 'var(--sage)', lineHeight: 1.55,
                    marginTop: 7, paddingTop: 6, borderTop: '1px solid var(--border)',
                    fontWeight: 600 }}>
                    {plan.calibration.tegenDoel.line}
                  </div>
                )}
              </>
            ) : (
              <>
                <div style={{ fontSize: 11.5, lineHeight: 1.55, marginTop: 4 }}>
                  <strong>{formatNLLong(plan.calibration.date)}</strong> — {plan.calibration.why}
                </div>
                <ol style={{ margin: '7px 0 0', paddingLeft: 16, fontSize: 11.5,
                  lineHeight: 1.55 }}>
                  {plan.calibration.voorschrift.stappen.map((s, i) => (
                    <li key={i} style={{ marginBottom: 2 }}>{s}</li>
                  ))}
                </ol>
                <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.5,
                  marginTop: 7, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                  {plan.calibration.voorschrift.eisen.map((e, i) => (
                    <div key={i}>· {e}</div>
                  ))}
                </div>
                {plan.calibration.conditional && (
                  <div style={{ fontSize: 11, color: 'var(--gold)', lineHeight: 1.5,
                    marginTop: 6, fontWeight: 600 }} data-ijk-voorwaarde>
                    {plan.calibration.condition}
                  </div>
                )}
                <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.5,
                  marginTop: 5 }}>
                  {plan.calibration.voorschrift.waarom}
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* ── Je wenstijd: wat hij vraagt en wanneer hij er is ──
          Zij vroeg het schema zo aan te passen dat 35:00 haalbaar wordt.
          Dat kan niet, en doen alsof zou erger zijn. Dus staat hier het
          rekenwerk, met de datum erbij — een doel met een datum is iets
          om naartoe te werken, een doel zonder datum is een wens. */}
      {plan.goalPath?.known && plan.goalPath.required && !plan.goalPath.race?.reachable && (
        <>
          <div className="os-section-label">Je doel van {plan.goalPath.target.tijd}</div>
          <div className="os-card" style={{ marginBottom: 12,
            borderLeft: '3px solid var(--sage)' }} data-doelpad={plan.goalPath.required}>
            <div style={{ fontSize: 12, lineHeight: 1.55 }}>{plan.goalPath.line}</div>
            <div style={{ display: 'flex', gap: 14, marginTop: 8, flexWrap: 'wrap' }}>
              {[['je staat op', plan.goalPath.current],
                ['je beste', plan.goalPath.best],
                ['nodig', plan.goalPath.required]].map(([l, v]) => (
                <div key={l}>
                  <div style={{ fontSize: 9.5, color: 'var(--ghost)', fontWeight: 700,
                    textTransform: 'uppercase', letterSpacing: '0.4px' }}>{l}</div>
                  <div style={{ fontSize: 15, fontWeight: 800,
                    fontFamily: 'var(--font-serif)' }}>{v}</div>
                </div>
              ))}
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.5, marginTop: 7,
              paddingTop: 6, borderTop: '1px solid var(--border)' }}>
              Op {formatNLLong(plan.goalPath.race?.date)} zit er{' '}
              <strong>{plan.goalPath.fmt.time(plan.goalPath.race?.time)}</strong> in. Het doel
              zelf is niet onmogelijk — de datum is te vroeg. Dit is geen reden om hem te
              verlagen; het is een reden om hem een datum te geven.
            </div>
            {plan.goalPath.levers.length > 0 && (
              <div style={{ marginTop: 8, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                <div style={{ fontSize: 10, color: 'var(--ghost)', fontWeight: 700,
                  textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: 4 }}>
                  Wat de datum werkelijk verzet
                </div>
                {plan.goalPath.levers.map(k => (
                  <div key={k.id} data-doelknop={k.id} style={{ marginBottom: 6 }}>
                    <div style={{ fontSize: 11.5, fontWeight: 700, lineHeight: 1.4 }}>
                      {k.label} — <span style={{ color: 'var(--sage)' }}>
                        {plan.goalPath.fmt.maand(k.datum)}</span>
                    </div>
                    <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.45 }}>
                      {k.effect}. {k.waarom}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* ── Doel tegen uitkomst, per training ─────────────────
          Zij vroeg om "een tabel per training met doel hartslag en tempo
          en wat mijn hartslag en tempo was in die training". Dat bestond
          nergens: het plan loopt van vandaag vooruit, dus gelopen
          trainingen stonden er niet in, en het voorschrift van een
          voorbije dag werd niet bewaard. Zonder deze tabel is niet te
          zien of een plan werkt — alleen of het bestaat.

          Het doel per rij is gereconstrueerd met de gegevens van de dag
          ervóór. Rekenen met de gegevens van vandaag zou haar prestatie
          afmeten aan een lat die achteraf is verlegd. */}
      {/* ── De racedag zelf ───────────────────────────────────
          Zij vroeg hoe ze de race moet indelen, welke hartslag ze kan
          vasthouden zonder te verzuren, en hoe lang ze het volhoudt als
          ze er op het eind overheen gaat. Alle drie te beantwoorden uit
          haar eigen metingen van de laatste weken; zie raceDag.js. */}
      {plan.raceDag?.known && (
        <>
          <div className="os-section-label">Zaterdag indelen</div>
          <div className="os-card" style={{ marginBottom: 12,
            borderLeft: '3px solid var(--clay)' }} data-racedag={plan.raceDag.opDrempel}>
            <div style={{ fontSize: 12, lineHeight: 1.55, fontWeight: 600 }}>
              {plan.raceDag.kop}
            </div>

            <div style={{ display: 'flex', gap: 14, marginTop: 8, flexWrap: 'wrap' }}>
              {/* Als zij een tempoband koos, is dát het plan — dan hoort de
                  projectie van de laatste tijdrit hier niet bovenaan te
                  staan, want die zei 41:52 en spreekt de kop tegen. */}
              {(plan.raceDag.band?.known
                ? [['doeltijd', plan.raceDag.band.totaal],
                  ['tempo', `${plan.raceDag.band.tempoGem}/km`],
                  ['hartslag', `${plan.raceDag.band.gemRace.hr} gem`],
                  // Zonder recente tijdrit is er niets om naast te zetten,
                  // en dan hoort er geen leeg vak te staan.
                  ...(plan.raceDag.verwacht
                    ? [['tijdrit zei', plan.raceDag.verwacht.reeel]] : [])]
                : [['verwacht', plan.raceDag.verwacht.reeel],
                  ['tempo', `${plan.raceDag.verwacht.reeelTempo}/km`],
                  ['drempel', plan.raceDag.opDrempel],
                  ['reserve', plan.raceDag.reserve.known
                    ? `${plan.raceDag.reserve.meters} m` : '—']]).map(([l, v]) => (
                  <div key={l}>
                    <div style={{ fontSize: 9.5, color: 'var(--ghost)', fontWeight: 700,
                      textTransform: 'uppercase', letterSpacing: '0.4px' }}>{l}</div>
                    <div style={{ fontSize: 15, fontWeight: 800,
                      fontFamily: 'var(--font-serif)' }}>{v}</div>
                  </div>
                ))}
            </div>

            <div style={{ overflowX: 'auto', margin: '10px -2px 0' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11,
                fontVariantNumeric: 'tabular-nums' }}>
                <thead>
                  <tr style={{ color: 'var(--ghost)', fontSize: 9.5, fontWeight: 700,
                    textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                    {['vanaf', 'grond', 'tempo', 'hr tot', ''].map((k, i) => (
                      <th key={k + i} style={{ textAlign: i <= 1 || i === 4 ? 'left' : 'right',
                        padding: '0 5px 5px 0', whiteSpace: 'nowrap',
                        borderBottom: '1px solid var(--border)' }}>{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {plan.raceDag.km.map(k => (
                    <tr key={k.nr} data-racekm={k.nr}
                      style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '5px 5px 5px 0', whiteSpace: 'nowrap',
                        fontWeight: k.sprint ? 800 : 400 }}>
                        {k.sprint ? `${Math.round(k.km * 1000)} m`
                          : k.vanaf != null ? `km ${k.vanaf}` : `km ${k.nr}`}
                      </td>
                      {/* Welke ondergrond: het verschil tussen 7:01 en 6:27
                          is het terrein en niet haar inspanning, en zonder
                          dit label leest de kolom als wisselvallig. */}
                      <td style={{ padding: '5px 5px 5px 0', fontSize: 9.5,
                        color: 'var(--ghost)', textTransform: 'uppercase',
                        letterSpacing: '0.3px', whiteSpace: 'nowrap' }}
                      data-racesoort={k.soort || ''}>{k.soort || ''}</td>
                      <td style={{ textAlign: 'right', padding: '5px 5px 5px 0',
                        fontWeight: 700 }}>{k.pace}</td>
                      <td style={{ textAlign: 'right', padding: '5px 5px 5px 0',
                        color: k.hrTot ? 'var(--sub)' : 'var(--clay)' }}
                      title={k.hrBron ? `${k.hrBron.naam} 2023: hartslag ${k.hrBron.hr}` : ''}>
                        {k.hrTot ?? 'vrij'}
                      </td>
                      <td style={{ padding: '5px 0 5px 8px', fontSize: 10.5,
                        color: 'var(--sub)', lineHeight: 1.4 }}>{k.wat}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* ── Waar de hartslagschatting op rust ──────────────────
                Zij vroeg: op welke hartslag kom ik op 6:30 tot 7:00 uit?
                Het antwoord is een schatting, en dan hoort eronder te
                staan waarop. Dit zijn haar eigen blokken; niemand anders
                kan zeggen wat zand haar kost. */}
            {plan.raceDag.band?.known && plan.raceDag.band.hr.known && (
              <div style={{ marginTop: 10, paddingTop: 8,
                borderTop: '1px solid var(--border)' }} data-raceband>
                <div style={{ fontSize: 9.5, color: 'var(--ghost)', fontWeight: 700,
                  textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  Hartslag op dit tempo
                </div>
                <div style={{ fontSize: 11, lineHeight: 1.5, marginTop: 3,
                  color: 'var(--sub)' }}>
                  Je racegemiddelde komt uit op{' '}
                  <strong>{plan.raceDag.band.gemRace.hr}</strong>, het midden van drie
                  bronnen die elk iets anders weten:
                </div>
                <ul style={{ fontSize: 10.5, lineHeight: 1.5, margin: '4px 0 0',
                  paddingLeft: 16, color: 'var(--sub)' }} data-hrbronnen>
                  {plan.raceDag.band.gemRace.bronnen.map(b => (
                    <li key={b.id}>{b.wat}</li>
                  ))}
                </ul>
                <div style={{ fontSize: 10.5, lineHeight: 1.5, marginTop: 5,
                  color: 'var(--sub)' }}>
                  Het verloop per kilometer is niet door mij gekozen maar het verloop
                  dat je zélf liep op dit parcours in 2023: laag op de verharde start,
                  gelijk op het strand, hoger in het duin, hoogst in het slot. Die vorm
                  is geschaald naar je niveau van nu.
                </div>
                <div style={{ fontSize: 11, lineHeight: 1.5, marginTop: 5,
                  color: 'var(--sub)' }}>
                  {plan.raceDag.band.hr.uitleg}
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
                  {plan.raceDag.band.hr.metingen.map(m => (
                    <div key={m.date + m.pace} style={{ fontSize: 10,
                      color: 'var(--sub)', background: 'var(--wash)',
                      padding: '3px 7px', borderRadius: 4 }} data-raceblok={m.pace}>
                      {m.date.slice(8)}-{m.date.slice(5, 7)} · {m.pace}/km · hr {m.hr}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── De cyclus op de racedag ───────────────────────────
                Zij vroeg: hoe loop ik zaterdag qua cyclus, op basis van
                eerdere data. De app kende haar cyclusdag al, maar had
                nooit gemeten wat een fase haar kost. */}
            {plan.raceCyclus?.known && (
              <div style={{ marginTop: 10, paddingTop: 8,
                borderTop: '1px solid var(--border)' }}
              data-cyclus={plan.raceCyclus.dag}>
                <div style={{ fontSize: 9.5, color: 'var(--ghost)', fontWeight: 700,
                  textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  Je cyclus op de racedag
                </div>
                <div style={{ fontSize: 11.5, lineHeight: 1.5, marginTop: 3 }}
                  data-cyclusoordeel>
                  {plan.raceCyclus.oordeel}
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11,
                  marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>
                  <thead>
                    <tr style={{ color: 'var(--ghost)', fontSize: 9,
                      textTransform: 'uppercase', letterSpacing: '0.3px' }}>
                      <th style={{ textAlign: 'left', padding: '0 6px 3px 0',
                        borderBottom: '1px solid var(--border)' }}>fase</th>
                      <th style={{ textAlign: 'right', padding: '0 6px 3px 0',
                        borderBottom: '1px solid var(--border)' }}>sessies</th>
                      <th style={{ textAlign: 'right', padding: '0 0 3px',
                        borderBottom: '1px solid var(--border)' }}>kosten</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.raceCyclus.fasen.map(f => {
                      const nu = f.fase === plan.raceCyclus.fase;
                      return (
                        <tr key={f.fase} data-cyclusfase={f.fase}
                          style={{ fontWeight: nu ? 800 : 400,
                            color: f.genoeg ? 'inherit' : 'var(--ghost)' }}>
                          <td style={{ padding: '3px 6px 3px 0' }}>
                            {f.fase}{nu ? ' ←' : ''}
                          </td>
                          <td style={{ textAlign: 'right', padding: '3px 6px 3px 0' }}>
                            {f.sessies}
                          </td>
                          <td style={{ textAlign: 'right', padding: '3px 0' }}>
                            {f.versusBeste === 0 ? 'maatstaf'
                              : `${f.versusBeste > 0 ? '+' : '−'}`
                                + `${String(Math.abs(f.versusBeste)).replace('.', ',')}%`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div style={{ fontSize: 9.5, lineHeight: 1.45, marginTop: 4,
                  color: 'var(--ghost)' }}>
                  Kosten is hartslag per eenheid snelheid: hoeveel slagen een fase je
                  vraagt voor hetzelfde tempo. Grijze regels hebben te weinig sessies om
                  op te rekenen. Over {plan.raceCyclus.cycli} cycli.
                </div>
              </div>
            )}

            {/* ── Hoe bekend is dit hartslaggebied voor haar? ────────
                Hier stond met de hand ingetikt dat haar langste blok
                boven 165 drieënhalve minuut was. Dat getal hoorde bij 170
                en stelde haar zwakker voor dan ze is. Nu gerekend. */}
            {plan.raceDag.band?.known && plan.raceDag.band.boven?.known && (
              <div style={{ marginTop: 10, paddingTop: 8,
                borderTop: '1px solid var(--border)' }} data-bovengrens>
                <div style={{ fontSize: 9.5, color: 'var(--ghost)', fontWeight: 700,
                  textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  Hoe bekend is dit gebied voor je
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11,
                  marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>
                  <tbody>
                    {plan.raceDag.band.boven.grenzen.map(g => (
                      <tr key={g.grens} data-boven={g.grens}>
                        <td style={{ padding: '2px 8px 2px 0', color: 'var(--sub)' }}>
                          boven {g.grens}
                        </td>
                        <td style={{ padding: '2px 8px 2px 0', textAlign: 'right',
                          fontWeight: 700 }}>
                          {Math.round(g.totaalSec / 60)} min
                        </td>
                        <td style={{ padding: '2px 0', textAlign: 'right',
                          color: 'var(--sub)' }}>
                          langste {(g.langsteSec / 60).toFixed(1).replace('.', ',')} min
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ fontSize: 10.5, lineHeight: 1.5, marginTop: 5,
                  color: 'var(--sub)' }}>
                  Je liep de halve hier in 2023 op hartslag 167 gemiddeld en de 10 km in
                  2024 op 171, en je 5 km van augustus 2024 op 176. Je hart kan dit
                  gebied aan — je tikte op 29-11 nog 190 aan. De vraag is hoe lang je er
                  kunt blijven, en dat lees je hierboven af. Dát is het vraagteken van
                  zaterdag, niet het tempo.
                </div>
                <div style={{ fontSize: 9.5, lineHeight: 1.45, marginTop: 4,
                  color: 'var(--ghost)' }}>
                  Gerekend over {plan.raceDag.band.boven.sessies} sessies met blokdata in
                  de laatste {plan.raceDag.band.boven.venster} dagen. Staan er meer
                  trainingen in je Strava dan in de app, dan wordt dit nauwkeuriger.
                </div>
              </div>
            )}

            {/* Haar eigen doeltijd ernaast, met wat de meting ervan vindt.
                Niet wegmoffelen en niet stilzwijgend overnemen. */}
            {/* Ook zonder recente tijdrit hoort de band hier te staan: zij
                koos hem zelf en hij heeft die meting niet nodig. */}
            {(plan.raceDag.doel || plan.raceDag.band?.known) && (
              <div style={{ marginTop: 10, paddingTop: 8,
                borderTop: '1px solid var(--border)' }}
              data-racedoel={plan.raceDag.doel?.pace || plan.raceDag.band?.band.midden}>
                {/* ── Eén doel, niet twee ───────────────────────────
                    Hier stond "Jouw doel: 35:00 · 7:00/km" onder een kop
                    die 33:44 zei. Dat leest als twee doelen die ruziën,
                    terwijl 35:00 gewoon de langzame rand van haar eigen
                    band is: 7:00/km is de onderkant, 6:30 de bovenkant.
                    Dus staat de band er nu als band. */}
                <div style={{ fontSize: 10, color: 'var(--ghost)', fontWeight: 700,
                  textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: 3 }}>
                  {plan.raceDag.band?.known
                    ? `Jouw band: ${plan.raceDag.band.band.van}–${plan.raceDag.band.band.tot}/km`
                    : `Jouw doel: ${plan.raceDag.doel.tijd} · ${plan.raceDag.doel.pace}/km`}
                </div>
                {plan.raceDag.band?.known && (
                  <div style={{ fontSize: 11.5, lineHeight: 1.5, marginBottom: 4 }}>
                    {`Dat is ${plan.raceDag.band.totaal} als je in het midden uitkomt`}
                    {plan.raceDag.doel
                      ? `, en ${plan.raceDag.doel.tijd} op de langzame rand. Allebei `
                        + 'binnen je doel.'
                      : '. De snelle rand van je band is 32:30.'}
                  </div>
                )}
                {plan.raceDag.doel && (
                  <div style={{ fontSize: 11.5, lineHeight: 1.5 }}>
                    {plan.raceDag.doel.regel}
                  </div>
                )}
              </div>
            )}

            {/* Het parcours, gemeten door haarzelf. Per ondergrond, want
                welke stukken in de 5 km liggen weten we niet. */}
            {plan.raceDag.terrein && (
              <div style={{ marginTop: 10, paddingTop: 8,
                borderTop: '1px solid var(--border)' }} data-terrein>
                <div style={{ fontSize: 10, color: 'var(--ghost)', fontWeight: 700,
                  textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: 4 }}>
                  Het parcours, uit je eigen race van 2023
                </div>
                {plan.raceDag.terrein.stukken.map(st => (
                  <div key={st.id} data-parcoursstuk={st.id}
                    style={{ padding: '5px 0', borderTop: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between',
                      alignItems: 'baseline', gap: 8, fontVariantNumeric: 'tabular-nums' }}>
                      <span style={{ fontSize: 11.5, fontWeight: 700 }}>{st.naam}</span>
                      <span style={{ fontSize: 10.5, color: 'var(--sub)',
                        whiteSpace: 'nowrap' }}>
                        {fmtPace(st.paceMin)}/km · hr {st.hr}
                        {st.klimM ? ` · +${st.klimM} m` : ''}
                      </span>
                    </div>
                    <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.45,
                      marginTop: 1 }}>{st.wat}</div>
                  </div>
                ))}
                <div style={{ fontSize: 9.5, color: 'var(--ghost)', lineHeight: 1.45,
                  marginTop: 6 }}>
                  Gemeten op {plan.raceDag.terrein.bron.datum.slice(8)}-
                  {plan.raceDag.terrein.bron.datum.slice(5, 7)}-
                  {plan.raceDag.terrein.bron.datum.slice(0, 4)} tijdens je{' '}
                  {plan.raceDag.terrein.bron.race}, gemiddeld{' '}
                  {fmtPace(plan.raceDag.terrein.bron.gemiddeld.paceMin)}/km op hartslag{' '}
                  {plan.raceDag.terrein.bron.gemiddeld.hr}.{' '}
                  {plan.raceDag.terrein.bron.waarschuwing}
                </div>
              </div>
            )}

            <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.5,
              marginTop: 8, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
              {plan.raceDag.drempel.uitleg}
            </div>
            {plan.raceDag.reserve.known && (
              <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.5,
                marginTop: 5 }} data-reserve={plan.raceDag.reserve.meters}>
                {plan.raceDag.reserve.uitleg}
              </div>
            )}
            {/* De herkomstregel. Zonder recente tijdrit staat de kaart
                alleen op haar blokken, en dan hoort hier niet te staan
                dat er een tijdrit onder ligt. */}
            <div style={{ fontSize: 9.5, color: 'var(--ghost)', lineHeight: 1.45,
              marginTop: 6 }}>
              {plan.raceDag.tijdrit && plan.raceDag.verwacht ? (
                <>
                  Gebouwd op je eigen metingen van de laatste weken, met je 5 km van{' '}
                  {plan.raceDag.tijdrit.date.slice(8)}-{plan.raceDag.tijdrit.date.slice(5, 7)}
                  {' '}als vertrekpunt ({plan.raceDag.tijdrit.km} km in{' '}
                  {Math.round(plan.raceDag.tijdrit.min)} min op hartslag{' '}
                  {plan.raceDag.tijdrit.hr}). Zonder taper zou dat{' '}
                  {plan.raceDag.verwacht.basis} zijn; met alles mee{' '}
                  {plan.raceDag.verwacht.beste}.
                </>
              ) : (
                <>
                  Gebouwd op je eigen blokken van de laatste weken. Er ligt geen recente
                  inspanning van bijna vijf kilometer onder, dus hier staat geen
                  voorspelde eindtijd — alleen hoe je de band die je koos verdeelt.
                </>
              )}
            </div>
          </div>
        </>
      )}

      {/* ── Waarom staat de volgende loop daar ────────────────
          Zij vroeg: "waarom staat er nu zondag pas weer een trainingsrun
          klaar in plaats van vrijdag? Volgens mij kom je zo niet aan de 4
          per week." Ze had op allebei gelijk, en het antwoord stond
          nergens: haar weekplafond staat op drie, en drie loopdagen in
          een week van zeven kunnen rekenkundig niet om de dag. Dat hoort
          hier te staan, naast het schema waar ze naar kijkt — niet
          verstopt in een knop verderop. */}
      {plan.cadans && (
        <>
          <div className="os-section-label">{plan.cadans.kop}</div>
          <div className="os-card" style={{ marginBottom: 12,
            borderLeft: `3px solid ${plan.cadans.omDeDag ? 'var(--sage)' : 'var(--clay)'}` }}
            data-cadans={plan.cadans.plafond}
            data-cadans-omdedag={plan.cadans.omDeDag ? '1' : '0'}>
            <div style={{ fontSize: 12, lineHeight: 1.55 }}>{plan.cadans.uitleg}</div>

            <div style={{ display: 'flex', gap: 14, marginTop: 8, flexWrap: 'wrap' }}>
              {[['plafond', `${plan.cadans.plafond}/week`],
                ['grootste gat', plan.cadans.grootsteGat != null
                  ? `${plan.cadans.grootsteGat} ${plan.cadans.grootsteGat === 1 ? 'dag' : 'dagen'}`
                  : '—']].map(([l, v]) => (
                  <div key={l}>
                    <div style={{ fontSize: 9.5, color: 'var(--ghost)', fontWeight: 700,
                      textTransform: 'uppercase', letterSpacing: '0.4px' }}>{l}</div>
                    <div style={{ fontSize: 15, fontWeight: 800,
                      fontFamily: 'var(--font-serif)' }}>{v}</div>
                  </div>
                ))}
            </div>

            {plan.cadans.winst && (
              <div style={{ fontSize: 11.5, lineHeight: 1.5, marginTop: 8, paddingTop: 6,
                borderTop: '1px solid var(--border)' }} data-cadans-winst>
                {plan.cadans.winst}
              </div>
            )}

            {plan.cadans.poort && (
              <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.5,
                marginTop: 6 }} data-cadans-poort>
                {plan.cadans.poort.regel}
              </div>
            )}

            {!plan.cadans.omDeDag && (
              <button type="button" data-cadans-knop
                onClick={() => zetDoel({ metric: 'run_days_week', value: 4 })}
                className="os-btn-save"
                style={{ marginTop: 8, padding: '7px 14px', fontSize: 11.5 }}>
                Zet het plafond op 4 loopdagen
              </button>
            )}

            <div style={{ fontSize: 9.5, color: 'var(--ghost)', lineHeight: 1.45,
              marginTop: 7 }}>
              {plan.cadans.nuance}
            </div>
          </div>
        </>
      )}

      {volledig.known && (
        <>
          <div className="os-section-label">Elke training tot Ameland</div>
          <div className="os-card" style={{ marginBottom: 12 }}
            data-sessietabel={volledig.rows.length}
            data-tegaan={volledig.teGaan}>
            <div style={{ overflowX: 'auto', margin: '0 -2px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11,
                fontVariantNumeric: 'tabular-nums' }}>
                <thead>
                  <tr style={{ color: 'var(--ghost)', fontSize: 9.5, fontWeight: 700,
                    textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                    {['datum', 'doel HR', 'jouw HR', 'doeltempo', 'jouw tempo', 'blok',
                      'kracht']
                      .map((k, i) => (
                        <th key={k + i} style={{ textAlign: i === 0 ? 'left' : 'right',
                          padding: '0 5px 5px 0', whiteSpace: 'nowrap',
                          borderBottom: '1px solid var(--border)' }}>{k}</th>
                      ))}
                  </tr>
                </thead>
                <tbody>
                  {volledig.rows.map(r => {
                    const komt = r.status === 'gepland' || r.status === 'vandaag';
                    const vandaag = r.status === 'vandaag';
                    return (
                      <tr key={r.date} data-sessierij={r.date} data-rijstatus={r.status}
                        style={{ borderBottom: '1px solid var(--border)',
                          background: vandaag ? 'var(--wash, rgba(0,0,0,0.03))' : undefined }}>
                        <td style={{ padding: '5px 5px 5px 0', whiteSpace: 'nowrap',
                          fontWeight: vandaag || r.isRace ? 800 : 400,
                          color: komt && !vandaag && !r.isRace ? 'var(--sub)' : undefined }}>
                          {/* Dit is het scherm waar zij naar kijkt als haar
                              iets opvalt. Dan hoort de weg naar de correctie
                              daar te beginnen, en niet drie tabs verderop
                              onder een kop die "verwijderen" heet. */}
                          {onWijzigTraining && (r.status === 'gelopen' || r.status === 'onmeetbaar')
                            ? (
                              <button type="button" data-wijzig-training={r.date}
                                onClick={() => onWijzigTraining(r.date)}
                                title="Gegevens van deze training wijzigen"
                                style={{ background: 'none', border: 'none', padding: 0,
                                  font: 'inherit', color: 'inherit', cursor: 'pointer',
                                  textDecoration: 'underline',
                                  textDecorationStyle: 'dotted',
                                  textUnderlineOffset: 3 }}>
                                {r.date.slice(8)}-{r.date.slice(5, 7)}
                              </button>
                            )
                            : <>{r.date.slice(8)}-{r.date.slice(5, 7)}</>}
                          {r.dayShort ? <span style={{ color: 'var(--ghost)', fontWeight: 400,
                            fontSize: 9.5, marginLeft: 3 }}>{r.dayShort}</span> : null}
                          {(() => {
                            const merk = r.hrSuspect ? 'meting?'
                              : r.uitbijter ? 'uitbijter'
                                : r.gated ? 'op slot'
                                  : r.isRace ? 'race' : null;
                            return merk ? (
                              <span data-rijmerk={merk} style={{ display: 'block',
                                fontSize: 9, color: 'var(--ghost)', fontWeight: 400 }}>
                                {merk}
                              </span>
                            ) : null;
                          })()}
                        </td>
                        {r.status === 'onmeetbaar' ? (
                          <td colSpan={6} style={{ padding: '5px 0', textAlign: 'right',
                            color: 'var(--ghost)', fontSize: 10.5 }}>
                            niet te meten
                          </td>
                        ) : (
                          <>
                            <td style={{ textAlign: 'right', padding: '5px 5px 5px 0',
                              color: 'var(--sub)' }}>{r.doelHr ?? '—'}</td>
                            <td style={{ textAlign: 'right', padding: '5px 5px 5px 0',
                              fontWeight: 700,
                              color: (r.hrSuspect || r.uitbijter) ? 'var(--ghost)'
                                : r.teHard ? 'var(--clay)' : 'var(--sage)' }}>
                              {r.echteHr ?? <span style={{ color: 'var(--ghost)',
                                fontWeight: 400 }}>·</span>}
                              {r.echteHr != null && (
                                <span style={{ fontWeight: 400, fontSize: 9.5,
                                  color: 'var(--ghost)', marginLeft: 2 }}>
                                  {r.hrDelta > 0 ? `+${r.hrDelta}` : r.hrDelta}
                                </span>
                              )}
                            </td>
                            <td style={{ textAlign: 'right', padding: '5px 5px 5px 0',
                              color: 'var(--sub)' }}>
                              {r.doelTempo != null ? fmtPace(r.doelTempo) : '—'}
                            </td>
                            <td style={{ textAlign: 'right', padding: '5px 5px 5px 0',
                              fontWeight: 700 }}>
                              {r.echtTempo != null ? fmtPace(r.echtTempo)
                                : <span style={{ color: 'var(--ghost)', fontWeight: 400 }}>·</span>}
                            </td>
                            <td style={{ textAlign: 'right', padding: '5px 5px 5px 0',
                              color: 'var(--sub)' }}>{r.blokWeergave ?? '—'}</td>
                            {/* Heb ik die dag ook kracht gedaan? Zwaar, een
                                volwaardige sessie en het circuit van acht
                                minuten zijn niet hetzelfde ding, en juist dat
                                verschil bepaalt haar loopeconomie — dus staan
                                ze er los, niet als één vinkje. */}
                            <td data-kracht={r.kracht?.weergave || 'geen'}
                              style={{ textAlign: 'right', padding: '5px 5px 5px 0',
                                fontSize: 9.5, whiteSpace: 'nowrap',
                                color: r.kracht?.soort === 'zwaar' ? 'var(--sage)'
                                  : r.kracht?.gedaan ? 'var(--sub)' : 'var(--ghost)' }}>
                              {r.kracht?.weergave ?? '·'}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.5,
              marginTop: 8, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
              {volledig.samenvatting}
            </div>
            <div style={{ fontSize: 9.5, color: 'var(--ghost)', lineHeight: 1.45,
              marginTop: 5 }}>
              Van je laatste trainingen tot en met de race. Een punt betekent: nog te
              lopen — zodra je hem loopt vult je eigen hartslag en tempo zich hier in,
              en schuiven de doelen eronder mee met wat je dan blijkt te kunnen. Je
              hartslag staat rood als je boven de band zat en groen als je erbinnen
              bleef; het getal erachter is hoeveel slagen je ernaast zat. Bij gelopen
              trainingen is het doeltempo het doel zoals het op die dag gold, gerekend
              met de gegevens van de dag ervóór. Blok is je langste aaneengesloten
              loopblok, niet de sessieduur; 5×2′ is een intervalsessie. Kracht komt uit
              al je bronnen samen: een zware sessie, een gewone, of het circuit van acht
              minuten. Klopt er iets niet aan een gelopen training? Tik op de datum — dan
              kun je de gegevens daar aanpassen.
            </div>
          </div>
        </>
      )}

      {/* ── Wat er aan de volgende trainingen moet veranderen ──
          Zij vroeg: "geef per volgende training aan wat er aangepast moet
          worden om dat doel van 35 min Ameland te halen". Hier staat één
          knop per training — de bindende, in de volgorde hartslag,
          frequentie, bloklengte, kracht. Die volgorde is de inhoud:
          zolang elke sessie boven VT1 ligt, levert meer volume of meer
          kracht niets op. */}
      {bij.known && (
        <>
          <div className="os-section-label">Wat je volgende trainingen anders moeten</div>
          <div className="os-card" style={{ marginBottom: 12,
            borderLeft: '3px solid var(--clay)' }} data-bijsturing={bij.items.length}>
            {bij.items.map(i => (
              <div key={i.date} data-bijstuur={i.date}
                style={{ paddingBottom: 8, marginBottom: 8,
                  borderBottom: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between',
                  alignItems: 'baseline', gap: 8 }}>
                  <div style={{ fontSize: 11.5, fontWeight: 700 }}>
                    {i.dayShort} {i.date.slice(8)}-{i.date.slice(5, 7)}
                    {i.rol ? <span style={{ fontWeight: 400, color: 'var(--ghost)' }}>
                      {' '}· {i.rol}</span> : null}
                  </div>
                  <div style={{ fontSize: 9.5, color: 'var(--ghost)', fontWeight: 700,
                    textTransform: 'uppercase', letterSpacing: '0.4px',
                    whiteSpace: 'nowrap' }}>{i.knop}</div>
                </div>
                <div style={{ fontSize: 10.5, color: 'var(--sub)', marginTop: 2,
                  fontVariantNumeric: 'tabular-nums' }}>
                  hartslag {i.doelHr}
                  {i.doelTempo != null ? ` · ${fmtPace(i.doelTempo)}/km` : ''}
                  {i.blokMin != null ? ` · blok ${i.blokMin}′` : ''}
                </div>
                <div style={{ fontSize: 11.5, lineHeight: 1.5, marginTop: 4 }}>
                  {i.aanpassing}
                </div>
                {i.waarom && (
                  <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.5,
                    marginTop: 4 }}>{i.waarom}</div>
                )}
              </div>
            ))}
            {bij.kader && (
              <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.5 }}>
                {bij.kader}
              </div>
            )}
          </div>
        </>
      )}

      {/* ── De weken ───────────────────────────────────────── */}
      <div className="os-section-label">De weken</div>
      <div className="os-card" style={{ marginBottom: 12 }} data-weken={plan.weeks.length}>
        {plan.weeks.map(w => (
          <div key={w.index} data-week={w.index}
            style={{ display: 'flex', gap: 8, padding: '4px 0',
              borderTop: w.index === plan.weeks[0].index ? 'none' : '1px solid var(--border)' }}>
            <span style={{ width: 86, fontSize: 10.5, color: 'var(--ghost)',
              fontVariantNumeric: 'tabular-nums' }}>
              {w.from.slice(8)}-{w.from.slice(5, 7)} → {w.to.slice(8)}-{w.to.slice(5, 7)}
            </span>
            <span style={{ flex: 1, fontSize: 11.5, fontWeight: 700 }}>{w.phaseLabel}</span>
            <span style={{ fontSize: 11, color: 'var(--sub)' }}>
              {w.runs}× lopen · {w.strength}× kracht · {w.minutes} min
            </span>
          </div>
        ))}
        <div style={{ fontSize: 10.5, color: 'var(--ghost)', lineHeight: 1.5, marginTop: 6,
          paddingTop: 6, borderTop: '1px solid var(--border)' }}>
          {Object.values(FASE).filter(f => plan.weeks.some(w => w.phase === f.id))
            .map(f => `${f.label}: ${f.doel}`).join(' · ')}
        </div>
      </div>

      {/* ── Wat er na een ruil niet meer klopt ─────────────── */}
      {plan.warnings?.length > 0 && (
        <div className="os-card" style={{ marginBottom: 12,
          borderLeft: '3px solid var(--gold)' }} data-waarschuwingen={plan.warnings.length}>
          <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--ghost)',
            letterSpacing: '0.4px', marginBottom: 4 }}>
            WAT OPVALT AAN DE INDELING
          </div>
          {plan.warnings.map(w => (
            <div key={w.id} data-waarschuwing={w.id}
              style={{ fontSize: 11.5, lineHeight: 1.5, marginBottom: 4 }}>
              <span style={{ fontWeight: 700,
                color: w.level === 'let op' ? 'var(--rust)' : 'var(--sub)' }}>
                {w.level}:
              </span>{' '}{w.text}
            </div>
          ))}
          <div style={{ fontSize: 10, color: 'var(--ghost)', lineHeight: 1.45, marginTop: 4 }}>
            Niets hiervan blokkeert iets — jij beslist. Dit staat er zodat je weet wat een
            ruil met de rest van de week doet.
          </div>
        </div>
      )}

      {/* ── Gewicht: het voordeel én de kosten ─────────────── */}
      {plan.weight?.known && (
        <>
          <div className="os-section-label">Gewicht</div>
          <div className="os-card" style={{ marginBottom: 12 }} data-gewicht>
            <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
              <span style={{ fontSize: 18, fontWeight: 900,
                fontFamily: 'var(--font-serif)' }}>{plan.weight.current} kg</span>
              <span style={{ fontSize: 11.5, color: 'var(--sub)', flex: 1 }}>
                {plan.weight.target != null
                  ? `doel ${plan.weight.target} kg · nog ${plan.weight.toGo} kg`
                  : 'geen doelgewicht ingesteld'}
              </span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--sub)', marginTop: 3 }}>
              {plan.weight.rateNote}{plan.weight.rateVerdict ? ` — ${plan.weight.rateVerdict}` : ''}
            </div>

            {plan.weight.tradeoff && (
              <div style={{ marginTop: 7, fontSize: 11.5, lineHeight: 1.55 }}
                data-gewicht-afweging>
                <div style={{ color: 'var(--sage)' }}>{plan.weight.tradeoff.totalLine}</div>
                {plan.weight.tradeoff.raceLine && (
                  <div style={{ color: 'var(--sub)' }}>{plan.weight.tradeoff.raceLine}</div>
                )}
                <div style={{ color: 'var(--rust)', marginTop: 3 }}>
                  {plan.weight.tradeoff.costLine}
                </div>
                <div style={{ color: 'var(--text)', marginTop: 3, fontWeight: 600 }}>
                  {plan.weight.tradeoff.advice}
                </div>
              </div>
            )}

            <div style={{ marginTop: 9, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
              <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--ghost)',
                letterSpacing: '0.4px', marginBottom: 4 }}>JOUW KEUZE</div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <label style={{ fontSize: 11.5 }}>doel</label>
                <input type="number" step="0.5" data-gewicht-doel
                  defaultValue={plan.weight.target ?? ''}
                  onBlur={e => { saveWeightPhase({ target: e.target.value === '' ? null
                    : Number(e.target.value.replace(',', '.')) }); setTick(t => t + 1); }}
                  style={{ width: 66, fontSize: 12, padding: '4px 6px', borderRadius: 6,
                    border: '1px solid var(--border)', background: 'var(--surface)',
                    color: 'var(--text)' }} /> kg
                {[[GEWICHTSFASE.AFVALLEN, 'nu afvallen'],
                  [GEWICHTSFASE.BEHOUD, `onderhoud tot ${plan.raceDate.slice(8)}-${plan.raceDate.slice(5, 7)}`]]
                  .map(([id, lab]) => (
                    <button key={id} type="button" data-gewichtsfase={id}
                      className={`os-toggle-chip ${plan.weight.phase === id ? 'active green' : ''}`}
                      onClick={() => {
                        saveWeightPhase({ phase: plan.weight.phase === id ? null : id,
                          holdUntil: id === GEWICHTSFASE.BEHOUD ? plan.raceDate : null });
                        setTick(t => t + 1);
                      }} style={{ fontSize: 11 }}>{lab}</button>
                  ))}
              </div>
              {plan.fuel?.why && (
                <div style={{ fontSize: 11, color: 'var(--sub)', lineHeight: 1.5, marginTop: 5 }}
                  data-brandstof={plan.fuel.phase}>
                  {plan.fuel.why}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ── Geschiedenis aanvullen ─────────────────────────── */}
      <BackfillPanel logs={logs} currentDate={currentDate} saveField={saveField} />

      {/* ── De knoppen waaraan je kunt draaien ─────────────── */}
      <div className="os-section-label">Waar je aan kunt draaien</div>
      <div className="os-card" style={{ marginBottom: 12 }} data-knoppen={plan.levers.length}>
        {plan.levers.map(k => (
          <div key={k.id} data-knop={k.id}
            style={{ padding: '6px 0', borderTop: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'baseline' }}>
              <span style={{ fontSize: 12, fontWeight: 800, flex: 1 }}>{k.label}</span>
              <span style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: '0.3px',
                color: k.status === 'goed' ? 'var(--sage)' : 'var(--gold)' }}>
                {k.status === 'goed' ? 'STAAT GOED' : 'HIER VALT WINST'}
              </span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text)', lineHeight: 1.5 }}>
              nu: {k.stand}
            </div>
            <div style={{ fontSize: 11, color: 'var(--sage)', lineHeight: 1.5 }}>
              doel: {k.doel}
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--sub)', lineHeight: 1.45 }}>
              {k.waarom}
            </div>
            {/* Een knop waaraan je werkelijk kunt draaien, in plaats van
                een advies dat je elders moet gaan uitvoeren. */}
            {k.actie && (
              <button type="button" data-knop-actie={k.actie.id}
                onClick={() => zetDoel(k.actie)}
                style={{ marginTop: 5, padding: '5px 10px', borderRadius: 6,
                  border: '1px solid var(--sage)', background: 'transparent',
                  color: 'var(--sage)', fontSize: 11, fontWeight: 800,
                  cursor: 'pointer' }}>
                {k.actie.label}
              </button>
            )}
          </div>
        ))}
      </div>

      {/* ── Dag voor dag ───────────────────────────────────── */}
      <div className="os-section-label" style={{ display: 'flex',
        justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span>Dag voor dag</span>
        <button type="button" onClick={() => setAlles(v => !v)} data-toon-alles
          style={{ background: 'none', border: 'none', color: 'var(--sage)',
            fontSize: 11, fontWeight: 700, cursor: 'pointer', padding: 0 }}>
          {alles ? 'alleen vanaf vandaag' : 'ook de dagen die voorbij zijn'}
        </button>
      </div>
      {zichtbaar.map(d => (
        <DagKaart key={d.date} dag={d} log={logs[d.date]} onSave={bewaar}
          openDefault={d.isToday} onRuil={ruil}
          buren={plan.days.filter(x => !x.isPast && x.date !== d.date
            && Math.abs(new Date(x.date) - new Date(d.date)) <= 4 * 86400000)} />
      ))}
    </div>
  );
}
