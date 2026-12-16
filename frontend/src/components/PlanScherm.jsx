// ── Plan: de week vooruit ───────────────────────────────────────
//
// WAT ZIJ VROEG
//
// "Waar kan ik vooruit kijken naar welke hardlooptraining ik die week
// moet doen? Idem voor planning van kracht." En daarna: "We gebruiken de
// Science2Move-trainingen. Enige wat de app doet is de progressie
// monitoren."
//
// Dus staat hier het plan en niets anders. Geen tweede mening per dag,
// geen aangepaste dosis, geen voorstel van de app ernaast. Wat
// Science2Move voor die dag voorschreef, en of de details ervan bekend
// zijn.
//
// Dit tabblad bestond al als Race en verscheen alleen zes weken voor een
// race. Daarmee was er na zaterdag zeven maanden geen plek waar stond
// wat de week inhoudt — een gat dat ik zelf maakte bij de herinrichting.
// Nu staat het er altijd, en komt de racekaart er onder te staan zolang
// er een race is.

import React, { useMemo, useState } from 'react';
import { planWeek, planVoortgang, PLAN_DREMPEL_HR, PLAN_DREMPEL_TEMPO_MS } from '../science2move';
import { loadBib } from '../kracht';
import KrachtSessie from './KrachtSessie';
import { todayLocal } from '../datetime';

const KLEUR = {
  Run: 'var(--sage)',
  Strength: 'var(--clay)',
  'Day Off': 'var(--border)',
};
const SOORT = { Run: 'Hardlopen', Strength: 'Kracht', 'Day Off': 'Rust' };

// ── Een stapgrens in de getallen die zij elders ziet ────────────
//
// De export geeft percentages van een drempel. Haar horloge en
// TrainingPeaks geven hartslagen en tempo's. Zolang de app percentages
// toont moet zij zelf rekenen om te weten of ze goed loopt — en dan doet
// ze dat niet, of verkeerd.
//
// TrainingPeaks rondt naar beneden af (83% van 148 = 122,8 → 122); dat
// doen we hier ook, anders staan er twee verschillende getallen voor
// dezelfde stap.
//
// Een stap zonder min en max heeft soms wél een doel (de wandelpauze:
// doel 70%). Die hoort er ook te staan.
function grens(s, p) {
  const heeft = s.min != null && s.max != null;
  if (!heeft && s.doel == null) return null;
  const pct = heeft ? [s.min, s.max] : [s.doel];

  if (s.eenheid === 'PercentOfThresholdHr') {
    const drempel = p.drempelHr || PLAN_DREMPEL_HR;
    const bpm = pct.map(x => Math.floor((x / 100) * drempel));
    return `${bpm.join('–')} bpm (${pct.join('–')}%)`;
  }
  if (s.eenheid === 'PercentOfThresholdSpeed') {
    const drempel = p.drempelTempoMs || PLAN_DREMPEL_TEMPO_MS;
    // Sneller percentage = sneller tempo = lager getal, dus de volgorde
    // draait om: 95–99% van de drempelsnelheid is 6:32–6:16/km.
    const tempos = pct.map(x => tempoUitSnelheid((x / 100) * drempel));
    return `${[...tempos].reverse().join('–')}/km (${pct.join('–')}%)`;
  }
  return heeft ? `${s.min}–${s.max}%` : `${s.doel}%`;
}

