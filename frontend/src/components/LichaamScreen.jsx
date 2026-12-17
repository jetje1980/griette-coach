import React, { useState, useEffect, useCallback, useMemo } from 'react';
import SubTabs from './SubTabs';
import { computeNextSession } from './CoachAdvice';
import { USER, MEDS, SUPPLEMENTS, PRN_MEDS } from '../config';
import { coachPlan } from '../coachPlan';
import {
  PROGRAMS, PROGRAM_ORDER, PROGRAM_SIDE, estimatedMinutes,
  blockPosition, phaseTarget, adjustedPhase, BLOCK_WEEKS,
  PATTERN_LABELS, patternInfo, RESERVE_UITLEG,
  suggestedProgram, lastPerformance, overloadAdvice,
  upsertStrengthSession, getSessionFor, loadStrengthSessions, exerciseHistory,
  saveStrengthSessions,
} from '../data/strengthSchema';
import WorkoutForm from './WorkoutForm';
import StrengthModes from './StrengthModes';
import CycleHistory from './CycleHistory';
import { workoutOn, loadWorkouts, computePace } from '../workouts';
import { strava } from '../integrations';
import { store } from '../store';
import { weightNear } from '../bodyProgress';
import { peseState } from '../pese';
import { DAY_CONDITIONS, sessionMeta, saveSessionMeta, conditionsOf } from '../photoAnalysis';
import { cycleDayOf } from '../bodyReview';
import { todayLocal, formatNLLong } from '../datetime';
import { ingestStravaWorkouts } from '../stravaIngest';
import ExerciseTechnique from './ExerciseTechnique';
import ActivityList from './ActivityList';

import { easyHrLine } from '../hrModel';
// ── Constants ────────────────────────────────────────────────────
const MIGRAINE_TRIGGERS = [
  { id: 'hormonen',   label: 'Hormonen' },
  { id: 'slaap',      label: 'Slaap' },
  { id: 'inspanning', label: 'Inspanning' },
  { id: 'stress',     label: 'Stress' },
  { id: 'weer',       label: 'Weer' },
  { id: 'voeding',    label: 'Voeding' },
  { id: 'onbekend',   label: 'Onbekend' },
];

// De oorzaakvraag staat nu bij de dag zelf, op Vandaag; de lijst
// woont in dagvelden.js zodat beide schermen dezelfde woorden
// gebruiken.
const BEWEGING_OPTS = [
  { id: 'helpt',   label: 'Bewegen helpt / lucht op' },
  { id: 'neutraal', label: 'Maakt niet veel uit' },
  { id: 'kost',    label: 'Bewegen kost me nu' },
];

const CRAVING_OPTS = [
  { id: 'geen', label: 'Geen' }, { id: 'zoet', label: 'Zoet' },
  { id: 'zout', label: 'Zout' }, { id: 'alles', label: 'Alles' },
];

const TRAINING_ZONES = [
  { id: 'A', label: 'Zone A' }, { id: 'B', label: 'Zone B' },
  { id: 'C', label: 'Zone C' }, { id: 'rust', label: 'Rust' },
];

const SCALE3_OPTS = [
  { v: 0, label: 'Laag' }, { v: 1, label: 'Matig' },
  { v: 2, label: 'Goed' }, { v: 3, label: 'Hoog' },
];
const HERSTEL_OPTS = [
  { v: 0, label: 'Fris' }, { v: 1, label: 'Matig' }, { v: 2, label: 'PEM-achtig' },
];

const BLEEDING_OPTS = [
  { id: 'geen',     label: 'Geen' },
  { id: 'spotting', label: 'Spotting' },
  { id: 'licht',    label: 'Licht' },
  { id: 'normaal',  label: 'Normaal' },
  { id: 'zwaar',    label: 'Zwaar' },
];

const CYCLUS_OPTS = [
  { id: 'menstruatie', label: 'Menstruatie' },
  { id: 'folliculair', label: 'Folliculair' },
  { id: 'ovulatie',    label: 'Ovulatie' },
  { id: 'luteaal',     label: 'Luteaal' },
  { id: 'weet-niet',   label: 'Weet niet' },
];

// Lichaam is de detailhub voor alles fysiek. Training staat vooraan omdat
// dat het vaakst gebruikt wordt; de dagelijkse check-in zit in Body samen
// met de metingen (gewicht, bloeddruk, maten) — één plek per functie.
const SUBTABS = ['Training', 'Herstel', 'Body', 'Cyclus', 'Voeding', 'Medicatie'];

// De maten, op één plek.
//
// Deze lijst stond binnen het formulier, en saveMaten() had daarnaast een
// eigen handgeschreven rijtje velden. Die twee liepen uit elkaar: navel
// stond wél in het formulier, in de geschiedenistabel en in de tijdlijn,
// maar niet in de opslagfunctie. Je kon hem dus invullen, op "Maten
// opslaan" drukken, een bevestiging krijgen — en het getal was weg.
//
// Eén lijst, door beide gebruikt. Een veld toevoegen betekent nu ook dat
// het opgeslagen wordt; vergeten kan niet meer.
const MAAT_FIELDS = [
  { key: 'waist', label: 'Taille',
    hint: 'Smalste punt tussen ribben en heup. Ontspannen, na normale uitademing, buik niet intrekken.' },
  { key: 'navel', label: 'Navel',
    hint: 'Horizontaal exact over de navel. Zelfde condities: ontspannen, na uitademing.' },
  { key: 'hip',   label: 'Heup',
    hint: 'Breedste punt over de billen.' },
  { key: 'chest', label: 'Borst',
    hint: 'Over het volste punt, armen ontspannen langs je lichaam.' },
  { key: 'arm',   label: 'Arm',
    hint: 'Midden bovenarm, ontspannen.' },
  { key: 'thigh', label: 'Dij',
    hint: 'Breedste punt van de bovenbeen, staand met gewicht op beide benen.' },
];

const MAAT_LEEG = Object.fromEntries(MAAT_FIELDS.map(f => [f.key, '']));

// ── Helpers ──────────────────────────────────────────────────────
// De volgende sessie kwam uit "hoogste gedane nummer + 1". Dat is een
// wachtrij; de keuze komt nu uit coachPlan(), die van alle sessies leert.

function ScaleBtns({ value, opts, onSelect }) {
  return (
    <div className="os-scale-btns">
      {opts.map(o => (
        <button key={o.v} className={`os-scale-btn ${value === o.v ? 'active' : ''}`}
          onClick={() => onSelect(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function CheckItem({ checked, label, sub, onClick, colorClass = '' }) {
  return (
    <div className="os-check-item" onClick={onClick}>
      <div className={`os-check-box ${checked ? 'checked' : ''}`}>{checked ? '✓' : ''}</div>
      <div>
        <div style={{ fontSize: 14, color: colorClass && checked ? `var(--${colorClass})` : 'var(--text)' }}>{label}</div>
        {sub && <div style={{ fontSize: 12, color: 'var(--ghost)' }}>{sub}</div>}
      </div>
    </div>
  );
}

function SectionLabel({ children, style }) {
  return (
    <div className="os-section-label" style={{ marginTop: 12, ...style }}>{children}</div>
  );
}

// ── Ajovi tracker ────────────────────────────────────────────────
const AJOVI_KEY = 'gc_ajovi_next';
const AJOVI_HIST = 'gc_ajovi_history';

function nextFirstOfMonth(fromDate) {
  const d = new Date(fromDate);
  d.setMonth(d.getMonth() + 1);
  d.setDate(1);
  return d.toISOString().slice(0, 10);
}

// Historie-items: { id, date, dose, note, sideEffect, migraineContext }
// Ondersteunt historische backfill, wijzigen en verwijderen.
function loadAjoviHistory() {
  try {
    return JSON.parse(localStorage.getItem(AJOVI_HIST) || '[]')
      .map((h, i) => ({ id: h.id || `aj_${h.date}_${i}`, dose: '', note: '', ...h }))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  } catch { return []; }
}
function saveAjoviHistory(arr) {
  localStorage.setItem(AJOVI_HIST, JSON.stringify(
    [...arr].sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  ));
}

function AjoviTracker() {
  const todayStr = todayLocal();
  const [next, setNext] = useState(() => localStorage.getItem(AJOVI_KEY) || null);
  const [history, setHistory] = useState(loadAjoviHistory);
  const [form, setForm] = useState(null);   // { id?, date, dose, note, sideEffect }
  const [msg, setMsg] = useState('');
  const hist = history;

  function persistHist(arr) { saveAjoviHistory(arr); setHistory(loadAjoviHistory()); }
  function flash(t) { setMsg(t); setTimeout(() => setMsg(''), 2500); }

  function saveEntry() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date || '')) return;
    const entry = {
      id: form.id || `aj_${Date.now()}`,
      date: form.date,
      dose: form.dose || '',
      note: form.note || '',
      sideEffect: form.sideEffect || '',
      given: form.given || form.date,
    };
    persistHist([entry, ...history.filter(h => h.id !== entry.id)]);
    setForm(null);
    flash(form.id ? 'Injectie bijgewerkt' : 'Injectie toegevoegd');
  }

  function removeEntry(id) {
    if (!window.confirm('Deze injectie verwijderen?')) return;
    persistHist(history.filter(h => h.id !== id));
    flash('Verwijderd');
  }

  const daysTo = next ? Math.ceil((new Date(next) - new Date(todayStr)) / 86400000) : null;
  const isToday = daysTo === 0;
  const overdue = daysTo != null && daysTo < 0;

  function markGiven() {
    const given = next || todayStr;
    persistHist([{ id: `aj_${Date.now()}`, date: given, given: todayStr, dose: '', note: '' }, ...history]);
    const newNext = nextFirstOfMonth(given);
    localStorage.setItem(AJOVI_KEY, newNext);
    setNext(newNext);
    flash('Injectie geregistreerd');
  }

  function setNextDate() {
    const d = window.prompt('Volgende Ajovi datum (JJJJ-MM-DD):', next || todayStr);
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
      localStorage.setItem(AJOVI_KEY, d);
      setNext(d);
    }
  }

  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11, color: 'var(--ghost)', fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: 8 }}>
        Ajovi (migraine preventie)
      </div>
      {!next ? (
        <button className="os-toggle-chip" onClick={setNextDate}>Volgende prik instellen</button>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: overdue ? 'var(--alert)' : isToday ? 'var(--green)' : 'var(--text)' }}>
              {overdue ? `${Math.abs(daysTo)} dagen over tijd` : isToday ? 'Vandaag!' : `${daysTo} dagen`}
            </div>
            <div style={{ fontSize: 11, color: 'var(--ghost)' }}>{next}</div>
          </div>
          <button className="os-btn-save" style={{ marginLeft: 'auto' }} onClick={markGiven}>
            {isToday ? 'Gegeven ✓' : 'Vandaag gegeven'}
          </button>
        </div>
      )}
      {msg && <div style={{ fontSize: 12, color: 'var(--green)', fontWeight: 600, marginTop: 8 }}>{msg}</div>}

      {/* Historie — inclusief historische injecties toevoegen */}
      <div style={{ marginTop: 12 }}>
        {hist.length > 0 && (
          <div style={{ fontSize: 11, color: 'var(--ghost)', fontWeight: 700, textTransform: 'uppercase',
            letterSpacing: '0.4px', marginBottom: 4 }}>Historie ({hist.length})</div>
        )}
        {hist.slice(0, 24).map(h => (
          <div key={h.id} className="os-detail-row" style={{ fontSize: 12 }}>
            <span className="os-dk">
              {h.date}
              {h.dose ? <span style={{ color: 'var(--ghost)' }}> · {h.dose}</span> : null}
              {h.note ? <span style={{ color: 'var(--ghost)' }}> · {String(h.note).slice(0, 22)}</span> : null}
              {h.sideEffect ? <span style={{ color: 'var(--rust)' }}> · {String(h.sideEffect).slice(0, 18)}</span> : null}
            </span>
            <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <button onClick={() => setForm({ id: h.id, date: h.date, dose: h.dose || '', note: h.note || '', sideEffect: h.sideEffect || '' })}
                style={{ background: 'none', border: 'none', color: 'var(--ghost)', cursor: 'pointer', fontSize: 13 }}>✎</button>
              <button onClick={() => removeEntry(h.id)}
                style={{ background: 'none', border: 'none', color: 'var(--ghost)', cursor: 'pointer', fontSize: 15 }}>×</button>
            </span>
          </div>
        ))}

        {form ? (
          <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--divide)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 8 }}>
              <input type="date" className="os-input" value={form.date}
                onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
              <input className="os-input" placeholder="dosis (optioneel)" value={form.dose}
                onChange={e => setForm(f => ({ ...f, dose: e.target.value }))} />
            </div>
            <input className="os-input" placeholder="notitie (optioneel)" value={form.note}
              onChange={e => setForm(f => ({ ...f, note: e.target.value }))} style={{ marginBottom: 6 }} />
            <input className="os-input" placeholder="bijwerking (optioneel)" value={form.sideEffect}
              onChange={e => setForm(f => ({ ...f, sideEffect: e.target.value }))} style={{ marginBottom: 8 }} />
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="os-btn-save" onClick={saveEntry}>{form.id ? 'Bijwerken' : 'Toevoegen'}</button>
              <button className="os-toggle-chip" onClick={() => setForm(null)}>Annuleer</button>
            </div>
          </div>
        ) : (
          <button className="os-toggle-chip" style={{ fontSize: 12, marginTop: 6 }}
            onClick={() => setForm({ date: todayStr, dose: '', note: '', sideEffect: '' })}>
            + Injectie toevoegen (ook eerdere datum)
          </button>
        )}
      </div>
    </div>
  );
}

