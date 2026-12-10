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

import React, { useEffect, useMemo, useState } from 'react';
import { hoeder, meter } from '../coachRollen';
import { loadDoel, saveDoel, bmi, gewichtTrend } from '../lichaamsdoel';
import { energieBeeld } from '../fase0';
import { efficiencyTrend } from '../efficiency';
import { earlyWarnings } from '../runningHistory';
import { series, rollingMean, latest } from '../timeline';
import { slaapWeek } from '../trendalarm';
import { reeks as groeneReeks } from '../groenedag';
import { loadChallenge, dayNumber as challengeDag } from '../challenge75';
import { photoStore, leesFotoStatus, FOTO_STATUS_UITLEG, fotoUrl } from '../photoStore';
import { streefbeeld, loadDoelfoto, saveDoelfoto } from '../streefbeeld';
import { maandBeeld, coachRegel, SOORT as MIJLSOORT } from '../mijlpalen';
import { economyAnalysis } from '../economyAnalysis';
import { cyclePosition } from '../cyclePatterns';
import { todayLocal, addDays as addDagen, daysBetween } from '../datetime';
import LichaamScreen from './LichaamScreen';
import FotoVergelijk from './FotoVergelijk';
import RaceGoalEditor from './RaceGoalEditor';
import Challenge75 from './Challenge75';
import DailyFeed from './DailyFeed';
import WeekFotos from './WeekFotos';
import MijnBewijs from './MijnBewijs';
import ToenNu from './ToenNu';
import Koelkast from './Koelkast';

// ── Eén getal, met zijn richting in woorden ─────────────────────
//
// Zij vroeg om één dashboard waar de voortgang op staat: gewicht, foto's,
// metingen, de acht minuten, hardlopen, HRV, slaap. Dit is de bouwsteen
// ervan.
//
// Twee regels die hier met opzet gelden. De richting staat in wóórden en
// niet alleen in een kleur — kleur alleen is geen informatie voor wie hem
// niet ziet, en bij haar gaat het om verschillen van een halve kilo waar
// groen of grijs te weinig over zegt. En het getal draagt de tekstkleur
// van de app, niet de kleur van zijn eigen reeks: de kleur hoort bij het
// streepje ernaast, niet bij het cijfer.
function Tegel({ label, waarde, eenheid, richting, kleur = 'var(--sage)', test }) {
  return (
    <div style={{ flex: '1 1 86px', minWidth: 86 }} {...(test ? { [test]: '1' } : {})}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <span style={{ width: 3, height: 10, borderRadius: 2, background: kleur,
          flexShrink: 0 }} />
        <span style={{ fontSize: 9, color: 'var(--ghost)', fontWeight: 700,
          textTransform: 'uppercase', letterSpacing: '0.4px' }}>{label}</span>
      </div>
      <div style={{ fontSize: 19, fontWeight: 800, fontFamily: 'var(--font-serif)',
        lineHeight: 1.15, marginTop: 1 }}>
        {waarde ?? '—'}
        {waarde != null && eenheid
          ? <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--ghost)' }}>
            {' '}{eenheid}</span>
          : null}
      </div>
      <div style={{ fontSize: 9.5, color: 'var(--sub)', lineHeight: 1.35,
        minHeight: 13 }}>{richting || ''}</div>
    </div>
  );
}