// m/s naar m:ss per kilometer.
function tempoUitSnelheid(ms) {
  if (!ms || ms <= 0) return '—';
  const sec = Math.round(1000 / ms);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

function Dag({ d, open, onOpen, heeftBib }) {
  // De volledige Science2Move-uitleg staat achter een eigen knopje, los
  // van het uitklappen van de dag zelf: anders moet zij elke dag door een
  // scherm vol theorie heen om bij de stappen te komen.
  const [uitlegOpen, setUitlegOpen] = useState(false);
  const p = d.plan;
  const kleur = KLEUR[p?.soort] || 'var(--border)';
  const isRust = p?.soort === 'Day Off';

  return (
    <div className="os-card" data-plandag={d.datum} data-plansoort={p?.soort || 'geen'}
      style={{ marginBottom: 8, borderLeft: `3px solid ${kleur}`,
        opacity: isRust ? 0.75 : 1 }}>
      <div onClick={() => onOpen(open ? null : d.datum)}
        style={{ cursor: p ? 'pointer' : 'default', display: 'flex',
          alignItems: 'baseline', gap: 10 }}>
        <div style={{ width: 46, flexShrink: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 800 }}>
            {d.dagnaam} {d.datum.slice(8)}
          </div>
          {d.isVandaag && (
            <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--gold)' }}>
              vandaag
            </div>
          )}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          {p ? (
            <>
              <div style={{ fontSize: 12.5, fontWeight: 800 }}>
                {p.titel || SOORT[p.soort] || '—'}
              </div>
              <div style={{ fontSize: 11, color: 'var(--sub)' }}>
                {[
                  p.minuten ? `${p.minuten} min` : null,
                  p.km ? `${String(p.km).replace('.', ',')} km` : null,
                  p.tempo ? `${p.tempo}/km` : null,
                ].filter(Boolean).join(' · ') || SOORT[p.soort]}
              </div>
            </>
          ) : (
            <div style={{ fontSize: 12, color: 'var(--ghost)' }}>
              Geen Science2Move-training op deze dag
            </div>
          )}
        </div>
      </div>

      {open && p && (
        <div style={{ marginTop: 8, paddingTop: 8,
          borderTop: '1px solid var(--border)' }}>
          {/* De uitgewerkte stappen, als die er zijn. Voor 45 van de 48
              looptrainingen en alle 31 krachttrainingen is dat niet zo,
              en dan staat dat er — in plaats van een gereconstrueerde
              structuur die er echt uitziet. */}
          {p.stappenBekend && p.stappen ? (
            <div data-planstappen>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--muted)',
                textTransform: 'uppercase', letterSpacing: '0.4px',
                marginBottom: 4 }}>
                De sessie, uit het bestand
              </div>
              {p.stappen.map((blok, bi) => (
                <div key={bi} style={{ marginBottom: 5 }}>
                  {blok.herhaal > 1 && (
                    <div style={{ fontSize: 11, fontWeight: 700,
                      color: 'var(--gold)' }}>
                      {blok.herhaal}×
                    </div>
                  )}
                  {(blok.stappen || []).map((s, si) => (
                    <div key={si} style={{ fontSize: 11, lineHeight: 1.5,
                      paddingLeft: blok.herhaal > 1 ? 10 : 0 }}>
                      <strong>{s.naam}</strong> — {Math.round(s.sec / 60) >= 1
                        ? `${Math.round(s.sec / 60)} min` : `${s.sec} sec`}
                      {/* ── Dezelfde getallen als in TrainingPeaks ──
                          Hier stond "83–86% van 148 bpm". Dat is correct en
                          toch onbruikbaar: haar horloge en TrainingPeaks
                          tonen 122 - 127bpm, en zij moet twee schermen naast
                          elkaar kunnen leggen zonder zelf te rekenen.
                          Afronden naar beneden, want zo doet TrainingPeaks
                          het ook (83% van 148 = 122,8 → 122). */}
                      {grens(s, p) && (
                        <span style={{ color: 'var(--sub)' }}>
                          {' '}· {grens(s, p)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ))}
              {p.anker === 'hartslag' && (
                <div style={{ fontSize: 11, color: 'var(--ghost)', lineHeight: 1.45,
                  marginTop: 4 }} data-plananker>
                  De percentages gaan over de drempelhartslag van dít plan
                  ({p.drempelHr || PLAN_DREMPEL_HR}). Dat is een ander getal dan je
                  CPET-VT2 van 156 en dan de werkdrempel die de app zelf meet.
                  Ze worden niet samengevoegd.
                </div>
              )}
            </div>
          ) : (
            // ── Niet waarschuwen wat je er net onder zet ────────
            // Hier stond op een krachtdag "voor de krachttrainingen
            // staan er geen oefeningen in het schema", pal boven vier
            // oefeningen. Dat was waar toen het er stond en spreekt
            // zichzelf tegen sinds de bibliotheek er is. Op een
            // krachtdag mét oefeningen zegt het blok hieronder zelf al
            // waar ze vandaan komen; deze regel is dan overbodig.
            (p.soort !== 'Strength' || !heeftBib) && (
              <div style={{ fontSize: 11, color: 'var(--rust)', lineHeight: 1.5 }}
                data-planonbekend>
                De uitgewerkte stappen van deze training zitten niet in de
                export. {p.soort === 'Strength'
                  ? 'Voor de krachttrainingen staan er geen oefeningen in het schema.'
                  : 'Drie van de 48 looptrainingen hebben een uitgewerkt bestand; deze niet.'}
                {' '}Wat hier staat is wat het schema wél zegt: titel, duur en afstand.
              </div>
            )
          )}

          {/* ── De oefeningen van een krachtdag ─────────────────
              Science2Move schrijft voor de 31 krachtdagen niets voor.
              Deze oefeningen komen uit haar eigen geschiedenis bij
              Cathelijne, 2022 tot 2024, en zijn dus een voorstel en geen
              voorschrift. Dat verschil staat erbij en wordt niet
              weggepoetst: de regel hierboven blijft staan dat het schema
              geen oefeningen geeft, en dit blok staat daar los onder.
              Elke oefening draagt het historische aantal én een
              startvariant, want het historische aantal is waar zij vóór
              long covid stond en niet waar ze morgen begint. */}
          {/* Met de oefenbibliotheek erin is de krachtdag geen lijstje
              meer maar een sessie die je kunt doen: afvinken, timer,
              overslaan, invullen wat er werkelijk gebeurde. Zonder die
              bibliotheek valt het terug op de lijst eronder, zodat een
              toestel dat hem nog niet heeft opgehaald niets mist. */}
          {p.soort === 'Strength' && heeftBib && (
            <div style={{ marginTop: 8, paddingTop: 8,
              borderTop: '1px dashed var(--border)' }}>
              <KrachtSessie datum={d.datum} titel={p.titel} />
            </div>
          )}

          {p.kracht && !heeftBib && (
            <div style={{ marginTop: 8, paddingTop: 8,
              borderTop: '1px dashed var(--border)' }} data-plankracht={p.kracht.blok}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--muted)',
                textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: 2 }}>
                Blok {p.kracht.blok} · {p.kracht.titel}
              </div>
              <div style={{ fontSize: 11, color: 'var(--rust)', lineHeight: 1.45,
                marginBottom: 6 }} data-plankracht-herkomst>
                Uit je eigen oefeningen bij Cathelijne, niet uit Science2Move.
                Kies er een paar die passen; alles hoeft niet.
              </div>
              {p.kracht.oefeningen.map((o, i) => (
                <div key={i} style={{ fontSize: 11, lineHeight: 1.5, marginBottom: 5 }}
                  data-plankracht-oefening>
                  <strong>{o.naam}</strong>
                  {o.start && (
                    <span style={{ color: 'var(--gold)' }}> — begin met {o.start}</span>
                  )}
                  {o.historisch && (
                    <div style={{ fontSize: 11, color: 'var(--sub)' }}>
                      Vroeger: {o.historisch}
                    </div>
                  )}
                  {o.let_op && (
                    <div style={{ fontSize: 11, color: 'var(--ghost)' }}>
                      {o.let_op}
                    </div>
                  )}
                </div>
              ))}
              {p.kracht.regels.length > 0 && (
                <div style={{ marginTop: 6, paddingTop: 6,
                  borderTop: '1px dotted var(--border)' }} data-plankracht-regels>
                  <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--muted)',
                    textTransform: 'uppercase', letterSpacing: '0.4px',
                    marginBottom: 3 }}>
                    Zoals Cathelijne het je leerde
                  </div>
                  {p.kracht.regels.map((r, i) => (
                    <div key={i} style={{ fontSize: 11, lineHeight: 1.45,
                      color: 'var(--sub)' }}>
                      · {r.regel}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── De uitleg van Science2Move, letterlijk ──────────
              Zij vroeg: "ik wil dat je de exacte tekst en uitleg van mn
              trainingen overneemt." Dus staat hier de omschrijving uit de
              export woord voor woord, inclusief de links.
              Hij is lang (tot duizend tekens) en zou de dagkaart anders
              onleesbaar maken, dus eerst de eerste zinnen en daarna de
              hele tekst op haar verzoek. Niets wordt weggelaten. */}
          {p.toelichting && (
            <div style={{ marginTop: 8, paddingTop: 8,
              borderTop: '1px dashed var(--border)' }}>
              <div style={{ fontSize: 11, color: 'var(--sub)', lineHeight: 1.5 }}
                data-plantoelichting>
                {uitlegOpen || p.toelichting.length <= 180
                  ? p.toelichting
                  : `${p.toelichting.slice(0, 180).trimEnd()}…`}
              </div>
              {p.toelichting.length > 180 && (
                <button type="button" data-plantoelichting-meer
                  onClick={(e) => { e.stopPropagation(); setUitlegOpen(v => !v); }}
                  style={{ marginTop: 4, fontSize: 11, fontWeight: 700,
                    color: 'var(--sage)', background: 'none', border: 'none',
                    padding: 0, cursor: 'pointer' }}>
                  {uitlegOpen ? 'minder' : 'lees de hele uitleg'}
                </button>
              )}
              {p.toelichtingCoach && (
                <div style={{ fontSize: 11, color: 'var(--ink)', lineHeight: 1.5,
                  marginTop: 6 }} data-plantoelichting-coach>
                  <strong>Van je coach:</strong> {p.toelichtingCoach}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function PlanScherm({ currentDate = todayLocal(), children }) {
  const [open, setOpen] = useState(currentDate);
  const [dagen, setDagen] = useState(7);
  const heeftBib = useMemo(() => {
    try { return (loadBib()?.oefeningen || []).length > 0; } catch { return false; }
  }, []);

  const week = useMemo(() => {
    try { return planWeek({ currentDate, dagen }); }
    catch { return { known: false, waarom: 'Het plan kon niet gelezen worden.' }; }
  }, [currentDate, dagen]);
  const voortgang = useMemo(() => {
    try { return planVoortgang({ currentDate }); } catch { return { known: false }; }
  }, [currentDate]);

  return (
    <div className="os-screen" data-planscherm>
      <div className="os-card" style={{ marginBottom: 12 }} data-planhoofd>
        <div style={{ fontSize: 15, fontWeight: 800,
          fontFamily: 'var(--font-serif)' }}>
          Science2Move
        </div>
        {voortgang.known ? (
          <div style={{ fontSize: 11.5, color: 'var(--sub)', marginTop: 3 }}
            data-planvoortgang={voortgang.week}>
            Week {voortgang.week} van {voortgang.weken} · {voortgang.loopdagenGehad} van{' '}
            {voortgang.loopdagen} loopdagen geweest
          </div>
        ) : (
          <div style={{ fontSize: 11.5, color: 'var(--rust)', marginTop: 3 }}>
            Het schema is nog niet ingelezen.
          </div>
        )}
        {week.rand && (
          <div style={{ fontSize: 11, color: 'var(--gold)', lineHeight: 1.5,
            marginTop: 6 }} data-planrand>
            {week.rand}
          </div>
        )}
        <div style={{ fontSize: 11, color: 'var(--ghost)', lineHeight: 1.45,
          marginTop: 6 }}>
          Dit is het schema zoals het er staat. De app past het niet aan — hij
          houdt bij hoe je erop reageert en meldt het als de lijn over langere
          tijd de verkeerde kant op gaat.
        </div>
      </div>

      {week.known && (
        <>
          <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            {[7, 14].map(n => (
              <button key={n} type="button" data-planvenster={n}
                onClick={() => setDagen(n)}
                style={{ flex: 1, padding: '7px 10px', fontSize: 11.5,
                  fontWeight: dagen === n ? 800 : 600,
                  background: dagen === n ? 'var(--sage)' : 'var(--wash)',
                  color: dagen === n ? '#fff' : 'var(--ink)',
                  border: `1px solid ${dagen === n ? 'var(--sage)' : 'var(--border)'}`,
                  borderRadius: 7, cursor: 'pointer' }}>
                {n} dagen
              </button>
            ))}
          </div>
          {week.dagen.map(d => (
            <Dag key={d.datum} d={d} open={open === d.datum} onOpen={setOpen}
              heeftBib={heeftBib} />
          ))}
        </>
      )}

      {/* De racekaart komt hieronder te staan zolang er een race is. */}
      {children}
    </div>
  );
}