// ── Krachtmodule ─────────────────────────────────────────────────
// Volwaardige krachttraining: programma A/B + strength snack, per oefening
// gewicht/sets/reps/RIR/voltooid, historie en progressive-overloadadvies.
function KrachtModule({ currentDate, saveFields, isFuture, logs = {} }) {
  const [program, setProgram] = useState(() => suggestedProgram());
  const [entries, setEntries] = useState({});
  const [savedMsg, setSavedMsg] = useState('');
  const [histOpen, setHistOpen] = useState(false);
  const [sessionDate, setSessionDate] = useState(currentDate);

  const prog = PROGRAMS[program] || PROGRAMS.A;
  const sessionsCount = loadStrengthSessions().filter(s => s.program !== 'snack').length;

  // Waar deze sessie in de golf van vier weken valt, en of het herstel die
  // golf toelaat. Een piekweek na een slechte respons wordt een
  // terugneemweek — dezelfde regel als overal elders in deze app.
  const blok = useMemo(() => blockPosition({ currentDate: sessionDate }), [sessionDate]);
  const herstelSchoon = useMemo(() => {
    try { return peseState({ logs, currentDate: sessionDate }).state !== 'ROOD'; }
    catch { return true; }
  }, [logs, sessionDate]);
  const faseAanpassing = useMemo(
    () => adjustedPhase(blok.phase, { recovered: herstelSchoon }),
    [blok.phase, herstelSchoon]);
  const fase = faseAanpassing.phase;

  useEffect(() => { setSessionDate(currentDate); }, [currentDate]);

  useEffect(() => {
    const existing = getSessionFor(sessionDate, program);
    if (existing) {
      const map = {};
      for (const e of existing.exercises || []) map[e.id] = e;
      setEntries(map);
    } else {
      setEntries({});
    }
  }, [sessionDate, program]);

  function upd(exId, field, val) {
    setEntries(prev => ({ ...prev, [exId]: { ...(prev[exId] || { id: exId }), id: exId, [field]: val } }));
  }

  function saveSession() {
    const exercises = prog.exercises.map(ex => {
      const e = entries[ex.id] || {};
      return {
        id: ex.id,
        weight: e.weight ?? '',
        sets: e.sets ?? ex.defaultSets,
        reps: e.reps ?? ex.defaultReps,
        rir: e.rir ?? null,
        done: !!e.done,
      };
    }).filter(e => e.done || e.weight || e.rir != null);

    if (!exercises.length) {
      setSavedMsg('Vink minstens één oefening af of vul iets in');
      setTimeout(() => setSavedMsg(''), 2500);
      return;
    }
    upsertStrengthSession({ id: `${sessionDate}_${program}`, date: sessionDate, program, exercises });
    // Daglog van de sessiedatum markeren (ook bij backdaten)
    store.saveLog(sessionDate, { core_done: true, strength_done: true, strength_program: program })
      .then(() => saveFields?.({}))
      .catch(() => {});
    setSavedMsg(`Krachttraining opgeslagen ✓ (${sessionDate})`);
    setTimeout(() => setSavedMsg(''), 2500);
  }

  function deleteSession(date, prog2) {
    if (!window.confirm(`Krachtsessie van ${date} verwijderen? Historie wordt herberekend.`)) return;
    saveStrengthSessions(loadStrengthSessions().filter(s => !(s.date === date && s.program === prog2)));
    setSavedMsg('Sessie verwijderd');
    setTimeout(() => setSavedMsg(''), 2000);
    setHistOpen(h => h); // re-render
    setEntries(e => ({ ...e }));
  }

  const doneCount = prog.exercises.filter(ex => entries[ex.id]?.done).length;

  return (
    <div>
      {/* Sessiedatum — ook een oude sessie kan gewoon worden ingevoerd */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <span style={{ fontSize: 11, color: 'var(--ghost)', fontWeight: 700, textTransform: 'uppercase',
          letterSpacing: '0.4px' }}>Datum</span>
        <input type="date" className="os-input" value={sessionDate}
          onChange={e => setSessionDate(e.target.value)} style={{ flex: 1 }} />
        {sessionDate !== currentDate && (
          <span style={{ fontSize: 11, color: 'var(--gold)', fontWeight: 600 }}>historisch</span>
        )}
      </div>

      {/* ── Hoeveel tijd heb je? ───────────────────────────────
          Hier stonden drie knoppen: snack, A en B. Tussen tien minuten en
          drie kwartier zat niets, en dat is nu juist de maat die op de
          meeste dagen haalbaar is. */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6,
        marginBottom: 6 }} data-programmakeuze>
        {PROGRAM_ORDER.map(p => {
          const pr = PROGRAMS[p];
          const min = pr.minutes || estimatedMinutes(pr);
          return (
            <button key={p} data-programma={p}
              className={`os-scale-btn ${program === p ? 'active' : ''}`}
              onClick={() => setProgram(p)}
              style={{ padding: '8px 2px' }}>
              <div style={{ fontSize: 14 }}>{pr.emoji}</div>
              <div style={{ fontSize: 10, marginTop: 2, fontWeight: 700 }}>
                {p === 'snack' ? 'Snack' : p === 'A' || p === 'B' ? `Vol ${p}` : p}
              </div>
              <div style={{ fontSize: 8.5, color: 'var(--ghost)', marginTop: 1 }}>
                {min} min
              </div>
            </button>
          );
        })}
      </div>
      {prog.focus && (
        <div style={{ fontSize: 11, color: 'var(--sub)', lineHeight: 1.5, marginBottom: 10 }}
          data-programma-focus>
          {prog.focus}
        </div>
      )}

      {/* ── Waar je in de opbouw zit ───────────────────────────
          Progressie was tot nu toe alleen reactief: ging het makkelijk, dan
          zwaarder. Dat is geen opbouw. Dit is de golf van vier weken waar
          deze sessie in valt. */}
      {blok.known && (
        <div className="os-card" data-krachtfase
          style={{ marginBottom: 10, padding: '9px 11px',
            borderLeft: `4px solid ${fase.id === 'terugnemen' ? 'var(--gold)' : 'var(--sage)'}` }}>
          <div style={{ fontSize: 12.5, fontWeight: 800 }}>
            Golf {blok.cycle} · week {blok.weekInCycle}/{BLOCK_WEEKS} — {fase.label}
          </div>
          <div style={{ fontSize: 11, color: 'var(--sub)', lineHeight: 1.5, marginTop: 3 }}>
            {fase.note}
          </div>
          {faseAanpassing.adjusted && (
            <div style={{ fontSize: 11, color: 'var(--rust)', lineHeight: 1.5, marginTop: 5,
              fontWeight: 600 }} data-fase-aangepast>
              {faseAanpassing.reason}
            </div>
          )}
        </div>
      )}

      {program === suggestedProgram() && program !== 'snack' && (
        <div style={{ fontSize: 12, color: 'var(--green)', fontWeight: 600, marginBottom: 8 }}>
          ✓ {prog.name} is aan de beurt (A en B wisselen af)
        </div>
      )}
      {prog.note && (
        <div style={{ fontSize: 12, color: 'var(--rust)', marginBottom: 10, lineHeight: 1.4 }}>
          ⚠️ {prog.note}
        </div>
      )}

      {/* Oefeningen */}
      {prog.exercises.map(ex => {
        const e = entries[ex.id] || {};
        const last = lastPerformance(ex.id, sessionDate);
        return (
          <div key={ex.id} style={{ border: '1px solid var(--border)', borderRadius: 10,
            padding: '12px 14px', marginBottom: 8,
            background: e.done ? 'var(--green-bg, rgba(42,122,79,0.06))' : 'var(--card)' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <div className={`os-check-box ${e.done ? 'checked' : ''}`} style={{ flexShrink: 0, marginTop: 2 }}
                onClick={() => !isFuture && upd(ex.id, 'done', !e.done)}>
                {e.done ? '✓' : ''}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>{ex.name}</span>
                  <span style={{ fontSize: 11, background: 'var(--border)', color: 'var(--sub)',
                    borderRadius: 4, padding: '1px 6px', fontWeight: 600 }}
                    title={patternInfo(ex.pattern)?.wat}>
                    {PATTERN_LABELS[ex.pattern]}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--ghost)', marginTop: 2 }}>{ex.cue}</div>
                {/* Wat voor soort oefening dit is en waarvoor hij er staat.
                    Het labeltje hierboven zei "Hinge"; dat is vaktaal en
                    vertelt je niet welk deel van je lichaam je traint. */}
                {patternInfo(ex.pattern) && (
                  <div style={{ fontSize: 11, color: 'var(--sub)', lineHeight: 1.5,
                    marginTop: 3 }} data-patroonuitleg={ex.pattern}>
                    <strong>{patternInfo(ex.pattern).label}.</strong>{' '}
                    {patternInfo(ex.pattern).wat}{' '}
                    <span style={{ color: 'var(--sage)' }}>{patternInfo(ex.pattern).waarom}</span>
                  </div>
                )}
                <ExerciseTechnique exercise={ex} />
                {/* Wat er déze week hoort te staan, uit de golf. Het
                    RIR-advies hieronder blijft: dat kijkt naar hoe het
                    vorige keer ging, dit zegt waar je in de opbouw zit. */}
                {(() => {
                  const doel = phaseTarget(ex, fase, { lastEntry: last });
                  if (!doel) return null;
                  return (
                    <div data-oefendoel={ex.id}
                      style={{ fontSize: 12, marginTop: 5, lineHeight: 1.45,
                        color: fase.id === 'terugnemen' ? 'var(--gold)' : 'var(--sage)',
                        fontWeight: 700 }}>
                      🎯 Deze week: {doel.label}
                      <span style={{ fontWeight: 400, color: 'var(--sub)' }}> — {doel.why}</span>
                    </div>
                  );
                })()}
                <div style={{ fontSize: 12, color: 'var(--sage)', marginTop: 5, lineHeight: 1.45, fontWeight: 500 }}>
                  💡 {overloadAdvice(ex, last)}
                </div>

                {!isFuture && (
                  <>
                    <div style={{ display: 'flex', gap: 6, marginTop: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                      {!ex.bodyweight && (
                        <div>
                          <div style={{ fontSize: 11, color: 'var(--ghost)', marginBottom: 2 }}>kg</div>
                          <input className="os-input-num" type="number" step="0.5" inputMode="decimal"
                            style={{ width: 58 }}
                            value={e.weight ?? ''}
                            placeholder={last?.weight ? String(last.weight) : '–'}
                            onChange={ev => upd(ex.id, 'weight', ev.target.value)} />
                        </div>
                      )}
                      <div>
                        <div style={{ fontSize: 11, color: 'var(--ghost)', marginBottom: 2 }}>sets</div>
                        <input className="os-input-num" type="number" inputMode="numeric"
                          style={{ width: 48 }}
                          value={e.sets ?? ''}
                          placeholder={String(ex.defaultSets)}
                          onChange={ev => upd(ex.id, 'sets', ev.target.value)} />
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: 'var(--ghost)', marginBottom: 2 }}>{ex.repsLabel || 'reps'}</div>
                        <input className="os-input-num" type="number" inputMode="numeric"
                          style={{ width: 48 }}
                          value={e.reps ?? ''}
                          placeholder={String(ex.defaultReps)}
                          onChange={ev => upd(ex.id, 'reps', ev.target.value)} />
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 4, marginTop: 8, alignItems: 'center' }}>
                      <span style={{ fontSize: 11, color: 'var(--ghost)', marginRight: 4 }}
                        title={RESERVE_UITLEG}>Over</span>
                      {[0, 1, 2, 3, 4].map(n => (
                        <button key={n}
                          className={`os-toggle-chip ${e.rir === n ? 'active green' : ''}`}
                          onClick={() => upd(ex.id, 'rir', e.rir === n ? null : n)}
                          style={{ width: 32, padding: '4px 0', textAlign: 'center', fontSize: 12 }}>
                          {n}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })}

      {!isFuture && (
        <button className="os-btn-save" style={{ width: '100%', marginTop: 4 }} onClick={saveSession}>
          {doneCount > 0 ? `Sla sessie op (${doneCount}/${prog.exercises.length} oefeningen)` : 'Sla sessie op'}
        </button>
      )}
      {savedMsg && (
        <div style={{ fontSize: 13, color: savedMsg.includes('✓') ? 'var(--green)' : 'var(--rust)',
          fontWeight: 600, textAlign: 'center', marginTop: 8 }}>
          {savedMsg}
        </div>
      )}

      {/* Historie per oefening */}
      <button className={`os-expand-btn ${histOpen ? 'open' : ''}`} style={{ marginTop: 12 }}
        onClick={() => setHistOpen(o => !o)}>
        Historie per oefening {sessionsCount > 0 ? `(${sessionsCount} sessies)` : ''}
        <span className="os-expand-arrow">↓</span>
      </button>
      {histOpen && (
        <div className="os-card" style={{ marginBottom: 8 }}>
          {loadStrengthSessions().length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontWeight: 700, fontSize: 12, color: 'var(--ghost)', textTransform: 'uppercase',
                letterSpacing: '0.4px', marginBottom: 4 }}>Sessies</div>
              {loadStrengthSessions().slice(0, 10).map(s => (
                <div key={`${s.date}_${s.program}`} className="os-detail-row" style={{ fontSize: 12 }}>
                  <span className="os-dk">{s.date} · {PROGRAMS[s.program]?.emoji} {s.program === 'snack' ? 'Snack' : `Programma ${s.program}`}</span>
                  <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span className="os-dv">{(s.exercises || []).filter(e => e.done).length} oef.</span>
                    <button onClick={() => deleteSession(s.date, s.program)}
                      style={{ background: 'none', border: 'none', color: 'var(--ghost)', cursor: 'pointer', fontSize: 15 }}>×</button>
                  </span>
                </div>
              ))}
            </div>
          )}
          {[...PROGRAMS.A.exercises, ...PROGRAMS.B.exercises].map(ex => {
            const hist = exerciseHistory(ex.id, 5);
            if (!hist.length) return null;
            return (
              <div key={ex.id} style={{ marginBottom: 12 }}>
                <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{ex.name}</div>
                {hist.map((h, i) => (
                  <div key={i} className="os-detail-row" style={{ fontSize: 12 }}>
                    <span className="os-dk">{h.date?.slice(5)}</span>
                    <span className="os-dv">
                      {h.weight ? `${h.weight} kg · ` : ''}{h.sets || '?'}×{h.reps || '?'}
                      {h.rir != null ? ` · ${h.rir} over` : ''}{h.done ? ' ✓' : ''}
                    </span>
                  </div>
                ))}
              </div>
            );
          })}
          {loadStrengthSessions().length === 0 && (
            <div style={{ fontSize: 13, color: 'var(--sub)', textAlign: 'center', padding: '8px 0' }}>
              Nog geen krachtsessies gelogd.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────
export default function LichaamScreen({ log, logs, currentDate, setDate, saveField, saveFields, deleteLog, showFlash, isFuture, openTrainingOp = null }) {
  // Komt zij hier binnen via "wijzig" bij een training elders in de app,
  // dan hoort dit scherm meteen op de juiste subtab te staan. Anders landt
  // ze op Training maar bij de bovenkant, en moet ze alsnog zoeken naar de
  // lijst die ze net had aangeklikt.
  const [subTab, setSubTab] = useState(0);
  useEffect(() => { if (openTrainingOp) setSubTab(0); }, [openTrainingOp]);
  const [weight, setWeight] = useState('');
  const [bpSys, setBpSys] = useState('');
  const [bpDia, setBpDia] = useState('');
  const [hrRest, setHrRest] = useState('');
  const [savingHr, setSavingHr] = useState(false);
  const [battStart, setBattStart] = useState('');
  const [battEnd, setBattEnd] = useState('');
  const [flash, setFlash] = useState('');
  const [measurements, setMeasurements] = useState([]);
  const [maten, setMaten] = useState({ ...MAAT_LEEG });
  const [matenDate, setMatenDate] = useState(currentDate);
  const [savingMaten, setSavingMaten] = useState(false);
  const [matenNotitie, setMatenNotitie] = useState('');
  const [matenToestand, setMatenToestand] = useState([]);
  const todayStr = todayLocal();
  const [stravaStatus, setStravaStatus] = useState(null);
  const [stravaActivities, setStravaActivities] = useState([]);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    setWeight(log?.weight    ? String(log.weight)         : '');
    setBpSys (log?.bp_sys    ? String(log.bp_sys)         : '');
    setBpDia (log?.bp_dia    ? String(log.bp_dia)         : '');
    setHrRest(log?.hr_rest != null ? String(log.hr_rest) : '');
    setBattStart(log?.battery_start != null ? String(log.battery_start) : '');
    setBattEnd  (log?.battery_end   != null ? String(log.battery_end)   : '');
    setMatenDate(currentDate);
  }, [log, currentDate]);

  useEffect(() => {
    store.getMeasurements().then(setMeasurements).catch(() => {});
  }, [currentDate]);

  useEffect(() => {
    // Onderscheid tussen "niet gekoppeld" en "backend onbereikbaar": op
    // statische hosting bestaat /api niet, en dan mag de UI niet suggereren
    // dat koppelen mogelijk is.
    strava.status()
      .then(s => setStravaStatus(s || { connected: false, reachable: false }))
      .catch(() => setStravaStatus({ connected: false, reachable: false }));
    strava.activities().then(a => setStravaActivities(a)).catch(() => {});
  }, []);

  const [trainMode, setTrainMode] = useState('run');
  const [showWorkoutForm, setShowWorkoutForm] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState(null);
  const [planRefresh, setPlanRefresh] = useState(0);

  // Adaptieve sessiekeuze — niet simpelweg "eerste niet-gedane sessie"
  const nextSession = computeNextSession(log, logs, currentDate);
  const strategiePlan = coachPlan({ log, logs, currentDate });
  const nextRunNr = nextSession.nr ?? strategiePlan.strategy.level;
  // Staat lopen op slot, dan is `run` leeg en is `previewRun` de sessie die
  // straks vrijkomt. Die komt uit dezelfde bron; de bibliotheekkeuze hier
  // nog eens los aflezen gaf op een rustdag een andere tekst dan elders.
  const nextRun = nextSession.run || nextSession.previewRun || null;

  // Wat zij gaat doen komt uit haar Science2Move-schema, niet uit het
  // adaptieve model hierboven. Dat model blijft bestaan voor de poort en
  // de weekrij, maar het voorstel zelf heeft één bron.

  const yestDate = (() => { const d = new Date(currentDate); d.setDate(d.getDate()-1); return d.toISOString().slice(0,10); })();
  const yestTrained = logs?.[yestDate]?.run_done || logs?.[yestDate]?.core_done;
  const trainedToday = log?.run_done || log?.core_done;
  const medsChecked = MEDS.filter(m => log?.[m.id]).length;

  // Een foutmelding moet langer blijven staan dan een bevestiging: je moet
  // hem kunnen lezen én kunnen beslissen wat je doet.
  function flashMsg(msg, ms = 2400) { setFlash(msg); setTimeout(() => setFlash(''), ms); }

  // Eén plek die bepaalt wát er gemeld mag worden.
  //
  // Hiervoor riep elke opslagknop saveField() aan en zette meteen
  // "opgeslagen" op het scherm — zonder te wachten en zonder te kijken. Bij
  // een mislukte cloudsave bleef die melding gewoon staan. Nu komt de
  // uitkomst mee terug en zegt de melding wat er werkelijk gebeurde.
  async function bevestig(belofte, wat) {
    try {
      const r = await belofte;
      const cloud = r?._cloud || r?.cloud;
      if (cloud && cloud.ok === false) {
        flashMsg(`⚠ ${wat} staat op dit toestel, maar niet online (${cloud.reason}). Je invoer is niet kwijt; hij gaat mee zodra er verbinding is.`, 7000);
        return { ok: false, cloud };
      }
      flashMsg(`${wat} opgeslagen${cloud?.where === 'cloud' ? ' en online bewaard' : ''}`);
      return { ok: true, cloud };
    } catch (e) {
      flashMsg(`⚠ ${wat} kon niet worden opgeslagen: ${e?.message || 'onbekende fout'}. Je invoer staat nog in het veld.`, 7000);
      return { ok: false, error: e };
    }
  }

  function saveWeight()  {
    const v = parseFloat(weight);
    if (!isNaN(v) && v > 30 && v < 200) bevestig(saveField('weight', v), 'Gewicht');
  }
  function saveBP() {
    const s = parseInt(bpSys), d = parseInt(bpDia);
    if (!isNaN(s) && !isNaN(d)) bevestig(saveFields({ bp_sys: s, bp_dia: d }), 'Bloeddruk');
  }
  async function saveHrRest() {
    const v = parseInt(hrRest, 10);
    if (isNaN(v) || v < 25 || v > 140) {
      flashMsg('⚠ Een rusthartslag tussen 25 en 140 bpm graag.', 5000);
      return;
    }
    setSavingHr(true);
    try { await bevestig(saveField('hr_rest', v), 'Rusthartslag'); }
    finally { setSavingHr(false); }
  }
  function saveBattery() {
    const f = {};
    const s = parseFloat(battStart), e = parseFloat(battEnd);
    if (!isNaN(s)) f.battery_start = s;
    if (!isNaN(e)) f.battery_end = e;
    if (Object.keys(f).length) { saveFields(f); flashMsg('Battery opgeslagen'); }
  }

  // ── run_session fix: always save run_session when marking run_done ──
  function saveRunDone(done) {
    if (done) {
      saveFields({ run_done: true, run_session: nextRunNr });
    } else {
      saveFields({ run_done: false, run_session: null });
    }
  }

  function toggleMed(id)        { saveField(id, !log?.[id]); }
  function toggleSupplement(id) {
    const arr = log?.supplements || [];
    saveField('supplements', arr.includes(id) ? arr.filter(x => x !== id) : [...arr, id]);
  }
  function togglePrn(id) {
    const arr = log?.prn_meds || [];
    saveField('prn_meds', arr.includes(id) ? arr.filter(x => x !== id) : [...arr, id]);
  }
  function toggleMigTrigger(id) {
    const arr = log?.migraine_triggers || [];
    saveField('migraine_triggers', arr.includes(id) ? arr.filter(x => x !== id) : [...arr, id]);
  }

  // "Geen idee" is een antwoord, geen leeg veld — maar het sluit de andere
  // uit: als je weet dat het de cyclus is, weet je het.
  // De context van de gekozen dag ophalen zodra die dag verandert, zodat je
  // niet opnieuw intypt wat er al staat — en niet per ongeluk overschrijft.
  useEffect(() => {
    const m = sessionMeta(matenDate);
    setMatenNotitie(m?.note || '');
    setMatenToestand(conditionsOf(m));
  }, [matenDate]);

  function toggleToestand(id) {
    setMatenToestand(arr => arr.includes(id) ? arr.filter(x => x !== id) : [...arr, id]);
  }

  async function saveMaten() {
    // Uit MAAT_FIELDS, niet uit een handgeschreven rijtje. Dat rijtje miste
    // navel, en dat is precies het soort fout dat je niet ziet: het scherm
    // zegt "Maten opgeslagen" en één getal verdwijnt.
    const vals = {};
    for (const f of MAAT_FIELDS) {
      const v = maten[f.key];
      if (v === '' || v == null) continue;
      const n = parseFloat(v);
      if (Number.isFinite(n)) vals[f.key] = n;
    }
    const datum = matenDate || currentDate;
    // De context van die dag hoort bij de meting, ook als je alleen de
    // opmerking bijwerkt zonder een nieuw getal.
    const bestaandeMeta = sessionMeta(datum);
    const contextGewijzigd = (matenNotitie.trim() !== (bestaandeMeta?.note || '').trim())
      || JSON.stringify([...matenToestand].sort()) !== JSON.stringify(conditionsOf(bestaandeMeta).sort());
    if (!Object.keys(vals).length && !contextGewijzigd) return;
    setSavingMaten(true);
    try {
      if (contextGewijzigd) {
        saveSessionMeta(datum, {
          note: matenNotitie.trim(),
          conditions: [...matenToestand],
        });
      }
      const r = Object.keys(vals).length
        ? await store.saveMeasurements(datum, vals)
        : { toegevoegd: [], gewijzigd: [], behouden: [], cloud: null };
      const updated = await store.getMeasurements();
      setMeasurements(updated);

      // Wat er precies gebeurde, met de datum erbij. "Meting opgeslagen"
      // zonder datum is precies de melding waarbij je later niet meer weet
      // of hij op de goede dag is beland.
      const naam = (k) => MAAT_FIELDS.find(f => f.key === k)?.label.toLowerCase() || k;
      const delen = [];
      if (r.toegevoegd?.length) delen.push(`toegevoegd: ${r.toegevoegd.map(naam).join(', ')}`);
      if (r.gewijzigd?.length) {
        delen.push(`gewijzigd: ${r.gewijzigd.map(g => `${naam(g.veld)} ${g.van} → ${g.naar}`).join(', ')}`);
      }
      if (r.behouden?.length) delen.push(`ongewijzigd bewaard: ${r.behouden.map(naam).join(', ')}`);
      if (contextGewijzigd) {
        const stukken = [];
        if (matenToestand.length) stukken.push(`${matenToestand.length} bijzonderheid${matenToestand.length === 1 ? '' : 'en'}`);
        if (matenNotitie.trim()) stukken.push('opmerking');
        delen.push(stukken.length ? `context bewaard (${stukken.join(' + ')})` : 'context gewist');
      }
      if (!delen.length) delen.push('niets gewijzigd');

      if (r.cloud && r.cloud.ok === false) {
        flashMsg(`⚠ Meting voor ${formatNLLong(datum)} staat op dit toestel, maar niet online (${r.cloud.reason}). Je invoer is niet kwijt.`, 8000);
      } else {
        flashMsg(`Meting voor ${formatNLLong(datum)} opgeslagen — ${delen.join(' · ')}`, 6000);
      }
      setMaten({ ...MAAT_LEEG });
      // De opmerking blijft staan: die hoort bij de dag, niet bij deze
      // invoerbeurt, en je wilt hem terugzien in plaats van opnieuw typen.
      // Terug naar de dag waar de invoer bij hoort, zodat je hem daar ziet
      // staan in plaats van hem op goed vertrouwen te moeten aannemen.
      setMatenDate(datum);
    } catch (e) {
      flashMsg(`⚠ Meting voor ${formatNLLong(datum)} kon niet worden opgeslagen: ${e?.message || 'onbekende fout'}. Je invoer staat nog in de velden.`, 8000);
    } finally { setSavingMaten(false); }
  }

  async function syncStrava() {
    setSyncing(true);
    try {
      const res = await strava.sync();
      if (res?.error) { showFlash?.('❌', res.error); return; }
      // Ophalen is niet genoeg: pas na het doortrekken naar trainingen en
      // daglogs weet de coach dat er gelopen is.
      const ing = await ingestStravaWorkouts({ logs });
      const bits = [`${res.count} nieuw`];
      if (ing.ok && ing.added) bits.push(`${ing.added} als training verwerkt`);
      if (ing.ok && ing.enriched) bits.push(`${ing.enriched} aangevuld`);
      showFlash?.('🏃', bits.join(', '));
      await saveFields?.({});          // weekkalender direct verversen
      setStravaActivities(await strava.activities());
    } catch { showFlash?.('❌', 'Sync mislukt'); }
    finally { setSyncing(false); }
  }

  async function connectStrava() {
    try {
      const url = await strava.authUrl();
      if (!url) { showFlash?.('❌', 'Strava nog niet geconfigureerd op de server'); return; }
      window.location.href = url;
    } catch (err) { showFlash?.('❌', err.message); }
  }

  // ── SUBTAB: BODY ─────────────────────────────────────────────
  // Dagelijkse check-in in detail + alle metingen op één plek.
  function TabBody() {
    return (
      <div>
        {TabCheckInDetail()}
        <div style={{ borderTop: '1px solid var(--divide)', marginTop: 20, paddingTop: 4 }} />
        {TabMaten()}
      </div>
    );
  }

  // ── Voor welke dag vul je dit in? ────────────────────────────
  //
  // De maten hadden een eigen datumkiezer; alles daarboven — energie,
  // herstel, slaap, motivatie, gewicht, rusthartslag, bloeddruk, body
  // battery, notitie — had er geen, en zei ook nergens op welke datum het
  // terechtkwam. Het schreef stilzwijgend naar de dag die op Vandaag was
  // ingesteld.
  //
  // Dat is twee problemen in één. Je kon hier geen eerdere dag invullen
  // zonder eerst naar Vandaag te lopen en daar de pijltjes te gebruiken —
  // wat niemand raadt. En als de datum daar ooit was teruggezet, vulde je
  // hier een oude dag in terwijl het scherm vandaag leek.
  //
  // Eén kop bovenaan lost allebei op: hij zegt voor welke dag je invult,
  // laat je die dag hier kiezen, en is onmiskenbaar als het niet vandaag is.
  function DagDatumKop({ velden = 'Alles hieronder' }) {
    const isVandaag = currentDate === todayStr;
    const gevuld = log ? Object.keys(log).filter(k => k !== 'date').length : 0;
    return (
      <div className="os-card" data-dag-datumkop
        style={{ borderLeft: `4px solid ${isVandaag ? 'var(--sage)' : 'var(--gold)'}` }}>
        <div style={{ fontSize: 13, fontWeight: 800, fontFamily: 'var(--font-serif)' }}
          data-dag-datum>
          {isVandaag ? 'Vandaag' : 'Een eerdere dag'} — {formatNLLong(currentDate)}
        </div>
        <div style={{ fontSize: 11, color: 'var(--sub)', lineHeight: 1.5, marginTop: 2 }}>
          {velden} komt op deze datum te staan en telt meteen mee in je trends
          en in de coachanalyse.
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
          <input type="date" className="os-input" value={currentDate} max={todayStr}
            data-dag-datumkiezer
            onChange={e => e.target.value && setDate?.(e.target.value)}
            style={{ flex: 1 }} />
          {!isVandaag && (
            <button onClick={() => setDate?.(todayStr)} data-dag-naar-vandaag
              style={{ fontSize: 11, fontWeight: 700, padding: '5px 10px', borderRadius: 6,
                border: '1px solid var(--green)', background: 'var(--card)',
                color: 'var(--green)', cursor: 'pointer', whiteSpace: 'nowrap' }}>
              naar vandaag
            </button>
          )}
        </div>
        <div style={{ fontSize: 11, color: 'var(--sub)', marginTop: 8, paddingTop: 8,
          borderTop: '1px solid var(--border)' }} data-dag-bestaand>
          {gevuld
            ? `Op deze dag staat al ${gevuld} ${gevuld === 1 ? 'gegeven' : 'gegevens'} ingevuld. Wat je leeg laat blijft staan.`
            : 'Voor deze dag staat nog niets ingevuld.'}
        </div>
      </div>
    );
  }

  function TabCheckInDetail() {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {flash && <div style={{ fontSize: 12, color: 'var(--green)', textAlign: 'center' }}>{flash}</div>}

        <DagDatumKop velden="Alles hieronder — slaap, energie, gewicht, rusthartslag, bloeddruk, body battery, notitie —" />

        {/* Slaap, energie en klachten zijn naar Vandaag verhuisd.
            Zij vroeg twee keer waar zij haar slaap kwijt kon en vond het
            niet: dit tabblad gaat over de lange lijn, en dan is het de
            verkeerde plek voor wat je elke ochtend invult. Ze hier laten
            staan zou ze op twee plekken zetten, en dat is precies de
            dubbeling waar zij over viel. */}
        <div data-naar-vandaag style={{ fontSize: 11.5, color: 'var(--sub)',
          lineHeight: 1.55, background: 'var(--wash)', borderRadius: 10,
          padding: '10px 12px' }}>
          Je slaap, energie en klachten vul je op <strong>Vandaag</strong> in,
          onder "Hoe gaat het vandaag?". Daar staat ook de dag waar je nu
          naar kijkt.
        </div>
        <div>
          <SectionLabel style={{ marginTop: 0 }}>Herstelgevoel</SectionLabel>
          <ScaleBtns value={log?.training_recovery} opts={HERSTEL_OPTS} onSelect={v => saveField('training_recovery', v)} />
        </div>
        <div>
          <SectionLabel style={{ marginTop: 0 }}>Motivatie</SectionLabel>
          <ScaleBtns value={log?.motivatie} opts={SCALE3_OPTS} onSelect={v => saveField('motivatie', v)} />
        </div>

        <div style={{ borderTop: '1px solid var(--divide)', paddingTop: 16 }}>
          <SectionLabel style={{ marginTop: 0 }}>Gewicht</SectionLabel>
          <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
            <input className="os-input" type="number" step="0.1" inputMode="decimal"
              placeholder={log?.weight ? `${log.weight} kg` : 'bijv. 61.8'}
              value={weight} onChange={e => setWeight(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && saveWeight()} />
            <button className="os-btn-save" onClick={saveWeight}>Sla op</button>
          </div>

          {/* Rusthartslag.
              Dit veld werd overal gelezen — in de tijdlijn, de limiter, de
              cycluspatronen, de coachprompt — en nergens geschreven. Er was
              simpelweg geen invoerveld, dus meldde de app hem eeuwig als
              ontbrekend. */}
          <SectionLabel style={{ marginTop: 0 }}>Rusthartslag</SectionLabel>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
            <input className="os-input-num" type="number" inputMode="numeric"
              data-veld="hr_rest"
              placeholder={log?.hr_rest ? String(log.hr_rest) : 'bijv. 47'}
              value={hrRest} onChange={e => setHrRest(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && saveHrRest()} />
            <span style={{ fontSize: 12, color: 'var(--ghost)' }}>bpm</span>
            <button className="os-btn-save" onClick={saveHrRest} disabled={savingHr}>
              {savingHr ? '…' : 'Sla op'}
            </button>
          </div>
          <div style={{ fontSize: 11, color: 'var(--ghost)', lineHeight: 1.5,
            marginBottom: 14 }}>
            Je laagste hartslag van vannacht, of direct na het wakker worden vóór
            je opstaat. Hij telt mee in je herstelbeeld en in je cycluspatronen.
          </div>

          <SectionLabel style={{ marginTop: 0 }}>Bloeddruk</SectionLabel>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 14 }}>
            <input className="os-input-num" type="number" inputMode="numeric"
              placeholder="sys" value={bpSys} onChange={e => setBpSys(e.target.value)} />
            <span style={{ color: 'var(--ghost)' }}>/</span>
            <input className="os-input-num" type="number" inputMode="numeric"
              placeholder="dia" value={bpDia} onChange={e => setBpDia(e.target.value)} />
            <span style={{ fontSize: 12, color: 'var(--ghost)' }}>mmHg</span>
            <button className="os-btn-save" onClick={saveBP}>Sla op</button>
          </div>

          <SectionLabel style={{ marginTop: 0 }}>Body Battery</SectionLabel>
          <div style={{ display: 'flex', gap: 12, marginBottom: 6 }}>
            <div>
              <div style={{ fontSize: 11, color: 'var(--ghost)', marginBottom: 4 }}>Ochtend %</div>
              <input className="os-input-num" type="number" min="0" max="100" inputMode="numeric"
                placeholder="54" value={battStart} onChange={e => setBattStart(e.target.value)} />
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--ghost)', marginBottom: 4 }}>Avond %</div>
              <input className="os-input-num" type="number" min="0" max="100" inputMode="numeric"
                placeholder="72" value={battEnd} onChange={e => setBattEnd(e.target.value)} />
            </div>
            <div style={{ alignSelf: 'flex-end' }}>
              <button className="os-btn-save" onClick={saveBattery}>Sla op</button>
            </div>
          </div>
        </div>

        <div>
          <SectionLabel style={{ marginTop: 0 }}>Notitie</SectionLabel>
          <textarea
            className="os-input"
            rows={3}
            placeholder="Schrijf iets op..."
            defaultValue={log?.note || ''}
            onChange={e => {
              clearTimeout(window._noteTimer);
              window._noteTimer = setTimeout(() => saveField('note', e.target.value), 1000);
            }}
            style={{ resize: 'vertical', fontFamily: 'var(--font)', lineHeight: 1.55, width: '100%' }}
          />
        </div>

        {log && deleteLog && (
          <button className="os-toggle-chip"
            style={{ fontSize: 12, color: 'var(--rust)', borderColor: 'var(--rust)', alignSelf: 'flex-start' }}
            onClick={() => {
              if (window.confirm(`Alle dagdata van ${currentDate} verwijderen? Trends worden herberekend.`)) deleteLog();
            }}>
            🗑 Dagdata van {currentDate} verwijderen
          </button>
        )}
      </div>
    );
  }

  // ── SUBTAB: TRAINING ─────────────────────────────────────────
  function TabTraining() {
    return (
      <div>
        {/* Hardlopen | Kracht */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
          {[{ id: 'run', emoji: '🏃', label: 'Hardlopen' }, { id: 'kracht', emoji: '🏋️', label: 'Kracht' }].map(m => (
            <button key={m.id}
              className={`os-scale-btn ${trainMode === m.id ? 'active' : ''}`}
              onClick={() => setTrainMode(m.id)}
              style={{ flex: 1, padding: '10px 4px' }}>
              <div style={{ fontSize: 18 }}>{m.emoji}</div>
              <div style={{ fontSize: 11, marginTop: 2 }}>{m.label}</div>
            </button>
          ))}
        </div>

        {trainMode === 'kracht' && (
          <StrengthModes currentDate={currentDate} saveFields={saveFields} isFuture={isFuture}
            WeightsModule={() => (
              <KrachtModule currentDate={currentDate} saveFields={saveFields} isFuture={isFuture} logs={logs} />
            )} />
        )}

        {trainMode === 'run' && (<>
        {/* ── Hier staat alleen wat je vastlegt of rechtzet ──────
            Hier stonden ook een herstelcheck, een eigen herstelstatus,
            "je volgende training", een zelfbedachte looptraining
            (RunCoach), een sessiebibliotheek en een roadmap met blokken.
            Allemaal advies, en allemaal al op een andere plek: de
            herstelcheck op Vandaag, de training op Plan. Twee schermen
            met elk een voorstel is precies waar zij over viel. Dit paneel
            heet "corrigeren", en meer doet het nu ook niet. */}

        {/* Training registreren — handmatig / screenshot / Strava, één WorkoutResult */}
        {!isFuture && (
          <>
            <SectionLabel style={{ marginTop: 0 }}>Vastleggen</SectionLabel>
            {(() => {
              const todayW = workoutOn(currentDate);
              return todayW ? (
                <div style={{ background: 'var(--card)', border: '1px solid var(--green)', borderRadius: 10,
                  padding: '10px 14px', marginBottom: 10 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--green)', marginBottom: 2 }}>
                    ✓ Training geregistreerd
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--sub)' }}>
                    {[todayW.distance ? `${todayW.distance} km` : null,
                      todayW.duration ? `${todayW.duration} min` : null,
                      (todayW.averagePace || computePace(todayW.distance, todayW.duration)) ? `${todayW.averagePace || computePace(todayW.distance, todayW.duration)}/km` : null,
                      todayW.averageHR ? `HR ${todayW.averageHR}` : null,
                      todayW.rpe != null ? `RPE ${todayW.rpe}` : null,
                    ].filter(Boolean).join(' · ') || 'details in het trainingsplan'}
                  </div>
                  <button className="os-toggle-chip" style={{ fontSize: 11, marginTop: 6 }}
                    onClick={() => setShowWorkoutForm(true)}>
                    + Nog een training registreren
                  </button>
                </div>
              ) : (
                <>
                  <button className="os-btn-save"
                    style={{ width: '100%', marginBottom: 6, whiteSpace: 'normal', lineHeight: 1.35 }}
                    onClick={() => setShowWorkoutForm(true)}>
                    🏃 Training registreren
                  </button>
                  <div style={{ fontSize: 11, color: 'var(--ghost)', marginBottom: 10, textAlign: 'center' }}>
                    screenshot · handmatig · Strava
                  </div>
                </>
              );
            })()}
            {log?.run_done && !workoutOn(currentDate) && (
              <div style={{ fontSize: 12, color: 'var(--sub)', marginBottom: 8 }}>
                ✓ Snel gemarkeerd als gedaan (T{log.run_session || nextRunNr}) — registreer details voor betere coaching.
              </div>
            )}

            <SectionLabel>Trainingszone</SectionLabel>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
              {TRAINING_ZONES.map(z => (
                <button key={z.id}
                  className={`os-toggle-chip ${log?.training_zone === z.id ? 'active green' : ''}`}
                  onClick={() => saveField('training_zone', z.id)}>
                  {z.label}
                </button>
              ))}
            </div>

            {/* Post-run feedback */}
            {(trainedToday || yestTrained) && (
              <>
                {yestTrained && !trainedToday && (
                  <>
                    <SectionLabel>Reactie na gisteren</SectionLabel>
                    <CheckItem checked={!!log?.delayed_fatigue} label="Meer moeheid dan verwacht"
                      onClick={() => saveField('delayed_fatigue', !log?.delayed_fatigue)} />
                    <CheckItem checked={!!log?.delayed_brainfog} label="Hersenmist vandaag"
                      onClick={() => saveField('delayed_brainfog', !log?.delayed_brainfog)} />
                    <CheckItem checked={!!log?.delayed_breathless} label="Kortademig na training gisteren"
                      onClick={() => saveField('delayed_breathless', !log?.delayed_breathless)} />
                  </>
                )}
                {trainedToday && (
                  <>
                    <SectionLabel>Inspanning (RPE 1–10)</SectionLabel>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 14 }}>
                      {[1,2,3,4,5,6,7,8,9,10].map(n => (
                        <button key={n}
                          className={`os-toggle-chip ${log?.training_rpe === n ? 'active' : ''}`}
                          onClick={() => saveField('training_rpe', n)}
                          style={{ width: 36, padding: '6px 0', textAlign: 'center' }}>
                          {n}
                        </button>
                      ))}
                    </div>
                    <SectionLabel style={{ marginTop: 0 }}>Benen / spieren</SectionLabel>
                    <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
                      {['fris','normaal','zwaar'].map(v => (
                        <button key={v}
                          className={`os-toggle-chip ${log?.training_legs === v ? 'active green' : ''}`}
                          onClick={() => saveField('training_legs', v)}>{v}</button>
                      ))}
                    </div>
                    <SectionLabel style={{ marginTop: 0 }}>Had je meer kunnen doen?</SectionLabel>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {['ja','beetje','nee'].map(v => (
                        <button key={v}
                          className={`os-toggle-chip ${log?.training_could_more === v ? 'active green' : ''}`}
                          onClick={() => saveField('training_could_more', v)}>{v}</button>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
          </>
        )}

        {/* Elke activiteit corrigeerbaar, ook zonder schemakoppeling */}
        <ActivityList currentDate={currentDate}
          openOp={openTrainingOp}
          onEdit={(w) => { setEditingWorkout(w); setShowWorkoutForm(true); }}
          onChanged={() => { setPlanRefresh(k => k + 1); saveFields?.({}); }} />


        {/* Strava */}
        <SectionLabel>Strava</SectionLabel>
        <div className="os-card">
          {stravaStatus?.connected ? (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--green)' }}>Gekoppeld</div>
                  {stravaStatus.athlete && (
                    <div style={{ fontSize: 12, color: 'var(--ghost)' }}>{stravaStatus.athlete}</div>
                  )}
                </div>
                <button className="os-btn-save" onClick={syncStrava} disabled={syncing}>
                  {syncing ? 'Sync…' : 'Synchroniseer'}
                </button>
              </div>
              {stravaActivities.slice(0, 5).map(act => {
                const inZone = act.average_heartrate >= USER.hrZone.low && act.average_heartrate <= USER.hrZone.high;
                return (
                  <div key={act.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--divide)', fontSize: 12 }}>
                    <div style={{ fontWeight: 600, marginBottom: 2 }}>{act.name}</div>
                    <div style={{ color: 'var(--ghost)' }}>
                      {act.start_date?.slice(0, 10)} · {act.distance ? `${(act.distance/1000).toFixed(1)} km` : ''} ·{' '}
                      {act.average_heartrate && (
                        <span style={{ color: inZone ? 'var(--green)' : 'var(--rust)', fontWeight: 700 }}>
                          ♥ {Math.round(act.average_heartrate)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
              <button className="os-toggle-chip" style={{ marginTop: 10, fontSize: 12 }}
                onClick={() => strava.disconnect().then(() => setStravaStatus({ connected: false, reachable: true, configured: true })).catch(() => {})}>
                Ontkoppelen
              </button>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '12px 0' }}>
              {stravaStatus && stravaStatus.reachable === false ? (
                <>
                  <div style={{ fontSize: 13, color: 'var(--rust)', fontWeight: 600, marginBottom: 6 }}>
                    Strava-service niet bereikbaar
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--sub)', lineHeight: 1.5 }}>
                    Handmatig invoeren en screenshot-import werken volledig zonder Strava.
                  </div>
                </>
              ) : stravaStatus && stravaStatus.configured === false ? (
                <>
                  <div style={{ fontSize: 13, color: 'var(--gold)', fontWeight: 600, marginBottom: 6 }}>
                    Strava nog niet ingesteld
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--sub)', lineHeight: 1.5 }}>
                    De serverfunctie draait, maar de Strava-app-sleutels ontbreken nog.
                    Zet STRAVA_CLIENT_ID en STRAVA_CLIENT_SECRET in Supabase → Edge
                    Functions → Secrets, dan werkt koppelen direct.
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontSize: 13, color: 'var(--sub)', marginBottom: 12, lineHeight: 1.5 }}>
                    Koppel Strava om activiteiten automatisch te importeren en als sessie te registreren.
                  </div>
                  <button className="os-btn-save" style={{ background: '#FC4C02' }} onClick={connectStrava}>
                    Koppel Strava
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        </>)}
      </div>
    );
  }

  // ── SUBTAB: HERSTEL ──────────────────────────────────────────
  function TabHerstel() {
    // Het volledige coachbesluit staat op Vandaag (Decision Cockpit) — hier
    // alleen de invoer en de directe PEM-signalering.
    const pemSignals = [
      log?.delayed_fatigue, log?.delayed_brainfog, log?.delayed_breathless, log?.symptom_pem
    ].filter(Boolean).length;

    return (
      <div>
        <DagDatumKop velden="Alles hieronder — symptomen, pacing, migraine en de na-ijling van gisteren —" />

        {pemSignals > 0 && (
          <div style={{ background: 'var(--alert-l)', border: '1px solid var(--alert)', borderRadius: 'var(--radius)', padding: '12px 14px', marginBottom: 14, fontSize: 13, color: 'var(--alert)', fontWeight: 600 }}>
            {pemSignals} PEM-signalen gedetecteerd — volledige rust heeft prioriteit
          </div>
        )}

        {/* Klachten en de oorzaakvraag staan nu op Vandaag; zie de
            toelichting bij het check-in-tabblad hierboven. Wat hier
            blijft is wat je niet elke dag invult. */}
        <div data-naar-vandaag style={{ fontSize: 11.5, color: 'var(--sub)',
          lineHeight: 1.55, background: 'var(--wash)', borderRadius: 10,
          padding: '10px 12px', marginBottom: 14 }}>
          Je klachten van vandaag, en waar ze volgens jou vandaan komen,
          vul je op <strong>Vandaag</strong> in onder "Hoe gaat het vandaag?".
        </div>

        <SectionLabel style={{ marginTop: 0 }}>Wat doet bewegen vandaag?</SectionLabel>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}
          data-beweging>
          {BEWEGING_OPTS.map(o => (
            <button key={o.id} data-beweging-optie={o.id}
              className={`os-toggle-chip ${log?.movement_effect === o.id ? 'active' : ''}`}
              onClick={() => saveField('movement_effect',
                log?.movement_effect === o.id ? null : o.id)}
              style={{ fontSize: 13 }}>
              {o.label}
            </button>
          ))}
        </div>

        <SectionLabel style={{ marginTop: 0 }}>ADHD &amp; pacing</SectionLabel>
        <CheckItem checked={!!log?.adhd_break} label="Bewust pauze genomen"
          onClick={() => saveField('adhd_break', !log?.adhd_break)} />
        <CheckItem checked={!!log?.adhd_one_thing} label="Één ding tegelijk gedaan"
          onClick={() => saveField('adhd_one_thing', !log?.adhd_one_thing)} />
        <CheckItem checked={!!log?.adhd_overwhelmed} label="Overprikkeld vandaag"
          colorClass="alert" onClick={() => saveField('adhd_overwhelmed', !log?.adhd_overwhelmed)} />

        <SectionLabel>Migraine</SectionLabel>
        <CheckItem checked={!!log?.migraine} label="Migraine vandaag"
          onClick={() => saveField('migraine', !log?.migraine)} />
        {log?.migraine && (
          <div style={{ marginTop: 8 }}>
            <div style={{ fontSize: 12, color: 'var(--ghost)', marginBottom: 6 }}>Triggers</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {MIGRAINE_TRIGGERS.map(t => (
                <button key={t.id}
                  className={`os-toggle-chip ${(log?.migraine_triggers || []).includes(t.id) ? 'active' : ''}`}
                  onClick={() => toggleMigTrigger(t.id)}
                  style={{ fontSize: 13 }}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {yestTrained && (
          <>
            <SectionLabel>Delayed response (na gisterse training)</SectionLabel>
            <CheckItem checked={!!log?.delayed_fatigue} label="Meer moeheid dan verwacht"
              onClick={() => saveField('delayed_fatigue', !log?.delayed_fatigue)} />
            <CheckItem checked={!!log?.delayed_brainfog} label="Hersenmist"
              onClick={() => saveField('delayed_brainfog', !log?.delayed_brainfog)} />
            <CheckItem checked={!!log?.delayed_breathless} label="Kortademig"
              onClick={() => saveField('delayed_breathless', !log?.delayed_breathless)} />
          </>
        )}
      </div>
    );
  }

  // ── SUBTAB: VOEDING ──────────────────────────────────────────
  function TabVoeding() {
    return (
      <div>
        <DagDatumKop velden="Alles hieronder — water, eiwit per maaltijd, craving en eetgedrag —" />

        <SectionLabel style={{ marginTop: 0 }}>Water (glazen)</SectionLabel>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
          {[1,2,3,4,5,6,7,8].map(n => (
            <button key={n}
              className={`os-toggle-chip ${(log?.water_glasses || 0) >= n ? 'active green' : ''}`}
              onClick={() => saveField('water_glasses', (log?.water_glasses || 0) >= n ? n-1 : n)}
              style={{ width: 40, padding: '7px 0', textAlign: 'center', fontSize: 15, fontFamily: 'var(--font-serif)' }}>
              {n}
            </button>
          ))}
        </div>

        <SectionLabel style={{ marginTop: 0 }}>Eiwit per maaltijd</SectionLabel>
        {['Ontbijt met eiwit', 'Lunch met eiwit', 'Diner met eiwit'].map((label, i) => {
          const key = `eiwit_${i}`;
          return <CheckItem key={key} checked={!!log?.[key]} label={label} onClick={() => saveField(key, !log?.[key])} />;
        })}

        <SectionLabel>Craving</SectionLabel>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
          {CRAVING_OPTS.map(o => (
            <button key={o.id}
              className={`os-toggle-chip ${log?.craving === o.id ? 'active' : ''}`}
              onClick={() => saveField('craving', o.id)}>
              {o.label}
            </button>
          ))}
        </div>

        <SectionLabel style={{ marginTop: 0 }}>Eetgedrag</SectionLabel>
        <CheckItem checked={!!log?.late_eating} label="Laat gegeten (na 20u)"
          onClick={() => saveField('late_eating', !log?.late_eating)} />
        <CheckItem checked={!!log?.emotional_eating} label="Emotie-eten"
          onClick={() => saveField('emotional_eating', !log?.emotional_eating)} />
      </div>
    );
  }

  // ── SUBTAB: CYCLUS ───────────────────────────────────────────
  function TabCyclus() {
    // Cyclusfase is CONTEXT, geen voorschrift. Algemene regels ("ovulatie =
    // beste trainingsmoment") gelden niet per definitie in perimenopauze —
    // de tool leert eerst Griëtte's eigen patronen en toont altijd het
    // aantal waarnemingen (confidence).
    const NEUTRAL_INFO = {
      menstruatie: 'Dag 1–5 (indicatief). Context voor je data — jouw eigen waarnemingen bepalen wat dit voor training betekent.',
      folliculair: 'Dag 6–13 (indicatief). Geen aanname over energie — kijk hieronder wat jouw eigen data laat zien.',
      ovulatie: 'Rond dag 14–16 (indicatief). In perimenopauze is dit patroon vaak onregelmatig — readiness blijft leidend.',
      luteaal: 'Dag 17+ (indicatief). Kijk hieronder of jouw eigen data hier een patroon laat zien.',
      'weet-niet': 'Cyclusfase onbekend — prima. Readiness is altijd de primaire gids.',
    };
    const info = NEUTRAL_INFO[log?.cycle_phase];

    // Persoonlijke patronen per fase — pas tonen mét confidence
    const MIN_OBS = 5;
    const phaseStats = ['menstruatie', 'folliculair', 'ovulatie', 'luteaal'].map(phase => {
      const entries = Object.values(logs || {}).filter(l => l.cycle_phase === phase);
      const av = (key) => {
        const v = entries.map(l => l[key]).filter(x => x != null);
        return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
      };
      return {
        phase,
        label: CYCLUS_OPTS.find(o => o.id === phase)?.label || phase,
        n: entries.length,
        sleep: av('sleep_hours'),
        energy: av('energy'),
        pem: entries.filter(l => l.symptom_pem).length,
      };
    });
    const withEnough = phaseStats.filter(p => p.n >= MIN_OBS);

    // Cyclusdag afleiden uit de laatst gemarkeerde dag 1 — met handmatige
    // override; geen rigide dogma, alleen context.
    const cycleStarts = (() => {
      try {
        const hist = JSON.parse(localStorage.getItem('gc_cycle_history') || '[]');
        const cur = localStorage.getItem('gc_cycle_start');
        return [...new Set([...(cur ? [cur] : []), ...hist])].sort();
      } catch { return []; }
    })();
    const lastStart = cycleStarts.filter(d => d <= currentDate).pop();
    const cycleDay = lastStart
      ? Math.floor((new Date(currentDate) - new Date(lastStart)) / 86400000) + 1
      : null;

    function markDayOne() {
      if (!window.confirm(`${currentDate} markeren als dag 1 van een nieuwe menstruatie?`)) return;
      try {
        const hist = JSON.parse(localStorage.getItem('gc_cycle_history') || '[]');
        const prev = localStorage.getItem('gc_cycle_start');
        const next = [...new Set([...(prev ? [prev] : []), ...hist])];
        localStorage.setItem('gc_cycle_history', JSON.stringify(next));
        localStorage.setItem('gc_cycle_start', currentDate);
      } catch { /* storage niet beschikbaar */ }
      // Beide velden. `cycle_day_one` is wat dit scherm altijd schreef;
      // `menstruation_start` is het veld waar de tijdlijn, de trainingen, de
      // metingen en de coachprompt op rekenen. Eén van de twee schrijven
      // betekende dat de helft van de app je cyclus niet kende.
      saveFields({ cycle_day_one: true, menstruation_start: true,
        bleeding: log?.bleeding || 'normaal' });
      flashMsg('Dag 1 vastgelegd');
    }

    return (
      <div>
        <DagDatumKop velden="Alles hieronder — cyclusfase en de klachten van vandaag —" />

        {/* Dagelijkse bloeding — de feitelijke observatie */}
        <SectionLabel style={{ marginTop: 0 }}>Bloeding vandaag</SectionLabel>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
          {BLEEDING_OPTS.map(o => (
            <button key={o.id}
              className={`os-toggle-chip ${log?.bleeding === o.id ? 'active' : ''}`}
              onClick={() => saveField('bleeding', log?.bleeding === o.id ? null : o.id)}
              style={{ fontSize: 13 }}>
              {o.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <button className={`os-toggle-chip ${log?.cycle_day_one ? 'active green' : ''}`}
            onClick={markDayOne} style={{ fontSize: 13 }}>
            {log?.cycle_day_one ? '✓ Dag 1 vastgelegd' : 'Nieuwe menstruatie gestart?'}
          </button>
          {cycleDay != null && (
            <span style={{ fontSize: 12, color: 'var(--sub)' }}>
              Cyclusdag {cycleDay} <span style={{ color: 'var(--ghost)' }}>(berekend)</span>
            </span>
          )}
        </div>

        <SectionLabel>Cyclusfase — handmatige override</SectionLabel>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
          {CYCLUS_OPTS.map(o => (
            <button key={o.id}
              className={`os-toggle-chip ${log?.cycle_phase === o.id ? 'active green' : ''}`}
              onClick={() => saveField('cycle_phase', o.id)}
              style={{ fontSize: 13 }}>
              {o.label}
            </button>
          ))}
        </div>

        {info && (
          <div className="os-card" style={{ fontSize: 13, color: 'var(--sub)', lineHeight: 1.5, marginBottom: 14 }}>
            {info}
          </div>
        )}

        <SectionLabel>Jouw eigen patronen per fase</SectionLabel>
        <div className="os-card" style={{ marginBottom: 14 }}>
          {phaseStats.every(p => p.n === 0) ? (
            <div style={{ fontSize: 12, color: 'var(--sub)', lineHeight: 1.5 }}>
              Nog geen fase-waarnemingen. Vink je cyclusfase aan op dagen dat je die weet —
              na ±{MIN_OBS} waarnemingen per fase laat ik hier jouw persoonlijke patroon zien.
            </div>
          ) : (
            <>
              {phaseStats.filter(p => p.n > 0).map(p => (
                <div key={p.phase} style={{ padding: '6px 0', borderBottom: '1px solid var(--divide)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span style={{ fontWeight: 700 }}>{p.label}</span>
                    <span style={{ fontSize: 11, color: p.n >= MIN_OBS ? 'var(--green)' : 'var(--ghost)' }}>
                      {p.n} waarneming{p.n !== 1 ? 'en' : ''}{p.n < MIN_OBS ? ` (min. ${MIN_OBS} nodig)` : ''}
                    </span>
                  </div>
                  {p.n >= MIN_OBS ? (
                    <div style={{ fontSize: 12, color: 'var(--sub)', marginTop: 2 }}>
                      {[p.sleep != null ? `slaap gem. ${p.sleep.toFixed(1)}u` : null,
                        p.energy != null ? `energie gem. ${p.energy.toFixed(1)}/3` : null,
                        p.pem > 0 ? `${p.pem}× PEM` : null,
                      ].filter(Boolean).join(' · ') || 'nog geen slaap/energie-data in deze fase'}
                    </div>
                  ) : (
                    <div style={{ fontSize: 11, color: 'var(--ghost)', marginTop: 2 }}>
                      Te weinig waarnemingen voor persoonlijke conclusies.
                    </div>
                  )}
                </div>
              ))}
              {withEnough.length >= 2 && (() => {
                const sorted = [...withEnough].filter(p => p.sleep != null).sort((a, b) => a.sleep - b.sleep);
                if (sorted.length < 2) return null;
                const low = sorted[0], high = sorted[sorted.length - 1];
                if (high.sleep - low.sleep < 0.4) return null;
                return (
                  <div style={{ fontSize: 12, color: 'var(--sage)', fontWeight: 600, marginTop: 8, lineHeight: 1.5 }}>
                    Patroon in jouw data: in je {low.n} {low.label.toLowerCase()}-waarnemingen sliep je gemiddeld{' '}
                    {(high.sleep - low.sleep).toFixed(1)}u korter dan in de {high.label.toLowerCase()}-fase.
                    De coach weegt dit voorzichtig mee — als context, niet als regel.
                  </div>
                );
              })()}
            </>
          )}
        </div>

        <SectionLabel>Hormonale klachten</SectionLabel>
        {['Opvliegers','Stemmingswisselingen','Slaapproblemen','Gewrichtsklachten','Breinmist (meno)'].map((label, i) => {
          const key = `hormoon_${i}`;
          return <CheckItem key={key} checked={!!log?.[key]} label={label} onClick={() => saveField(key, !log?.[key])} />;
        })}

        <SectionLabel>Cyclushistorie</SectionLabel>
        <div className="os-card">
          <CycleHistory onChange={() => saveFields({})} />
        </div>

        <SectionLabel>Ajovi</SectionLabel>
        <AjoviTracker />
      </div>
    );
  }

  // ── SUBTAB: MATEN ────────────────────────────────────────────
  function TabMaten() {
    // Taille en navel zijn twee verschillende maten en horen niet op één
    // getal te staan. De oude waarde van 74 cm is nooit gelabeld: het is niet
    // meer te achterhalen of dat het smalste punt was of de omtrek over de
    // navel. Die onzekerheid reist mee in de tijdlijn in plaats van dat er een
    // aanname van wordt gemaakt.
    // De vorige waarde per veld, niet per meting.
    //
    // Hier stond `measurements[0]` — alleen de nieuwste rij. Wie vorige week
    // borst, arm en dij mat en deze week alleen taille en heup, kreeg bij de
    // andere vier niets te zien: geen "(was ...)", geen houvast, en dus elke
    // keer opnieuw zoeken in de geschiedenis. Terwijl die waarde er gewoon is,
    // één rij lager.
    //
    // Nu wordt per veld de meest recente meting gezocht die dat veld
    // werkelijk heeft, met de datum erbij als hij niet van de laatste keer is.
    const laatstePerVeld = {};
    for (const m of measurements) {
      for (const f of MAAT_FIELDS) {
        if (laatstePerVeld[f.key]) continue;
        if (m?.[f.key] != null && m[f.key] !== '') {
          laatstePerVeld[f.key] = { waarde: m[f.key], date: m.date };
        }
      }
    }
    const nieuwsteDatum = measurements[0]?.date;

    // Wat staat er al voor de gekozen dag? Dat hoort zichtbaar te zijn
    // vóórdat je opslaat, niet erna: dan weet je of je aanvult of wijzigt.
    const bestaandOpDatum = measurements.find(m => m.date === matenDate) || null;
    const gaatWijzigen = MAAT_FIELDS.filter(f =>
      maten[f.key] !== '' && bestaandOpDatum?.[f.key] != null &&
      Number(bestaandOpDatum[f.key]) !== Number(maten[f.key]));
    const blijftStaan = bestaandOpDatum
      ? MAAT_FIELDS.filter(f => bestaandOpDatum[f.key] != null && maten[f.key] === '')
      : [];

    return (
      <div>
        <SectionLabel style={{ marginTop: 0 }}>Nieuwe meting (cm)</SectionLabel>

        {/* Voor welke dag vul je in? Dit stond er als een kaal datumveld met
            het woordje "historisch" ernaast. Nu staat de dag voluit, want je
            moet het kunnen lezen zonder na te denken. */}
        <div className="os-card" data-maten-datumkop
          style={{ marginBottom: 10,
            borderLeft: `4px solid ${matenDate === currentDate ? 'var(--sage)' : 'var(--gold)'}` }}>
          <div style={{ fontSize: 13, fontWeight: 800, fontFamily: 'var(--font-serif)' }}>
            Meting voor {formatNLLong(matenDate)}
          </div>
          <div style={{ fontSize: 11, color: 'var(--sub)', lineHeight: 1.5, marginTop: 2 }}>
            {matenDate === currentDate
              ? 'Vandaag. Kies hieronder een andere datum om een eerdere dag alsnog in te vullen.'
              : 'Een eerdere dag. Wat je invult komt op deze datum te staan en telt meteen mee in je trends.'}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
            <input type="date" className="os-input" value={matenDate} max={currentDate}
              data-maten-datum
              onChange={e => e.target.value && setMatenDate(e.target.value)}
              style={{ flex: 1 }} />
            {matenDate !== currentDate && (
              <button onClick={() => setMatenDate(currentDate)}
                style={{ fontSize: 11, fontWeight: 700, padding: '5px 10px', borderRadius: 6,
                  border: '1px solid var(--green)', background: 'var(--card)',
                  color: 'var(--green)', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                naar vandaag
              </button>
            )}
          </div>

          {/* Niets stilzwijgend overschrijven: wat er al staat, staat er. */}
          {bestaandOpDatum && (
            <div style={{ fontSize: 11, color: 'var(--sub)', lineHeight: 1.55, marginTop: 8,
              paddingTop: 8, borderTop: '1px solid var(--border)' }} data-maten-bestaand>
              Op deze dag staat al: {MAAT_FIELDS.filter(f => bestaandOpDatum[f.key] != null)
                .map(f => `${f.label.toLowerCase()} ${bestaandOpDatum[f.key]}`).join(', ')}.
              {blijftStaan.length > 0 && ' Wat je leeg laat blijft staan.'}
              {gaatWijzigen.length > 0 && (
                <span style={{ display: 'block', color: 'var(--rust)', fontWeight: 700,
                  marginTop: 4 }} data-maten-wijziging>
                  Je wijzigt: {gaatWijzigen.map(f =>
                    `${f.label.toLowerCase()} ${bestaandOpDatum[f.key]} → ${maten[f.key]}`).join(', ')}.
                </span>
              )}
            </div>
          )}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
          {MAAT_FIELDS.map(f => (
            <div key={f.key}>
              <div style={{ fontSize: 11, color: 'var(--ghost)', marginBottom: 4 }}>
                {f.label}{laatstePerVeld[f.key]
                  ? ` (was ${laatstePerVeld[f.key].waarde}${
                    laatstePerVeld[f.key].date !== nieuwsteDatum
                      ? ` op ${laatstePerVeld[f.key].date.slice(5)}` : ''})`
                  : ''}
              </div>
              <input className="os-input" type="number" step="0.5" inputMode="decimal"
                placeholder="cm"
                value={maten[f.key]}
                onChange={e => setMaten(prev => ({ ...prev, [f.key]: e.target.value }))} />
              {f.hint && (
                <div style={{ fontSize: 10, color: 'var(--ghost)', lineHeight: 1.4, marginTop: 3 }}>
                  {f.hint}
                </div>
              )}
            </div>
          ))}
        </div>
        {/* ── Wat er die dag speelde ──────────────────────────────
            Een taille van 73 zegt iets anders op een dag dat je vocht
            vasthoudt. Dit staat bij de meting omdat je het dáár bedenkt, en
            het gaat naar dezelfde dag-context die de beeldvergelijker leest —
            niet naar een tweede plek die daarnaast leeft. */}
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--divide)' }}
          data-maat-context>
          <SectionLabel style={{ marginTop: 0 }}>Wat speelde er die dag?</SectionLabel>
          <div style={{ fontSize: 11, color: 'var(--ghost)', lineHeight: 1.5, marginBottom: 7 }}>
            Optioneel, en het weegt echt mee: vocht verandert je taille met
            centimeters — meer dan een maand training. De coach en de
            beeldvergelijker krijgen dit erbij en verlagen hun zekerheid als het
            maar op één van twee momenten speelde.
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}
            data-maat-toestanden>
            {DAY_CONDITIONS.map(c => (
              <button key={c.id} data-toestand={c.id} title={c.leesrichting}
                className={`os-toggle-chip ${matenToestand.includes(c.id) ? 'active' : ''}`}
                onClick={() => toggleToestand(c.id)}
                style={{ fontSize: 12 }}>
                {c.label}
              </button>
            ))}
          </div>
          <textarea className="os-input" rows={2} data-maat-opmerking
            placeholder="Bijvoorbeeld: dag 9 cyclus, dag ervoor zware migraine, voel me opgeblazen"
            value={matenNotitie} onChange={e => setMatenNotitie(e.target.value)}
            style={{ resize: 'vertical', fontFamily: 'var(--font)', lineHeight: 1.55,
              width: '100%', fontSize: 12.5 }} />
          {cycleDayOf(matenDate) != null && (
            <div style={{ fontSize: 11, color: 'var(--ghost)', marginTop: 5 }}
              data-maat-cyclusdag>
              Cyclusdag {cycleDayOf(matenDate)} — die gaat automatisch mee, die hoef je
              er niet bij te typen.
            </div>
          )}
        </div>

        <button className="os-btn-save" onClick={saveMaten} disabled={savingMaten}>
          {savingMaten ? 'Opslaan…' : 'Maten opslaan'}
        </button>

        {measurements.length > 0 && (
          <>
            <SectionLabel>Geschiedenis</SectionLabel>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', padding: '6px 4px', color: 'var(--ghost)', fontWeight: 600 }}>Datum</th>
                    {MAAT_FIELDS.map(f => (
                      <th key={f.key} style={{ textAlign: 'right', padding: '6px 4px', color: 'var(--ghost)', fontWeight: 600 }}>
                        {f.label}
                      </th>
                    ))}
                    {/* Het gewicht van diezelfde dag. Een taille zonder
                        gewicht ernaast is maar de helft van het verhaal. */}
                    <th style={{ textAlign: 'right', padding: '6px 4px', color: 'var(--ghost)', fontWeight: 600 }}>
                      Gewicht
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {measurements.slice(0, 8).map((m, i) => {
                    const meta = sessionMeta(m.date);
                    const cond = conditionsOf(meta);
                    return (
                    <React.Fragment key={i}>
                    <tr style={{ borderTop: '1px solid var(--divide)' }}>
                      <td style={{ padding: '7px 4px', color: 'var(--sub)' }}>{m.date?.slice(5)}</td>
                      {MAAT_FIELDS.map(f => (
                        <td key={f.key} style={{ textAlign: 'right', padding: '7px 4px', fontWeight: m[f.key] ? 600 : 400 }}>
                          {m[f.key] ? `${m[f.key]}` : '—'}
                        </td>
                      ))}
                      {(() => {
                        const w = weightNear(m.date, logs || {});
                        return (
                          <td data-maat-gewicht={m.date}
                            style={{ textAlign: 'right', padding: '7px 4px',
                              fontWeight: w?.exact ? 600 : 400,
                              color: w ? (w.exact ? 'inherit' : 'var(--sub)') : 'var(--ghost)',
                              whiteSpace: 'nowrap' }}
                            title={w && !w.exact ? `Gewogen op ${w.date}, ${w.note}` : undefined}>
                            {w ? `${Number(w.weight).toFixed(1).replace('.', ',')}${w.exact ? '' : '*'}` : '—'}
                          </td>
                        );
                      })()}
                      <td style={{ textAlign: 'right', padding: '7px 0' }}>
                        <button onClick={async () => {
                          if (!window.confirm(`Meting van ${m.date} verwijderen?`)) return;
                          await store.deleteMeasurement(m.date);
                          setMeasurements(await store.getMeasurements());
                        }}
                          style={{ background: 'none', border: 'none', color: 'var(--ghost)', cursor: 'pointer', fontSize: 14 }}>×</button>
                      </td>
                    </tr>
                    {/* Wat er die dag speelde, direct onder het getal. Een
                        taille van 73 leest anders met "vocht vasthouden"
                        eronder, en die zin hoort er dus bij te staan. */}
                    {(meta?.note || cond.length > 0) && (
                      <tr data-maat-context-rij={m.date}>
                        <td colSpan={MAAT_FIELDS.length + 3}
                          style={{ padding: '0 4px 8px', fontSize: 11, lineHeight: 1.5,
                            color: 'var(--sub)' }}>
                          {cond.length > 0 && (
                            <span style={{ color: 'var(--gold)', fontWeight: 700 }}>
                              {cond.map(id => DAY_CONDITIONS.find(c => c.id === id)?.label).join(' · ')}
                            </span>
                          )}
                          {cond.length > 0 && meta?.note ? ' — ' : ''}
                          {meta?.note}
                        </td>
                      </tr>
                    )}
                    </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div style={{ fontSize: 11, color: 'var(--ghost)', lineHeight: 1.6, marginTop: 6 }}
              data-maten-teller>
              {measurements.length > 8
                ? `De laatste 8 van ${measurements.length} metingen. `
                : `Alle ${measurements.length} ${measurements.length === 1 ? 'meting' : 'metingen'}. `}
              Een gewicht met * komt van een andere dag dan de meting — binnen drie
              dagen ervoor of erna. Zonder * is het van dezelfde dag.
            </div>
          </>
        )}
      </div>
    );
  }

  // ── SUBTAB: MEDICATIE ────────────────────────────────────────
  function TabMedicatie() {
    return (
      <div>
        <SectionLabel style={{ marginTop: 0 }}>
          Dagelijks ({medsChecked}/{MEDS.length} ingenomen)
        </SectionLabel>
        {MEDS.map(med => (
          <CheckItem key={med.id}
            checked={!!log?.[med.id]}
            label={med.label}
            sub={med.detail}
            onClick={() => toggleMed(med.id)} />
        ))}

        <SectionLabel>Zo nodig</SectionLabel>
        {PRN_MEDS.map(med => (
          <CheckItem key={med.id}
            checked={(log?.prn_meds || []).includes(med.id)}
            label={med.label}
            sub={med.detail}
            onClick={() => togglePrn(med.id)} />
        ))}

        <SectionLabel>Supplementen</SectionLabel>
        {SUPPLEMENTS.map(sup => (
          <CheckItem key={sup.id}
            checked={(log?.supplements || []).includes(sup.id)}
            label={sup.label}
            sub={sup.detail}
            onClick={() => toggleSupplement(sup.id)} />
        ))}
      </div>
    );
  }

  // ── RENDER ───────────────────────────────────────────────────
  return (
    <div>
      {/* Workout registratie modal */}
      {showWorkoutForm && (
        <WorkoutForm
          defaultDate={currentDate}
          defaultSessionNr={nextSession.nr}
          logs={logs}
          saveFields={saveFields}
          initialWorkout={editingWorkout}
          onSaved={() => setPlanRefresh(k => k + 1)}
          onClose={() => { setShowWorkoutForm(false); setEditingWorkout(null); }}
        />
      )}


      {/* Subtabs */}
      <SubTabs tabs={SUBTABS} active={subTab} onChange={setSubTab} />

      {/* Tab content — als functie-aanroep, niet als <Component/>: de nested
          functies krijgen elke render een nieuwe identiteit en zouden anders
          hun hele subtree (incl. KrachtModule-state) remounten. */}
      <div className="os-content" style={{ paddingTop: 16 }}>
        {subTab === 0 && TabTraining()}
        {subTab === 1 && TabHerstel()}
        {subTab === 2 && TabBody()}
        {subTab === 3 && TabCyclus()}
        {subTab === 4 && TabVoeding()}
        {subTab === 5 && TabMedicatie()}
      </div>
    </div>
  );
}
