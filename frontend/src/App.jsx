import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { USER, herlaadProfiel, profielGeladen } from './config';
import { store } from './store';
import { restoreFromCloud } from './sync';
import { importeerTrainingPeaks } from './tpImport';
import { photoStore } from './photoStore';
import { dreamStore } from './dreamStore';
import { workoutImages } from './workoutImages';
import { backfillFromHistory, scorePredictions } from './predictionLog';

import VandaagScreen   from './components/VandaagScreen';
import DagScherm       from './components/DagScherm';
import DagFotoKaart    from './components/DagFotoKaart';
import FutureSelf      from './components/FutureSelf';
import MijnRitme       from './components/MijnRitme';
import DagKop          from './components/DagKop';
import VerlangenScherm from './components/VerlangenScherm';
import LijnScherm      from './components/LijnScherm';
import PlanScherm      from './components/PlanScherm';
import { loadRaceGoals } from './raceGoalModel';
import RacePlanScreen from './components/RacePlanScreen';
import Settings        from './components/Settings';
import SyncStatus      from './components/SyncStatus';
import Onboarding      from './components/Onboarding';
import StravaCallback  from './components/StravaCallback';
import { todayLocal, addDays } from './datetime';
import { ingestStravaWorkouts, enrichRecentSegments, deriveSegmentsFromStreams } from './stravaIngest';

// ── Van zeven tabbladen naar drie ───────────────────────────────
//
// Zeven tabbladen is te veel voor één vraag per dag, en het was ook de
// plek waar de dubbelingen zichtbaar werden: dezelfde vraag kreeg op
// Vandaag een ander antwoord dan op Ameland.
//
//   Vandaag  de dagloop: mag het, wat doe je, wat levert het op
//   Lijn     de lange lijn: gewicht, kracht, hardlopen, mijlpalen
//   Race     alleen zichtbaar als er een race in zicht is
//
// Week, Leven, Progressie en Coach zijn opgegaan in Lijn of vervallen.
// Lichaam blijft bereikbaar vanuit Lijn, want daar worden trainingen
// gecorrigeerd en metingen ingevuld.
const TABS_BASIS = ['Vandaag', 'Lijn'];
// ── Het derde tabblad: Verlangen ────────────────────────────────
//
// Zij liet een ontwerp zien met vier tabbladen: Vandaag, Lijn, Verlangen,
// Plan. Een vierde tabblad gaat in tegen de herinrichting van eerder
// (zeven terug naar drie) en toch is dit de goede kant op, om twee
// redenen.
//
// Ten eerste gaat het niet om een vierde categorie maar om een verhuizing:
// de koelkast, Mijn Bewijs en Toen & Nu stonden op Lijn, en Lijn was al
// het scherm dat in de UX-toets als te vol uit de bus kwam — vijftien
// blokken, de zeven-tabbladenklacht één niveau hoger. Ze daar weghalen
// maakt Lijn lichter in plaats van de app zwaarder.
//
// Ten tweede beantwoorden ze een andere vraag. Vandaag is "wat doe ik
// nu", Lijn is "waar sta ik", Plan is "wat staat er", en dit is "waar ga
// ik heen". Dat is geen variant op het tweede; het is de reden voor de
// andere drie.
const TAB_VERLANGEN = 'Verlangen';
// Het vierde tabblad. Heette Race en verscheen alleen bij een race; nu is
// Science2Move het leidende schema en staat het er altijd.
const TAB_PLAN = 'Plan';
const MAX_FUTURE_DAYS = 90;

// Kalenderdag in Europe/Amsterdam — nooit de UTC-datum, die rond
// middernacht nog op gisteren staat.
const today = todayLocal;

function dayNumber(date) {
  const start = new Date(USER.startDate);
  const d = new Date(date);
  return Math.max(1, Math.floor((d - start) / 86400000) + 1);
}