// Een lijntje van veertien dagen. Geen assen en geen raster: dit toont de
// vórm, en het getal ernaast is de meting. Het laatste punt is dik, want
// dat is waar zij staat.
function Lijntje({ punten, kleur = 'var(--clay)', hoogte = 26 }) {
  if (!punten || punten.length < 2) return null;
  const w = 100, h = hoogte;
  const min = Math.min(...punten), max = Math.max(...punten);
  const spreiding = max - min || 1;
  const xy = punten.map((v, i) => [
    (i / (punten.length - 1)) * w,
    h - 2 - ((v - min) / spreiding) * (h - 4),
  ]);
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const [lx, ly] = xy[xy.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none"
      style={{ display: 'block', overflow: 'visible' }} aria-hidden="true">
      <path d={d} fill="none" stroke={kleur} strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <circle cx={lx} cy={ly} r="3" fill={kleur} />
    </svg>
  );
}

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
  const [challenge, setChallenge] = useState(false);
  const [wegingOpen, setWeging] = useState(false);
  // De fotoreeks moet opnieuw tekenen zodra er een foto bij komt. Zonder
  // dit signaal stond een net toegevoegde dagfoto wel in de opslag en in
  // het raster, maar niet in de feed eronder — en dan lijkt het alsof
  // hij niet is opgeslagen.
  const [fotoTick, setFotoTick] = useState(0);
  // Komen er foto's uit de cloud terug nadat dit scherm al stond, dan
  // opnieuw kijken. Zonder dit bleef de fotokaart leeg op een toestel dat
  // net is ingelogd — zie de uitleg in App.jsx.
  useEffect(() => {
    const opnieuw = () => setFotoTick(t => t + 1);
    window.addEventListener('gc-fotos-vernieuwd', opnieuw);
    return () => window.removeEventListener('gc-fotos-vernieuwd', opnieuw);
  }, []);
  // De uitkomst van het laatste ophalen, zodat een leeg fotoscherm kan
  // zeggen waarom het leeg is in plaats van alleen leeg te zijn.
  const [fotoHalen, setFotoHalen] = useState(false);
  const fotoStatus = useMemo(() => leesFotoStatus(), [fotoTick, fotoHalen]);
  const [doelInvoer, setDoelInvoer] = useState('');

  // ── Kom je hier via een knop, dan moet je zien waarvoor je kwam ──
  //
  // Vanaf de racekaart kun je op de datum van een gelopen training
  // klikken om hem te corrigeren. Die knop zet openTrainingOp en stuurt
  // je naar Lijn. Maar de metingen staan hier dichtgeklapt, dus landde
  // zij op een scherm waar niets gebeurd leek te zijn — de uitklapper
  // zat eromheen en die wist er niets van.
  useEffect(() => { if (openTrainingOp) setMetingen(true); }, [openTrainingOp]);

  const m = useMemo(() => meter({ currentDate, logs }), [currentDate, logs]);
  const lijn = useMemo(() => hoeder({ currentDate, logs, m }), [currentDate, logs, m]);
  const trend = useMemo(() => gewichtTrend({ logs, currentDate }), [logs, currentDate]);
  const energie = useMemo(() => energieBeeld({ currentDate, logs }), [currentDate, logs]);
  const eff = useMemo(() => { try { return efficiencyTrend({ currentDate }); }
    catch { return { known: false }; } }, [currentDate]);

  // ── De gelaagde lezing van dat ene getal ─────────────────────
  //
  // Het getal alleen is een thermometer zonder weerbericht, en erger: het
  // getal plus een richting is een uitspraak over haar lichaam die net zo
  // goed over zand, een slechte nacht of haar luteale fase kan gaan. Zij
  // viel daar eerder over en had gelijk — haar economie zakte omdat ze
  // haar wandelpauze had ingekort, dus liep ze trager in een dichtere
  // sessie. Dat is geen vormverlies maar een ruil.
  //
  // Deze twee bronnen stonden in RunDashboard, dat weg is. Dit is de
  // enige kaart waar ze thuishoren: "sneller worden bij een lagere
  // hartslag" is haar doel, en dit is het enige getal dat zegt of het
  // werkt. Zonder deze weging kan de kaart haar vertellen dat ze
  // achteruitgaat terwijl ze vooruitgaat.
  const lezing = useMemo(() => {
    try { return earlyWarnings({ logs, currentDate })?.reading || null; }
    catch { return null; }
  }, [logs, currentDate]);
  const weging = useMemo(() => {
    try { return economyAnalysis({ logs, currentDate }); } catch { return null; }
  }, [logs, currentDate]);
  const cyclus = useMemo(() => { try { return cyclePosition(currentDate, { asOf: currentDate }); }
    catch { return { known: false }; } }, [currentDate]);
  const doel = lijn.doel;

  // ── Het dashboard ────────────────────────────────────────────
  //
  // Zij vroeg: ik mis de progressie in één dashboard met foto's, metingen
  // en de dagelijkse acht minuten, inclusief hardloopprogressie, HRV en
  // slaap.
  //
  // Dat staat hier en niet op een vierde tabblad, want dat is precies wat
  // Lijn is: waar sta ik, over weken en maanden. De onderdelen stonden er
  // al — alleen zaten ze achter vier uitklappers, en dan is het geen
  // dashboard maar een archief. Dus komen de getallen bovenaan en blijven
  // de uitklappers voor het invullen en corrigeren.
  //
  // Alles komt uit timeline.js: één bron, dezelfde die de rest van de app
  // leest. Geen tweede berekening voor het dashboard — dat was de ziekte
  // waar deze herinrichting over ging.
  const paneel = useMemo(() => {
    const getal = (metric, dagen = 7) => {
      try { return { nu: latest(metric, { asOf: currentDate })?.value ?? null,
        gem: rollingMean(metric, dagen, { asOf: currentDate }) }; }
      catch { return { nu: null, gem: null }; }
    };
    const reeks = (metric, dagen = 14) => {
      try {
        return series(metric, { asOf: currentDate,
          since: addDagen(currentDate, -(dagen - 1)) })
          .map(o => o.value).filter(v => typeof v === 'number');
      } catch { return []; }
    };
    const slaap = (() => {
      try { return slaapWeek({ currentDate, logs }); }
      catch { return { slecht: 0, gemeten: 0 }; }
    })();
    return {
      gewicht: getal('weight'), gewichtLijn: reeks('weight'),
      rust: getal('hr_rest'), rustLijn: reeks('hr_rest'),
      hrv: getal('hrv'), hrvLijn: reeks('hrv'),
      slaapUur: rollingMean('sleep_hours', 7, { asOf: currentDate }),
      slaap,
    };
  }, [currentDate, logs]);

  // De uitdaging: het dagnummer en of vandaag af is. De reeks staat al in
  // de groene dag op Vandaag; hier gaat het om de acht minuten zelf.
  const uitdaging = useMemo(() => {
    try {
      const st = loadChallenge();
      if (!st?.startDate) return { loopt: false };
      const dag = challengeDag(currentDate, st);
      const vandaag = st.days?.[currentDate] || null;
      const gedaan = Object.keys(st.days || {}).length;
      return { loopt: dag != null && dag >= 1, dag, vandaag, gedaan };
    } catch { return { loopt: false }; }
  }, [currentDate, fotoTick]);

  // De oudste en de nieuwste progressiefoto van hetzelfde aanzicht, naast
  // elkaar. Dat is wat "progressie met foto's" betekent: niet een album
  // maar twee beelden en de tijd ertussen.
  const [fotoPaar, setFotoPaar] = useState(null);
  // De koelkastfoto die zij zelf aanwees. Staat die er niet, dan valt de
  // kaart terug op het nieuwste fotomoment — met de knop om te kiezen.
  const [doelfotoBeeld, setDoelfotoBeeld] = useState(null);
  useEffect(() => {
    let af = false;
    photoStore.getAll?.().then(sessies => {
      if (af || !Array.isArray(sessies) || !sessies.length) return;
      const metVoor = sessies.filter(x => x.views?.voor);
      const bron = metVoor.length >= 2 ? metVoor : sessies;
      const nieuw = bron[0];
      const oud = bron[bron.length - 1];
      const kies = (ses) => ses?.views?.voor || Object.values(ses?.views || {})[0] || null;
      if (nieuw && oud && nieuw.date !== oud.date) {
        setFotoPaar({ nieuw: { ...kies(nieuw), date: nieuw.date },
          oud: { ...kies(oud), date: oud.date }, aantal: sessies.length });
      } else if (nieuw) {
        setFotoPaar({ nieuw: { ...kies(nieuw), date: nieuw.date }, oud: null,
          aantal: sessies.length });
      }
    }).catch(() => {});
    return () => { af = true; };
  }, [fotoTick]);

  useEffect(() => {
    let af = false;
    const keuze = loadDoelfoto();
    if (!keuze) { setDoelfotoBeeld(null); return undefined; }
    photoStore.getAll?.().then(sessies => {
      if (af || !Array.isArray(sessies)) return;
      const ses = sessies.find(x => x.date === keuze.date);
      const beeld = ses?.views?.[keuze.type] || Object.values(ses?.views || {})[0] || null;
      setDoelfotoBeeld(beeld ? { ...beeld, date: keuze.date } : null);
    }).catch(() => {});
    return () => { af = true; };
  }, [fotoTick]);

  function bewaarDoel() {
    const v = parseFloat(String(doelInvoer).replace(',', '.'));
    if (Number.isNaN(v) || v < 40 || v > 120) return;
    saveDoel({ ...doel, doelKg: v });
    setDoelInvoer('');
    showFlash?.({ icon: '✓', text: `Doel op ${String(v).replace('.', ',')} kg` });
  }

  const nl = (v, d = 1) => (v == null ? null : String(Number(v).toFixed(d)).replace('.', ','));

  // Waar ze naartoe gaat, en wat deze maand daaraan bijdraagt. Zie
  // streefbeeld.js en mijlpalen.js — en let op de toon daar: laten
  // verlangen, niet afrekenen. Dat vroeg zij expliciet.
  const streef = useMemo(() => {
    try { return streefbeeld({ currentDate, logs }); } catch { return null; }
  }, [currentDate, logs, fotoTick]);
  const maand = useMemo(() => {
    try { return maandBeeld({ currentDate }); } catch { return { known: false }; }
  }, [currentDate]);

  return (
    <div data-lijnscherm>

      {/* ── De finishfoto ──────────────────────────────────────
          Bovenaan, en met opzet vóór het dashboard: zij vroeg om een
          koelkastfoto — elke dag kunnen kijken waar je naartoe streeft.
          Dat hoort boven waar je nu staat te staan, niet eronder.

          De foto is háár keuze uit haar eigen progressiefoto's. Niet een
          foto van iemand anders en niet iets wat de app verzint: het
          beeld moet van haar zijn, anders is het geen streefbeeld maar
          een reclame. */}
      {streef && (
        <Kaart titel="Waar je naartoe gaat" kleur="var(--gold)" test="data-streefbeeld">
          <div style={{ fontSize: 14.5, fontWeight: 800,
            fontFamily: 'var(--font-serif)', lineHeight: 1.3 }}>
            {streef.kop}
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 8,
            alignItems: 'flex-start' }}>
            {/* De koelkastfoto zelf. Staat er nog geen keuze, dan het
                nieuwste fotomoment — met de uitnodiging om te kiezen. */}
            {(doelfotoBeeld || fotoPaar?.nieuw) && (
              <div style={{ width: 96, flexShrink: 0 }}>
                <img src={fotoUrl(doelfotoBeeld || fotoPaar.nieuw)}
                  alt="Jouw streefbeeld"
                  style={{ width: '100%', borderRadius: 8, display: 'block',
                    border: `2px solid ${doelfotoBeeld ? 'var(--gold)' : 'var(--border)'}` }} />
                <div style={{ fontSize: 9, color: 'var(--ghost)', marginTop: 2 }}>
                  {doelfotoBeeld ? 'jouw koelkastfoto' : 'nieuwste foto'}
                </div>
                {fotoPaar?.nieuw && (
                  <button type="button" data-kies-doelfoto
                    onClick={() => {
                      const al = loadDoelfoto();
                      saveDoelfoto(al ? null : { date: fotoPaar.nieuw.date,
                        type: fotoPaar.nieuw.type || 'voor' });
                      setFotoTick(t => t + 1);
                    }}
                    style={{ background: 'none', border: 'none', padding: 0,
                      marginTop: 2, color: 'var(--sage)', fontSize: 9.5,
                      fontWeight: 700, cursor: 'pointer', textAlign: 'left' }}>
                    {doelfotoBeeld ? 'losmaken' : 'deze vastzetten'}
                  </button>
                )}
              </div>
            )}

            <div style={{ flex: 1, minWidth: 0 }}>
              {streef.regels.map(r => (
                <div key={r.id} data-streef={r.id}
                  style={{ marginBottom: 9, paddingBottom: 9,
                    borderBottom: '1px dashed var(--border)' }}>
                  <div style={{ fontSize: 13, fontWeight: 800 }}>{r.doel}</div>
                  {r.nu && (
                    <div style={{ fontSize: 10.5, color: 'var(--sub)' }}>
                      nu: {r.nu}{r.onderweg ? ` · ${r.onderweg}` : ''}
                    </div>
                  )}
                  {!r.nu && r.onderweg && (
                    <div style={{ fontSize: 10.5, color: 'var(--sub)' }}>{r.onderweg}</div>
                  )}
                  <div style={{ fontSize: 10, color: 'var(--ghost)', lineHeight: 1.45,
                    marginTop: 2 }}>{r.wat}</div>
                </div>
              ))}
            </div>
          </div>
        </Kaart>
      )}

      {/* ── Deze maand ─────────────────────────────────────────
          De mijlpalen uit haar eigen Trello-maandkaarten, met het aantal
          dagen ertussen en wat elke soort met de training doet. Een race
          vraagt een taper, een festival een korte nacht, een reisdag
          wandelen in plaats van lopen.

          Met de ouderdom erbij. Een mijlpalenlijst die stil veroudert is
          erger dan geen lijst: dan werkt zij naar een datum toe die al
          verschoven is. Zie mijlpalen.js — de app kan Trello zelf niet
          lezen, dus dit is een lezer en geen koppeling. */}
      {maand.known && (maand.dezeMaand.length > 0 || maand.volgende) && (
        <Kaart titel={`Deze maand · ${maand.maandNaam}`} kleur="var(--clay)"
          test="data-maandmijlpalen">
          {maand.gewichtDoel != null && (
            <div style={{ fontSize: 12.5, fontWeight: 700 }} data-maand-gewicht>
              Gewicht deze maand: {nl(maand.gewichtDoel, 1)} kg
            </div>
          )}
          {maand.kop && (
            <div style={{ fontSize: 10.5, color: 'var(--ghost)', lineHeight: 1.45,
              marginTop: 2 }}>{maand.kop}</div>
          )}

          <div style={{ marginTop: 8 }}>
            {maand.komend.map(x => {
              const regel = coachRegel(x);
              return (
                <div key={`${x.datum}-${x.wat}`} data-mijlpaal={x.datum}
                  style={{ display: 'flex', gap: 8, alignItems: 'baseline',
                    marginBottom: 6 }}>
                  <div style={{ width: 46, flexShrink: 0, textAlign: 'right' }}>
                    <div style={{ fontSize: 13, fontWeight: 800,
                      fontFamily: 'var(--font-serif)', lineHeight: 1 }}>
                      {x.dagen}
                    </div>
                    <div style={{ fontSize: 8.5, color: 'var(--ghost)' }}>
                      {x.dagen === 1 ? 'dag' : 'dagen'}
                    </div>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12 }}>
                      {MIJLSOORT[x.soort]?.icoon} {x.wat}
                    </div>
                    <div style={{ fontSize: 9.5, color: 'var(--ghost)' }}>
                      {x.datum.slice(8)}-{x.datum.slice(5, 7)}
                      {regel ? ` · ${regel.tekst}` : ''}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Waar deze lijst vandaan komt en hoe hij bijgewerkt wordt.
              Zij koos: bijwerken als ze erom vraagt, geen dagelijkse
              achtergrondtaak. Dan moet de app wél zeggen wanneer het
              tijd is om te vragen — anders is "als ik erom vraag" in de
              praktijk "nooit meer". */}
          {maand.verouderd ? (
            <div style={{ fontSize: 10, color: 'var(--rust)', lineHeight: 1.45,
              marginTop: 6 }} data-mijlpalen-oud>{maand.verouderd}</div>
          ) : (
            <div style={{ fontSize: 9.5, color: 'var(--ghost)', lineHeight: 1.45,
              marginTop: 6 }} data-mijlpalen-herkomst>
              Uit je Trello-maandkaarten
              {maand.ouderdom != null
                ? `, ${maand.ouderdom === 0 ? 'vandaag' : `${maand.ouderdom} dagen terug`} ingelezen`
                : ''}. {maand.vraag}
            </div>
          )}
        </Kaart>
      )}

      {/* ── Het dashboard ──────────────────────────────────────
          Vijf getallen, de foto's en de acht minuten — alles wat zij
          "progressie" noemt, boven de vouw en zonder te klikken.

          De richting staat in woorden naast elk getal. Een pijl of een
          kleur alleen zegt bij haar te weinig: het gaat om verschillen
          van een halve kilo of drie slagen, en dan moet er staan hoeveel
          en over hoeveel tijd. */}
      <Kaart titel="Waar je staat" kleur="var(--sage)" test="data-paneel">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          <Tegel label="gewicht" eenheid="kg" kleur="var(--clay)" test="data-tegel-gewicht"
            waarde={nl(paneel.gewicht.gem ?? paneel.gewicht.nu, 1)}
            richting={trend.known
              ? `${trend.perWeek < 0 ? '−' : '+'}${nl(Math.abs(trend.perWeek), 2)} per week`
              : 'nog geen lijn'} />
          <Tegel label="rusthartslag" eenheid="bpm" kleur="var(--rust)" test="data-tegel-rust"
            waarde={paneel.rust.gem != null ? Math.round(paneel.rust.gem) : null}
            richting={paneel.rust.nu != null
              ? `vandaag ${Math.round(paneel.rust.nu)}` : 'niet gemeten'} />
          <Tegel label="hrv" eenheid="ms" kleur="var(--gold)" test="data-tegel-hrv"
            waarde={paneel.hrv.gem != null ? Math.round(paneel.hrv.gem) : null}
            richting={paneel.hrv.nu != null
              ? `vandaag ${Math.round(paneel.hrv.nu)}` : 'niet gemeten'} />
          <Tegel label="slaap" eenheid="u" kleur="var(--sage)" test="data-tegel-slaap"
            waarde={nl(paneel.slaapUur, 1)}
            richting={paneel.slaap.gemeten
              ? `${paneel.slaap.slecht} van ${paneel.slaap.gemeten} nachten slecht`
              : 'niet ingevuld'} />
          {eff.known && (
            <Tegel label="economie" kleur="var(--sage)" test="data-tegel-economie"
              waarde={nl(eff.current, 3)}
              richting={`${eff.deltaPct > 0 ? '+' : ''}${nl(eff.deltaPct, 1)}% over ${eff.count} sessies`} />
          )}
        </div>

        {/* De vorm van de laatste veertien dagen. Het getal hierboven is
            de meting; dit is alleen de vorm, dus geen assen. */}
        {paneel.gewichtLijn.length >= 2 && (
          <div style={{ marginTop: 10 }} data-paneel-lijn={paneel.gewichtLijn.length}>
            <div style={{ fontSize: 9, color: 'var(--ghost)', fontWeight: 700,
              textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: 2 }}>
              gewicht, laatste veertien dagen
            </div>
            <Lijntje punten={paneel.gewichtLijn} kleur="var(--clay)" />
          </div>
        )}
      </Kaart>

      {/* ── Progressie in beeld ────────────────────────────────
          Twee foto's en de tijd ertussen. Dat is wat zij mist: niet een
          album maar het verschil. De hele reeks staat onder "foto's". */}
      {fotoPaar?.nieuw && (
        <Kaart titel="Progressie in beeld" kleur="var(--clay)" test="data-paneel-fotos">
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
            {fotoPaar.oud && (
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 9, color: 'var(--ghost)', fontWeight: 700,
                  textTransform: 'uppercase', letterSpacing: '0.4px' }}>toen</div>
                <img src={fotoUrl(fotoPaar.oud)} alt={`Progressiefoto ${fotoPaar.oud.date}`}
                  style={{ width: '100%', borderRadius: 8, display: 'block',
                    border: '1px solid var(--border)' }} />
                <div style={{ fontSize: 10, color: 'var(--sub)' }}>{fotoPaar.oud.date}</div>
              </div>
            )}
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 9, color: 'var(--ghost)', fontWeight: 700,
                textTransform: 'uppercase', letterSpacing: '0.4px' }}>nu</div>
              <img src={fotoUrl(fotoPaar.nieuw)} alt={`Progressiefoto ${fotoPaar.nieuw.date}`}
                style={{ width: '100%', borderRadius: 8, display: 'block',
                  border: '1px solid var(--border)' }} />
              <div style={{ fontSize: 10, color: 'var(--sub)' }}>{fotoPaar.nieuw.date}</div>
            </div>
          </div>
          <div style={{ fontSize: 10.5, color: 'var(--ghost)', lineHeight: 1.45,
            marginTop: 6 }}>
            {fotoPaar.oud
              ? `${daysBetween(fotoPaar.oud.date, fotoPaar.nieuw.date)} dagen ertussen, `
                + `${fotoPaar.aantal} fotomomenten in totaal.`
              : `Eén fotomoment. Met een tweede wordt dit een vergelijking.`}
          </div>
          {/* De invoer hoort bij het beeld. Zij vroeg "waar voer ik die in?"
              en het antwoord was tot nu toe: nergens — zie WeekFotos.jsx. */}
          <div style={{ marginTop: 10, paddingTop: 8,
            borderTop: '1px solid var(--border)' }}>
            <WeekFotos date={currentDate} onChanged={() => setFotoTick(t => t + 1)} />
          </div>
        </Kaart>
      )}

      {/* ── Geen foto's: zeggen waarom ─────────────────────────
          Zij meldde twee keer "de foto's doen het nog niet". De kaart
          hierboven verscheen simpelweg niet, en een kaart die er niet is
          legt niets uit. Nu staat hier het verschil tussen "er zijn geen
          foto's" en "ik kon er niet bij" — met een knop om het opnieuw te
          proberen, zodat zij niet afhankelijk is van een herstart. */}
      {!fotoPaar?.nieuw && (
        <Kaart titel="Progressie in beeld" kleur="var(--clay)" test="data-paneel-fotos-leeg">
          <div style={{ fontSize: 11.5, color: 'var(--sub)', lineHeight: 1.5 }}
            data-fotostatus={fotoStatus?.fout || (fotoStatus ? 'ok' : 'onbekend')}>
            {fotoStatus?.fout
              ? (FOTO_STATUS_UITLEG[fotoStatus.fout]
                || `Je foto's konden niet worden opgehaald (${fotoStatus.fout}).`)
              : fotoHalen
                ? 'Bezig met ophalen…'
                : fotoStatus
                  ? 'Er staan nog geen progressiefoto’s op dit toestel. '
                    + 'Twee foto’s maken hiervan een vergelijking.'
                  : 'Nog niet gekeken of er foto’s in de cloud staan.'}
          </div>
          <button type="button" data-fotostatus-opnieuw disabled={fotoHalen}
            onClick={async () => {
              setFotoHalen(true);
              try {
                await photoStore.restoreFromCloud({ onDag: () => setFotoTick(t => t + 1) });
              } finally {
                setFotoHalen(false);
                setFotoTick(t => t + 1);
              }
            }}
            style={{ marginTop: 8, fontSize: 11, fontWeight: 700, padding: '6px 10px',
              borderRadius: 8, border: '1px solid var(--border)',
              background: 'transparent', color: 'var(--ink)',
              cursor: fotoHalen ? 'default' : 'pointer' }}>
            {fotoHalen ? 'bezig…' : 'Haal mijn foto’s op'}
          </button>
          <div style={{ marginTop: 10, paddingTop: 8,
            borderTop: '1px solid var(--border)' }}>
            <WeekFotos date={currentDate} onChanged={() => setFotoTick(t => t + 1)} />
          </div>
        </Kaart>
      )}

      {/* ── De acht minuten ────────────────────────────────────
          De bodem van haar dag, en het enige dat ze aantoonbaar
          volhoudt. Het rooster van 75 dagen staat eronder. */}
      {uitdaging.loopt && (
        /* Deze kaart heette "De acht minuten". Dat is ook de naam van de
           uitklapbare oefeningenlijst in de 75-dagenkaart hieronder, en
           dan staan er op één scherm twee klikbare dingen met dezelfde
           naam — verwarrend voor haar, en de testsuite klikte meteen de
           verkeerde. De kaart heet nu naar wat hij toont: de reeks. */
        <Kaart titel="Jouw reeks" kleur="var(--gold)" test="data-paneel-acht">
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <div style={{ fontSize: 19, fontWeight: 800,
              fontFamily: 'var(--font-serif)' }}>
              dag {uitdaging.dag}
            </div>
            <div style={{ fontSize: 11.5, color: uitdaging.vandaag
              ? 'var(--sage)' : 'var(--sub)' }}>
              {uitdaging.vandaag ? 'vandaag gedaan' : 'vandaag nog niet'}
            </div>
          </div>
          <div style={{ fontSize: 10.5, color: 'var(--ghost)', marginTop: 3 }}>
            {uitdaging.gedaan} dagen afgevinkt. Afvinken en de foto van vandaag
            staan onder “75 dagen”.
          </div>
        </Kaart>
      )}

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

      {/* ── Loopeconomie ───────────────────────────────────────
          Haar kernmaat: meters per minuut per hartslag. Dit blok zat in
          ProgressieScreen, dat helemaal uit terugkijkende analyses
          bestond en weg is — maar dít getal is het enige dat zegt of
          het werkt. Zonder dit is "sneller worden bij een lagere
          hartslag" niet te volgen. */}
      {eff.known && (
        <Kaart titel="Loopeconomie" test="data-economie">
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <div style={{ fontSize: 24, fontWeight: 900,
              fontFamily: 'var(--font-serif)', lineHeight: 1 }}>
              {String(eff.current).replace('.', ',')}
            </div>
            <div style={{ fontSize: 12, color: eff.direction === 'beter'
              ? 'var(--sage)' : 'var(--sub)' }}>
              {eff.deltaPct > 0 ? '+' : ''}{String(eff.deltaPct).replace('.', ',')}%
            </div>
          </div>

          {/* Twee regels die niet hetzelfde zeggen, en daarom naast
              elkaar mogen staan:

                eff.line  — het niveau. Bij welke hartslag loop je welk
                            tempo, nú. Dat ís haar doel in één zin.
                de lezing — de richting, en of die richting wel iets
                            betekent.

              Onder zes vergelijkbare sessies valt het woord "achteruit"
              hier niet, en als haar sessievorm veranderde heet het een
              ruil en geen verlies. Dat is de regel waar zij eerder over
              viel, en terecht. */}
          <div style={{ fontSize: 11.5, lineHeight: 1.5, marginTop: 6 }}>
            {eff.line}.
          </div>
          <div style={{ fontSize: 11.5, lineHeight: 1.5, marginTop: 4 }}
            data-economie-lezing={lezing?.level || 'geen'}>
            {lezing?.available ? (
              <>
                <strong style={{ color: lezing.level === 'achteruit' ? 'var(--rust)'
                  : (lezing.level === 'vooruit' || lezing.level === 'ruil')
                    ? 'var(--sage)' : 'var(--text)' }}>
                  {lezing.label}.
                </strong>{' '}
                <span style={{ color: 'var(--sub)' }}>{lezing.detail}</span>
              </>
            ) : null}
          </div>

          {/* Deze twee zinnen horen bij het getal en niet achter een
              uitklapper. Waar het op rust en wat het indrukt zonder dat
              haar vorm verandert: dat is precies wat ontbrak toen zij
              hier eerder over viel. */}
          <div style={{ fontSize: 10, color: 'var(--ghost)', lineHeight: 1.45,
            marginTop: 5 }}>
            Meters per minuut gedeeld door je hartslag, over {eff.count} sessies.
            Zand, hitte, slaaptekort en je luteale fase drukken dit getal zonder
            dat je vorm verandert — lees de trend, niet één sessie.
          </div>

          <button type="button" onClick={() => setWeging(v => !v)}
            data-economie-weging={wegingOpen ? 'open' : 'dicht'}
            style={{ background: 'none', border: 'none', padding: 0, marginTop: 7,
              color: 'var(--sage)', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
            {wegingOpen ? '▾ waarom dit getal zo staat' : '▸ waarom dit getal zo staat'}
          </button>

          {wegingOpen && (
            <div style={{ marginTop: 7 }}>
              {/* De hele weging, en niet alleen wat de conclusie
                  veranderde. Een factor die stil wordt overgeslagen lijkt
                  achteraf meegewogen terwijl dat niet gebeurde. Dus staat
                  er ook bij wat niet van toepassing was en wat niet is
                  vastgelegd. */}
              {weging?.available && weging.factors?.length > 0 && (
                <div style={{ marginBottom: 8, paddingLeft: 9,
                  borderLeft: '2px solid var(--border)' }} data-weging={weging.factors.length}>
                  <div style={{ fontSize: 9.5, fontWeight: 700, color: 'var(--muted)',
                    textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: 3 }}>
                    Wat ik heb meegewogen
                  </div>
                  {weging.factors.map(f => (
                    <div key={f.id} style={{ fontSize: 11, lineHeight: 1.45, marginBottom: 3 }}
                      data-factor={f.id} data-gewicht={f.weight}>
                      <span style={{ fontWeight: 700, color: f.weight === 'groot' ? 'var(--gold)'
                        : f.weight === 'matig' ? 'var(--sub)' : 'var(--ghost)' }}>
                        {f.naam}
                      </span>
                      <span style={{ fontSize: 9.5, color: 'var(--ghost)', marginLeft: 5,
                        border: '1px solid var(--border)', borderRadius: 99, padding: '0 5px' }}>
                        {f.weightLabel}
                      </span>
                      <div style={{ color: 'var(--sub)' }}>{f.text}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Een analyse zonder handeling laat haar met een getal zitten. */}
              {weging?.available && weging.advice?.length > 0 && (
                <div style={{ marginBottom: 8 }} data-economie-advies={weging.verdict}>
                  <div style={{ fontSize: 9.5, fontWeight: 700, color: 'var(--muted)',
                    textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: 3 }}>
                    Wat ik je zou adviseren
                  </div>
                  {weging.advice.map((r, i) => (
                    <div key={i} style={{ fontSize: 11.5, lineHeight: 1.5, marginBottom: 3,
                      display: 'flex', gap: 6 }}>
                      <span style={{ color: 'var(--sage)' }}>·</span><span>{r}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* De as die eerder helemaal ontbrak: werd de wandelpauze
                  korter, dan is trager lopen de prijs van een dichtere
                  sessie en niet het bewijs van verval. */}
              {weging?.form?.available && (
                <div style={{ fontSize: 10.5, color: 'var(--ghost)', lineHeight: 1.5,
                  marginBottom: 8 }} data-sessievorm>
                  Vorm van de sessies: wandelpauze {String(weging.form.pauseFrom).replace('.', ',')} → {String(weging.form.pauseTo).replace('.', ',')} min ·
                  blok {String(weging.form.blockFrom).replace('.', ',')} → {String(weging.form.blockTo).replace('.', ',')} min ·
                  echt lopen {weging.form.runShareFrom}% → {weging.form.runShareTo}% van de sessie
                </div>
              )}
            </div>
          )}
        </Kaart>
      )}

      {/* ── Cyclus ─────────────────────────────────────────────
          Eén regel. Zij vroeg vandaag naar haar cyclus en het antwoord
          bleek: niet de fase maar de weekdag voorspelt haar dagen. Maar
          de kalender staat wél vast, en haar laatluteale fase is
          aantoonbaar haar duurste. */}
      {cyclus.known && cyclus.day != null && (
        <Kaart titel="Cyclus" kleur="var(--gold)" test="data-cyclusdag">
          <div style={{ fontSize: 12.5 }}>
            <strong>Dag {cyclus.day}</strong>
            {cyclus.phase && cyclus.phase !== 'onbekend' ? ` · ${cyclus.phase}` : ''}
          </div>
          {cyclus.note && (
            <div style={{ fontSize: 10.5, color: 'var(--ghost)', lineHeight: 1.45,
              marginTop: 3 }}>{cyclus.note}</div>
          )}
        </Kaart>
      )}

      {/* ── VERLANGEN · Toen & Nu ──────────────────────────────
          Tegelijk de langetermijnmonitoring waar zij eerder om vroeg:
          hetzelfde tempo, een stijgende hartslag, over maanden. Dat is
          het patroon dat in december 2023 begon en pas een jaar later
          werd opgemerkt. Zie toennu.js. */}
      <Kaart titel="Toen & nu" kleur="var(--sage)" test="data-lijn-toennu">
        <ToenNu currentDate={currentDate} logs={logs} />
      </Kaart>

      {/* ── VERLANGEN · De digitale koelkast ───────────────────
          Haar eigen beelden en zinnen, per thema. Eén ervan komt elke dag
          op Vandaag terecht via Future Self. */}
      <Kaart titel="Mijn koelkast" kleur="var(--gold)" test="data-lijn-koelkast">
        <Koelkast currentDate={currentDate}
          onChanged={() => setFotoTick(t => t + 1)} />
      </Kaart>

      {/* ── VERLANGEN · Mijn Bewijs ────────────────────────────
          Wat er aantoonbaar gebeurd is, uit haar eigen gegevens, plus wat
          zij er zelf bij zet. Vier soorten, waarvan er drie géén prestatie
          zijn — zie bewijs.js voor waarom dat zo moet. */}
      <Kaart titel="Mijn bewijs" kleur="var(--sage)" test="data-lijn-bewijs">
        <MijnBewijs currentDate={currentDate} logs={logs} />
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

      {/* ── De 75 dagen ────────────────────────────────────────
          Verhuisd van Vandaag, waar hij elke dag een tekort toonde. Hier
          is hij wat hij is: een project dat loopt. */}
      <button type="button" onClick={() => setChallenge(v => !v)}
        data-lijn-challenge={challenge ? 'open' : 'dicht'}
        style={{ background: 'none', border: 'none', padding: 0, marginBottom: 10,
          color: 'var(--sage)', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
        {challenge ? '▾ je 75 dagen' : '▸ je 75 dagen'}
      </button>
      {challenge && (
        <>
          <Challenge75 currentDate={currentDate}
            onChanged={() => setFotoTick(t => t + 1)} />
          {/* De fotoreeks zelf: dit is waar de 75 dagen voor zijn. Hij
              stond als eigen subtab onder Progressie en verdween met dat
              scherm — terwijl "hoe ik eruit zie op de foto" een van haar
              vier mijlpaalsporen is. */}
          <DailyFeed currentDate={currentDate} refreshKey={fotoTick} />
        </>
      )}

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