export default function App() {
  const [tab, setTab] = useState(0);
  // Haar profiel — startdatum, doelgewicht, hartslagafspraak — staat in
  // haar opslag en niet in de code. Op een toestel dat het al eens heeft
  // opgehaald staat het er meteen; op een nieuw toestel moet de cloud
  // eerst binnen zijn. Tot die tijd tonen we de app niet, want een
  // scherm dat één keer met een leeg profiel rekent onthoudt dat.
  const [profielKlaar, setProfielKlaar] = useState(profielGeladen());
  // Komt het profiel pas ná de eerste render binnen, dan moeten de
  // schermen opnieuw rekenen: een useMemo met lege afhankelijkheden
  // houdt anders het lege profiel vast. Deze teller zit in de key van de
  // inhoud en zorgt voor één verse opbouw. Hij loopt alleen op als er
  // echt iets veranderde, zodat er bij een normale start niets knippert.
  const [profielTick, setProfielTick] = useState(0);
  // Komen er foto's uit de cloud terug terwijl de app al staat, dan moet
  // de Future Self-kaart opnieuw naar een beeld zoeken. Hetzelfde signaal
  // dat Lijn gebruikt; zie de uitleg bij restoreFromCloud hieronder.
  const [fotoTick, setFotoTick] = useState(0);
  useEffect(() => {
    const opnieuw = () => setFotoTick(t => t + 1);
    window.addEventListener('gc-fotos-vernieuwd', opnieuw);
    return () => window.removeEventListener('gc-fotos-vernieuwd', opnieuw);
  }, []);
  // ── Race alleen als er een race is ────────────────────────────
  //
  // De Hoeder laat verlopen dingen verlopen. Een racetabblad dat het
  // hele jaar blijft staan is hoe Ameland vier maanden lang alle andere
  // doelen overstemde. Hij verschijnt zes weken vooraf en verdwijnt de
  // dag erna.
  const raceNabij = useMemo(() => {
    try {
      const vandaag = today();
      const over6w = new Date(new Date(`${vandaag}T12:00:00`).getTime() + 42 * 86400000)
        .toISOString().slice(0, 10);
      return loadRaceGoals({ includeDisabled: false })
        .some(g => g?.date && g.date >= vandaag && g.date <= over6w);
    } catch { return false; }
  }, []);
  // ── Het derde tabblad heet nu Plan, en blijft staan ───────────
  //
  // Het heette Race en verscheen zes weken voor een race. Daarmee was er
  // na zaterdag zeven maanden geen plek waar stond wat de week inhoudt —
  // en dat was precies haar vraag. Science2Move is nu het leidende
  // schema, dus staat dat hier altijd; de racekaart komt eronder zolang
  // er een race is.
  const TABS = [...TABS_BASIS, TAB_VERLANGEN, TAB_PLAN];
  // Vanaf welke training is er "wijzig" geklikt? Dat gaat mee naar het
  // lichaamsscherm, zodat de juiste dag openstaat en de juiste regel
  // eruit springt. Zonder dit beland je op een dichtgeklapte lijst van
  // dertig regels en zoek je zelf de training die je net aanwees.
  const [wijzigTraining, setWijzigTraining] = useState(null);
  const [currentDate, setCurrentDate] = useState(today());
  const [log, setLog] = useState(null);
  const [logs, setLogs] = useState({});
  const [streak, setStreak] = useState(0);
  const [flash, setFlash] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [onboardingDone, setOnboardingDone] = useState(
    () => !!localStorage.getItem('gc_onboarding_done')
  );
  const flashTimer = useRef(null);

  const dayNum = dayNumber(currentDate);

  const showFlash = useCallback((icon, text) => {
    if (flashTimer.current) clearTimeout(flashTimer.current);
    setFlash({ icon, text });
    flashTimer.current = setTimeout(() => setFlash(null), 3000);
  }, []);

  const loadLog = useCallback(async (date) => {
    const data = await store.getLog(date);
    setLog(data);
  }, []);

  const loadLogs = useCallback(async () => {
    const rows = await store.getLogs();
    const map = {};
    for (const r of rows) map[r.date] = r;
    setLogs(map);
    let s = 0;
    const today = todayLocal();
    for (let i = 0; i < 90; i++) {
      const l = map[addDays(today, -i)];
      if (l && (l.run_done || l.core_done || l.mounjaro || l.candesartan || l.adhd_meds)) s++;
      else if (i > 0) break;
    }
    setStreak(s);
    return map;
  }, []);

  useEffect(() => {
    // Cloud is de bron: eerst hydrateren, daarna media synchroniseren.
    (async () => {
      // Het wachtscherm mag hooguit een tel duren. Supabase blijft bij
      // een slechte verbinding acht tot tien seconden opnieuw proberen,
      // en zo lang naar "even geduld" kijken is erger dan een scherm dat
      // zichzelf een tel later bijwerkt. Vandaar het vangnet.
      const vangnet = setTimeout(() => setProfielKlaar(true), 1500);
      const count = await restoreFromCloud().catch(() => 0);
      clearTimeout(vangnet);

      // Profiel bijtrekken vóór de imports en de dagboeken: die rekenen
      // met haar startdatum en doelgewicht.
      const voor = JSON.stringify(USER);
      herlaadProfiel();
      setProfielKlaar(true);
      if (JSON.stringify(USER) !== voor) setProfielTick(t => t + 1);
      if (count > 0) loadLog(currentDate);

      // ── Vier jaar Garmin-geschiedenis, één keer ──────────────
      //
      // Ná de cloud en vóór het laden van de dagboeken: eerst moet
      // bekend zijn wat zij zelf heeft ingevuld, want haar invoer wint.
      // Draaide dit ervóór, dan zou de import op een leeg toestel
      // Garmins getallen neerzetten en daarna haar eigen getallen uit de
      // cloud ernaast — en dan is de vraag welke de app leest.
      //
      // Hij markeert zichzelf als gedaan, dus dit kost alleen de eerste
      // keer iets. Zie tpImport.js voor de samenvoegregel.
      try {
        const tp = await importeerTrainingPeaks();
        if (tp.gedaan && tp.dagen > 0) {
          console.info(`TrainingPeaks-import: ${tp.samenvatting}`);
          showFlash('📈', `${tp.velden} metingen uit je Garmin-geschiedenis erbij`);
        }
      } catch (e) {
        console.warn('TrainingPeaks-import overgeslagen:', e?.message);
      }

      const map = await loadLogs();

      // Strava-activiteiten omzetten naar trainingen. Zonder deze stap
      // bestaat een run die alleen via Strava binnenkwam nergens in de app
      // en blijft de weekkalender "Gepland" tonen op een dag waarop
      // aantoonbaar gelopen is.
      try {
        const res = await ingestStravaWorkouts({ logs: map });
        if (res.ok && (res.added || res.enriched || res.logUpdates)) {
          await loadLogs();
          if (res.added) showFlash?.('🏃', `${res.added} training${res.added > 1 ? 'en' : ''} uit Strava toegevoegd`);
        }
        // Ronden nahalen voor recente runs: zonder die blokken is er geen
        // looptempo, alleen een sessietempo — en dat is iets anders.
        await enrichRecentSegments({ limit: 3 }).catch(() => {});
        // Levert het horloge geen ronden, dan leiden we de blokken alsnog af
        // uit de streams. Dat is het verschil tussen een looptempo en een
        // sessietempo waar wandelpauzes in meetellen.
        const der = await deriveSegmentsFromStreams({ limit: 4 }).catch(() => null);
        if (der?.derived) {
          await loadLogs();
          showFlash?.('📈', `Loopblokken afgeleid uit ${der.derived} sessie${der.derived > 1 ? 's' : ''}`);
        }
      } catch { /* zonder koppeling gebeurt er simpelweg niets */ }

      // De voorspellingen bijwerken. Eerst de uitkomsten aanvullen bij wat er
      // al ligt, daarna de geschiedenis reconstrueren voor dagen die er nog
      // niet in staan. Bestaande records worden nooit overschreven, dus dit is
      // veilig om elke keer te draaien.
      try {
        scorePredictions({ logs: map });
        backfillFromHistory({ logs: map });
      } catch { /* calibratie mag nooit het opstarten breken */ }
    })();

    // Ophalen, dan wat nog niet in de cloud staat alsnog omhoog, dan wat op
    // een oude padindeling staat overzetten. In die volgorde: eerst compleet
    // maken, dan pas opruimen.
    (async () => {
      // Per dag melden, niet alleen aan het eind. Haar opslag bevat ruim
      // 190 bestanden; alles-of-niets aan het eind is op een telefoon
      // minuten zwart, en dat is wat zij "de foto's doen het niet" noemt.
      const meld = (aantal) => {
        try { window.dispatchEvent(new CustomEvent('gc-fotos-vernieuwd',
          { detail: { aantal } })); } catch { /* geen window */ }
      };
      const terug = await photoStore.restoreFromCloud({ onDag: meld })
        .catch(() => 0);
      // ── Zeggen dat er foto's bij zijn ────────────────────────
      //
      // Zij meldde: "de foto's laden niet bij Lijn." Ze laadden wél,
      // alleen te laat: de kaarten bovenaan Lijn lezen IndexedDB bij het
      // binnenkomen, en op dat moment staan de foto's nog in de cloud.
      // De oude fotoschermen zaten achter een uitklapper en kwamen dus
      // ná deze stap — daarom viel het daar niet op.
      //
      // Eén signaal, zodat elk scherm dat foto's toont opnieuw kan
      // kijken in plaats van dat elk scherm zijn eigen timer bouwt.
      // En nog één keer aan het eind, ook bij nul: dan leest het scherm de
      // status en kan het zeggen waarom er niets staat in plaats van leeg
      // te blijven.
      meld(terug);
      // Eenmalige verhuizing van de challengefoto's die als 'front' waren
      // opgeslagen — mijn fout in de eerste versie van de 75-dagenkaart.
      // Doet niets als er niets te verhuizen is.
      await photoStore.migrateDailyPhotos?.().catch(() => {});
      await photoStore.pushMissingToCloud?.().catch(() => {});
      await photoStore.migratePaths?.().catch(() => {});
    })();
    // Beeldmateriaal dat eerder alleen lokaal stond alsnog veiligstellen
    dreamStore.syncWithCloud?.().catch(() => {});
    workoutImages.migrateToCloud?.().catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadLog(currentDate);
    loadLogs();
  }, [currentDate, loadLog, loadLogs]);

  // Het resultaat gaat terug naar de aanroeper, inclusief `_cloud`.
  //
  // Zonder dat kan een scherm niet weten of de cloudsave lukte, en dus ook
  // niet eerlijk melden dat er iets bewaard is. Alles staat hoe dan ook
  // lokaal; wat er op het scherm mag komen hangt af van `_cloud.ok`.
  const saveField = useCallback(async (field, value, date = null) => {
    const updated = await store.saveLog(date || currentDate, { [field]: value });
    if (!date || date === currentDate) setLog(updated);
    loadLogs();
    return updated;
  }, [currentDate, loadLogs]);

  const saveFields = useCallback(async (fields, date = null) => {
    const updated = await store.saveLog(date || currentDate, fields);
    if (!date || date === currentDate) setLog(updated);
    loadLogs();
    return updated;
  }, [currentDate, loadLogs]);

  const deleteLog = useCallback(async () => {
    await store.deleteLog(currentDate);
    setLog(null);
    loadLogs();
    showFlash('🗑️', `Dagdata ${currentDate} verwijderd`);
  }, [currentDate, loadLogs, showFlash]);

  const maxFutureDate = addDays(today(), MAX_FUTURE_DAYS);

  const shiftDay = (delta) => {
    if (delta === 0) { setCurrentDate(today()); return; }
    const newDate = addDays(currentDate, delta);
    if (newDate <= maxFutureDate) setCurrentDate(newDate);
  };

  const isFuture = currentDate > today();

  if (window.location.pathname.endsWith('/strava/callback')) {
    return (
      <StravaCallback onDone={(ok, msg) => {
        if (ok) showFlash('🏃', `Strava gekoppeld: ${msg}`);
        else showFlash('❌', `Strava fout: ${msg}`);
      }} />
    );
  }

  // Geen profiel, geen scherm. Liever een lege regel dan getallen die
  // nergens vandaan komen; zie config.js.
  if (!profielKlaar) {
    return (
      <div data-profiel-wacht style={{
        minHeight: '100vh', display: 'flex', alignItems: 'center',
        justifyContent: 'center', padding: 24, textAlign: 'center',
        color: 'var(--muted)', fontSize: 14, lineHeight: 1.7,
      }}>
        Je profiel wordt opgehaald…
      </div>
    );
  }

  if (!onboardingDone) {
    return <Onboarding onDone={() => { setOnboardingDone(true); loadLogs(); }} />;
  }

  return (
    <React.Fragment key={profielTick}>
      <div className={`flash ${flash ? 'visible' : ''}`}>
        <span className="flash-icon">{flash?.icon}</span>
        <span className="flash-text">{flash?.text}</span>
      </div>

      {showSettings && <Settings onClose={() => setShowSettings(false)} />}

      {/* Navigation */}
      <nav className="os-nav">
        {TABS.map((label, i) => (
          <button key={i} className={`os-nav-item ${tab === i ? 'active' : ''}`} onClick={() => setTab(i)}>
            {label}
          </button>
        ))}
        <button className="os-nav-settings" onClick={() => setShowSettings(true)} aria-label="Instellingen">
          ⚙
        </button>
      </nav>

      {/* Synchronisatie zichtbaar maken: één melding voor sleutels én
          beeldmateriaal. Een mislukte schrijfactie mag niet stil verdwijnen. */}
      <SyncStatus />

      {/* De schermen staan in één omhulsel met een marge aan beide kanten.
          Die marge was er nooit: elk blok lag tegen de schermrand, en op
          een telefoon van 390 breed viel "Met mensen" er rechts half af. */}
      <main className="os-scherm">
      {/* Screens — drie in plaats van zeven: Vandaag, Lijn, Plan. */}
      {tab === 0 && (
        <>
          {/* De dagloop komt uit coachRollen.js; dit scherm rekent niets
              zelf uit. Daaronder blijft staan wat de poort opent en wat
              zij aantoonbaar volhoudt: haar ochtendmeting en de
              herstelcheck. */}
          {/* ── VERLANGEN · Future Self ─────────────────────────
              Bovenaan, groot en fotografisch: waar zij naartoe gaat,
              vóór wat zij vandaag moet. Dat is de hele omkering die zij
              vroeg — "laat mij verlangen naar het resultaat, in plaats
              van mij voortdurend te herinneren aan wat ik nog moet
              doen". Hij toont niets als er geen bewijs is; zie
              futureself.js. */}
          {/* De datum en de dagpijltjes stonden onderaan dit scherm.
              Zie DagKop.jsx; hier horen ze. */}
          <DagKop currentDate={currentDate} shiftDay={shiftDay} />
          {!isFuture && (
            <FutureSelf currentDate={currentDate} logs={logs} fotoTick={fotoTick} />
          )}
          {/* ── VERLANGEN · Mijn Ritme ──────────────────────────
              De week in cirkels en drie getallen die alleen stijgen. Geen
              gebroken reeks, geen inhaalverplichting.
              Hij staat vóór het dagadvies en niet erna: zo liet zij het
              zien, en het klopt ook — eerst waar je heen gaat, dan waar
              je staat, dan pas wat je vandaag doet. */}
          <MijnRitme currentDate={currentDate} logs={logs} />
          <DagScherm logs={logs} currentDate={currentDate} saveField={saveField}
            goToTab={setTab} />
          {/* ── De fotoinvoer hoort op Vandaag ──────────────────
              Zij vroeg: "waar kan ik elke dag mn foto's invoeren van mn
              8 min challenge?" Dat de vraag gesteld wordt, is het bewijs
              dat het antwoord onvindbaar was: de invoer zat op Lijn,
              achter een uitklapper.
              Alleen de handeling staat hier, niet de teller — de hele
              75-dagenkaart is met opzet van Vandaag weggehaald omdat hij
              elke dag een tekort toonde. Zie DagFotoKaart.jsx. */}
          {!isFuture && <DagFotoKaart currentDate={currentDate} />}
          <VandaagScreen
            log={log}
            logs={logs}
            currentDate={currentDate}
            saveField={saveField}
            saveFields={saveFields}
            shiftDay={shiftDay}
            setDate={setCurrentDate}
            isFuture={isFuture}
            goToTab={setTab}
            alleenMeten
          />
        </>
      )}

      {tab === 1 && (
        <LijnScherm
          log={log}
          logs={logs}
          currentDate={currentDate}
          setDate={setCurrentDate}
          saveField={saveField}
          saveFields={saveFields}
          deleteLog={deleteLog}
          showFlash={showFlash}
          isFuture={isFuture}
          openTrainingOp={wijzigTraining}
          streak={streak}
        />
      )}

      {/* ── Verlangen: waar je heen gaat ────────────────────────
          De koelkast, je bewijs en de vergelijking over langere periodes.
          Ze stonden op Lijn en maakten dat scherm te vol; hier vormen ze
          samen één vraag in plaats van drie losse blokken. */}
      {tab === 2 && (
        <VerlangenScherm currentDate={currentDate} logs={logs} />
      )}

      {tab === 3 && (
        <PlanScherm currentDate={currentDate}>
          {raceNabij && (
            <RacePlanScreen logs={logs} currentDate={currentDate} saveField={saveField}
              onWijzigTraining={(datum) => {
                setCurrentDate(datum);
                setWijzigTraining(datum);
                setTab(1);
              }} />
          )}
        </PlanScherm>
      )}
      </main>
    </React.Fragment>
  );
}
