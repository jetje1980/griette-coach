// ── Het nieuwe Vandaag ──────────────────────────────────────────
//
// Drie regels, en verder niets. Dit scherm rekent niets uit: alles komt
// uit coachRollen.js. Dat is de hele herinrichting — zodra een scherm
// zelf gaat rekenen, is er een tweede antwoord op een vraag die al een
// eigenaar heeft, en dan staan er binnen een maand weer tien racetijden
// naast elkaar.
//
// Wat dit scherm bewust niet doet:
//
//   Geen tabellen met oordelen over sessies die voorbij zijn. Zij vroeg
//   om vooruit kijken, niet om een boekhouder.
//
//   Nergens een achterstand. Geen "x van de y", geen percentage, geen
//   rood vakje voor een dag die niet gelukt is. Zij heeft chronisch
//   schuldgevoel en verzandt daarin; een app die dat gevoel produceert
//   doet mee aan het probleem.
//
//   Nooit meer dan één voorstel, met hoogstens twee keuzes. De coach
//   bepaalt wát, zij kiest hóe.

import React, { useMemo, useState } from 'react';
import { coachVandaag, WAAROM_OPTIES, REGEL } from '../coachRollen';
import { groeneDag } from '../groenedag';
import KrachtSessie from './KrachtSessie';
import DagHerstel from './DagHerstel';
import { loadBib } from '../kracht';
import { dichterbij } from '../dichterbij';
import { VELDEN, ALLEEN_OPTIES, AFSPRAAK_OPTIES } from '../fase0';
import { todayLocal } from '../datetime';

function Regel({ label, children, kleur = 'var(--border)' }) {
  return (
    <div style={{ borderLeft: `3px solid ${kleur}`, paddingLeft: 10,
      marginBottom: 14 }}>
      <div style={{ fontSize: 10, color: 'var(--ghost)', fontWeight: 700,
        textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: 3 }}>
        {label}
      </div>
      {children}
    </div>
  );
}

function Keuze({ opties, waarde, onKies }) {
  return (
    <div style={{ display: 'flex', gap: 6 }}>
      {opties.map(o => {
        const aan = waarde === (o.waarde ?? o);
        return (
          <button key={String(o.waarde ?? o)} type="button"
            data-keuze={String(o.waarde ?? o)} data-aan={aan ? '1' : '0'}
            onClick={() => onKies(o.waarde ?? o)}
            style={{ flex: 1, background: aan ? 'var(--sage)' : 'var(--wash)',
              color: aan ? '#fff' : 'var(--ink)',
              border: `1px solid ${aan ? 'var(--sage)' : 'var(--border)'}`,
              borderRadius: 7, padding: '8px 10px', fontSize: 12.5,
              fontWeight: aan ? 800 : 600, cursor: 'pointer' }}>
            {o.label ?? o}
          </button>
        );
      })}
    </div>
  );
}

export default function DagScherm({ logs = {}, currentDate = todayLocal(),
  saveField, goToTab = null }) {
  const [uitleg, setUitleg] = useState(false);
  const [bezig, setBezig] = useState(null);

  const d = useMemo(() => coachVandaag({ currentDate, logs }),
    [currentDate, logs]);
  // Zonder oefenbibliotheek valt er niets te tonen; dan blijft de knop
  // naar Plan staan in plaats van een leeg vak.
  const heeftBib = useMemo(() => {
    try { return (loadBib()?.oefeningen || []).length > 0; } catch { return false; }
  }, []);

  const groen = useMemo(() => groeneDag({ currentDate, logs }),
    [currentDate, logs]);
  const stap = useMemo(() => {
    try { return dichterbij({ currentDate }); }
    catch { return { zin: null, actie: null, bewijs: null }; }
  }, [currentDate]);
  const [gewicht, setGewicht] = useState('');
  const [hr, setHr] = useState('');

  const dag = d.fase0.dag;
  const vragen = d.fase0.vragen;
  const gedaan = logs?.[currentDate]?.voorstel_gedaan;

  async function zet(veld, waarde) {
    setBezig(veld);
    try { await saveField(veld, waarde); } finally { setBezig(null); }
  }

  async function bewaarGewicht() {
    const v = parseFloat(String(gewicht).replace(',', '.'));
    if (Number.isNaN(v) || v < 35 || v > 150) return;
    await zet('weight', v);
    setGewicht('');
  }

  async function bewaarHr() {
    const v = parseInt(hr, 10);
    if (Number.isNaN(v) || v < 25 || v > 140) return;
    await zet('hr_rest', v);
    setHr('');
  }

  const alGewogen = logs?.[currentDate]?.weight != null;
  const alHr = logs?.[currentDate]?.hr_rest != null;

  return (
    <div data-dagscherm>

      {/* ── De trendalarmen ──────────────────────────────────────
          Boven alles, ook boven de groene dag. Dit zijn de enige vier
          meldingen in de app die niet over trainen gaan maar over de
          vraag of er iets anders aan de hand is — en bij drie van de
          vier zegt haar coach: bel je arts of revalidatieteam.

          Met de getallen erbij, zodat zij de optelsom kan nalopen. Een
          alarm dat zij niet kan narekenen leert ze wegklikken, en dan is
          het de volgende keer geen alarm meer. */}
      {d.alarmen.map(a => (
        <div key={a.id} className="os-card" data-alarm={a.id}
          style={{ marginBottom: 10, borderLeft: '3px solid var(--rust)' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
            <div style={{ fontSize: 14 }}>{a.arts ? '🩺' : '⚠'}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, lineHeight: 1.4 }}>
                {a.kop}
              </div>
              <div style={{ fontSize: 11.5, lineHeight: 1.5, marginTop: 4 }}>
                {a.advies}
              </div>
              <div style={{ fontSize: 11, color: 'var(--ghost)', lineHeight: 1.45,
                marginTop: 4 }} data-alarm-basis>
                {a.basis}
              </div>
            </div>
          </div>
        </div>
      ))}

      {/* ── De groene dag ────────────────────────────────────────
          Bovenaan, want dit is het enige mechanisme dat zij aantoonbaar
          volhoudt — en de bodem is met opzet laag: één meting. Een
          groene dag die beweging vraagt breekt ze in week één. */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10,
        padding: '10px 12px', marginBottom: 12, borderRadius: 10,
        background: groen.groen ? 'var(--sage)' : 'var(--wash)',
        color: groen.groen ? '#fff' : 'var(--ink)',
        border: `1px solid ${groen.groen ? 'var(--sage)' : 'var(--border)'}` }}
      data-groen={groen.groen ? '1' : '0'} data-reeks={groen.reeks}>
        <div style={{ fontSize: 22 }}>{groen.groen ? '✓' : '○'}</div>
        {/* ── Verlangen in plaats van een teller ────────────────
            Hier stond "Groene dag. 61 op rij." Dat is een teller: hij
            beloont gisteren, zegt niets over waar zij heen gaat, en
            maakt van vandaag een verplichting om de reeks niet te
            breken. Zij vroeg het andersom — laat mij verlangen naar de
            zee.
            Dus staat er nu wat het schema vandaag vraagt, waar dat heen
            leidt, en wat er al beweegt. De reeks blijft als stippen
            rechts: zichtbaar, maar niet de kop. Het cumulatieve getal
            staat één kaart lager in Mijn Ritme en hoeft hier niet nog
            een keer. */}
        <div style={{ flex: 1 }}>
          {stap.actie && (
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.4px',
              textTransform: 'uppercase', opacity: 0.75 }} data-stap-actie>
              Vandaag · {stap.actie}
            </div>
          )}
          <div style={{ fontSize: 13.5, fontWeight: 800, lineHeight: 1.35 }}
            data-stap-zin>
            {stap.zin || groen.kop}
          </div>
          {stap.bewijs && (
            <div style={{ fontSize: 11, opacity: 0.85, marginTop: 2 }} data-stap-bewijs>
              {stap.bewijs}
            </div>
          )}
        </div>
        {/* De reeks als rij stippen. Veertien dagen, geen getallen —
            zien dat het doorloopt werkt bij haar beter dan een teller. */}
        <div style={{ display: 'flex', gap: 2 }}>
          {groen.dagen.map(x => (
            <span key={x.datum} title={x.datum}
              style={{ width: 5, height: 14, borderRadius: 2,
                background: x.groen
                  ? (groen.groen ? 'rgba(255,255,255,.85)' : 'var(--sage)')
                  : (groen.groen ? 'rgba(255,255,255,.3)' : 'var(--border)') }} />
          ))}
        </div>
      </div>

      {/* ── Wegen ────────────────────────────────────────────────
          Haar ochtendritueel, en het staat bovenaan omdat ze het zonder
          zien laat hangen. Het getal van vandaag is het ritueel; de
          zevendaagse lijn op Lijn is het oordeel. */}
      {/* ── De ochtendmeting ─────────────────────────────────────
          Gewicht en rusthartslag naast elkaar, in één regel. Dit waren
          twee losse kaarten — twee ochtendmetingen die hetzelfde moment
          vragen, en dat is precies de dubbeling die hier weg moest.
          Allebei tellen ze voor de groene dag; één is genoeg. */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, alignItems: 'center' }}>
        {alGewogen ? (
          <div style={{ fontSize: 12.5, fontWeight: 700 }} data-gewogen={logs[currentDate].weight}>
            ✓ {String(logs[currentDate].weight).replace('.', ',')} kg
          </div>
        ) : (
          <input type="text" inputMode="decimal" data-gewicht
            value={gewicht} onChange={e => setGewicht(e.target.value)}
            onBlur={bewaarGewicht} placeholder="kg"
            style={{ width: 76, padding: '9px 10px', fontSize: 16, fontWeight: 800,
              textAlign: 'center', border: '1px solid var(--border)', borderRadius: 8 }} />
        )}
        <span style={{ color: 'var(--border)' }}>·</span>
        {alHr ? (
          <div style={{ fontSize: 12.5, fontWeight: 700 }} data-hrrust={logs[currentDate].hr_rest}>
            ✓ {logs[currentDate].hr_rest} bpm
          </div>
        ) : (
          <input type="number" inputMode="numeric" data-hrrust
            value={hr} onChange={e => setHr(e.target.value)}
            onBlur={bewaarHr} placeholder="bpm"
            style={{ width: 76, padding: '9px 10px', fontSize: 16, fontWeight: 800,
              textAlign: 'center', border: '1px solid var(--border)', borderRadius: 8 }} />
        )}
        {(!alGewogen || !alHr) && (
          <span style={{ fontSize: 11, color: 'var(--ghost)' }}>ochtendmeting</span>
        )}
      </div>

      {/* ── 1. De bodem ──────────────────────────────────────────
          Wat er vandaag minimaal moet, en dat moet haalbaar zijn op
          haar slechtste dag. Een groene dag die een looptraining vraagt
          breekt ze in week één. */}
      <Regel label="Vandaag ben je" kleur="var(--clay)">
        {vragen.ochtend ? (
          <>
            <Keuze opties={ALLEEN_OPTIES} waarde={dag.alleen}
              onKies={v => zet(VELDEN.ALLEEN, v)} />
            <div style={{ fontSize: 11, color: 'var(--ghost)', marginTop: 4 }}>
              Dit bepaalt wat er hieronder staat — met mensen om je heen staat er niets.
            </div>
          </>
        ) : (
          <div style={{ fontSize: 12.5, fontWeight: 700 }}>
            {ALLEEN_OPTIES.find(o => o.waarde === dag.alleen)?.label}
          </div>
        )}
      </Regel>

      {vragen.ochtend && dag.alleen != null && (
        <Regel label="Afspraken mét mensen">
          <Keuze opties={AFSPRAAK_OPTIES} waarde={dag.afspraken}
            onKies={v => zet(VELDEN.AFSPRAKEN, v)} />
        </Regel>
      )}

      {/* ── 2. Het voorstel ──────────────────────────────────────
          Eén ding, met één keuze uit twee.

          ── Eén bron, niet twee ────────────────────────────────
          Hier stond altijd het voorstel dat dit scherm zelf uitrekent.
          Dat klopte zolang er geen schema was. Sinds Science2Move leidend
          is zijn het er twee, en ze spraken elkaar tegen: op vrijdag
          18 december zei Vandaag "rustig lopen 20 min" terwijl Plan voor
          diezelfde dag "Core & flexibiliteit, kracht" zei. Zij opent de
          app, leest het eerste, en mist haar krachtsessie.
          Dekt het schema deze dag, dan wint het schema. De eigen
          berekening blijft eronder staan als toelichting en komt alleen
          nog als kop terug op dagen die het schema niet dekt. */}
      <Regel label="Vandaag" kleur="var(--sage)">
        <div style={{ fontSize: 17, fontWeight: 800, fontFamily: 'var(--font-serif)' }}
          data-voorstel={stap.heeftPlan ? `s2m-${stap.soort}` : d.voorstel.id}
          data-voorstel-bron={stap.heeftPlan ? 'science2move' : 'app'}>
          {stap.heeftPlan ? stap.actie : (
            <>
              {d.voorstel.wat}
              {d.voorstel.minuten > 0 && (
                <span style={{ fontWeight: 400, fontSize: 14, color: 'var(--sub)' }}>
                  {' '}· {d.voorstel.minuten} min
                </span>
              )}
            </>
          )}
        </div>
        {/* ── De oefeningen staan hier, niet achter een knop ────
            Hier stond "Open je krachtsessie", een knop naar Plan. Zij
            vroeg om de oefeningen van die dag op Vandaag zelf: "ik mis
            bij 'vandaag', bij de training nog de specifieke oefeningen
            die ik die dag moet doen."
            Dat was ook een echte drempel. Wie voor een sessie staat wil
            niet eerst naar een ander tabblad; die wil lezen wat er moet
            gebeuren en afvinken. Op Plan blijft dezelfde sessie staan
            voor wie vooruit of terug kijkt — het is dezelfde component
            op dezelfde gegevens, dus ze kunnen niet uit elkaar lopen. */}
        {stap.heeftPlan && stap.soort === 'Strength' && (
          heeftBib ? (
            <div style={{ marginTop: 8 }} data-vandaag-kracht>
              <KrachtSessie datum={currentDate} titel={stap.actie} />
            </div>
          ) : (
            <button type="button" data-naar-kracht onClick={() => goToTab?.(3)}
              style={{ marginTop: 6, minHeight: 44, width: '100%', borderRadius: 8,
                fontSize: 13, fontWeight: 700, border: 'none',
                background: 'var(--gold)', color: 'var(--ink)' }}>
              Open je krachtsessie
            </button>
          )
        )}
        <div style={{ fontSize: 11.5, lineHeight: 1.5, color: 'var(--sub)',
          marginTop: 4 }}>
          {d.voorstel.reden}
        </div>

        {/* Eén keuze is ook een keuze.
            Hier stond `length === 2`, en dat klopte zolang elk voorstel
            er twee had. Zodra een trendalarm er een afhaalt — geen
            avondtraining deze week — bleef er één over en verdween de
            hele rij. Dan kan zij niet meer vastleggen wat ze koos, en
            lijkt het of het alarm de keuze heeft afgepakt in plaats van
            hem te beperken. */}
        {d.voorstel.keuzes.length >= 1 && (
          <div style={{ marginTop: 8 }} data-voorstel-keuzes={d.voorstel.keuzes.length}>
            <Keuze opties={d.voorstel.keuzes}
              waarde={logs?.[currentDate]?.voorstel_keuze}
              onKies={v => zet('voorstel_keuze', v)} />
          </div>
        )}

        {d.voorstel.minuten > 0 && (
          <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
            <button type="button" data-gedaan
              onClick={() => zet('voorstel_gedaan', true)}
              style={{ flex: 1, background: gedaan === true ? 'var(--sage)' : 'var(--wash)',
                color: gedaan === true ? '#fff' : 'var(--ink)',
                border: '1px solid var(--border)', borderRadius: 7,
                padding: '9px 10px', fontSize: 12.5, fontWeight: 800,
                cursor: 'pointer' }}>
              {gedaan === true ? '✓ gedaan' : 'gedaan'}
            </button>
            <button type="button" data-nietgedaan
              onClick={() => zet('voorstel_gedaan', false)}
              style={{ background: 'none', border: '1px solid var(--border)',
                borderRadius: 7, padding: '9px 14px', fontSize: 12.5,
                color: 'var(--sub)', cursor: 'pointer' }}>
              niet
            </button>
          </div>
        )}

        {/* De waaromvraag. Eén tik, geen uitleg, geen oordeel — dit is
            de brandstof waarmee het voorstel van volgende week beter
            past, en zij koos daar expliciet voor. */}
        {gedaan === false && (
          <div style={{ marginTop: 8 }} data-waarom>
            <div style={{ fontSize: 11, color: 'var(--ghost)', marginBottom: 4 }}>
              Wat zat ertussen? Eén tik, verder niets.
            </div>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              {WAAROM_OPTIES.map(o => (
                <button key={o.id} type="button" data-waarom-optie={o.id}
                  onClick={() => zet('voorstel_waarom', o.id)}
                  style={{ background: logs?.[currentDate]?.voorstel_waarom === o.id
                    ? 'var(--sage)' : 'var(--wash)',
                  color: logs?.[currentDate]?.voorstel_waarom === o.id ? '#fff' : 'var(--ink)',
                  border: '1px solid var(--border)', borderRadius: 99,
                  padding: '5px 11px', fontSize: 11.5, cursor: 'pointer' }}>
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </Regel>

      {/* ── 2b. Hoe gaat het vandaag ─────────────────────────────
          Slaap, energie en klachten stonden op Lijn, onder een
          subtabblad. Zij vroeg twee keer waar zij haar slaap kwijt kon
          en vond het niet. Lijn gaat over de lange lijn; de dag hoort
          hier. Dichtgeklapt is het één regel, zodat een goede dag geen
          vragenlijst wordt. */}
      <Regel label="Je dag" kleur="var(--clay)">
        <DagHerstel log={logs?.[currentDate]} saveField={saveField}
          isFuture={currentDate > todayLocal()} />
      </Regel>

      {/* ── 3. De vooruitblik ────────────────────────────────────
          Zij vroeg: laat me verlangen. Maar alleen wat haar data draagt
          — een coach die drie keer iets belooft dat niet uitkomt, wordt
          niet meer geloofd, en dan werkt het vooruitkijken nergens meer. */}
      {d.vooruitblik.zin && (
        <Regel label="Wat dat oplevert" kleur="var(--gold)">
          <div style={{ fontSize: 12.5, lineHeight: 1.5 }} data-vooruitblik>
            {d.vooruitblik.zin}
          </div>
        </Regel>
      )}

      {/* De rekening, als er een openstaat. Dit is de Rekenmeester: niet
          advies over één doel, maar wat het ene doel het andere kost. */}
      {d.rekenmeester.rekening && (
        <Regel label="Wat dit je kost" kleur="var(--rust)">
          <div style={{ fontSize: 11.5, lineHeight: 1.5 }} data-rekening>
            {d.rekenmeester.rekening}
          </div>
        </Regel>
      )}

      {/* ── De avondtik ──────────────────────────────────────────
          Eén getal, verder niets. Zij staat 's avonds rond de tien van
          de honderd; dan is elke extra handeling er één te veel. */}
      {vragen.avond && (
        <Regel label="Vanavond" kleur="var(--clay)">
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="number" inputMode="numeric" min="0" max="100"
              defaultValue={dag.batterij != null ? String(dag.batterij) : ''}
              onBlur={e => {
                const v = parseInt(e.target.value, 10);
                if (!Number.isNaN(v) && v >= 0 && v <= 100) zet(VELDEN.BATTERIJ, v);
              }}
              data-batterij placeholder="0–100"
              style={{ width: 100, padding: '10px 12px', fontSize: 18,
                fontWeight: 800, textAlign: 'center',
                border: '1px solid var(--border)', borderRadius: 8 }} />
            <span style={{ fontSize: 11, color: 'var(--ghost)' }}>
              {dag.batterij != null ? `✓ ${dag.batterij} bewaard`
                : 'hoeveel batterij had je over'}
              {bezig ? ' · opslaan…' : ''}
            </span>
          </div>
        </Regel>
      )}

      {/* ── Waarom staat dit hier ────────────────────────────────
          Zij vroeg de coach te laten bepalen wat haar het meest helpt.
          Dat mag alleen als de regel zichtbaar is: anders is het een
          zwarte doos, en een zwarte doos geloof je niet twee keer. */}
      <button type="button" onClick={() => setUitleg(v => !v)}
        data-waaromdit={uitleg ? 'open' : 'dicht'}
        style={{ background: 'none', border: 'none', padding: 0,
          color: 'var(--sage)', fontSize: 11, fontWeight: 700,
          cursor: 'pointer' }}>
        {uitleg ? '▾ waarom staat dit hier' : '▸ waarom staat dit hier'}
      </button>
      {uitleg && (
        <div style={{ marginTop: 6, fontSize: 11, lineHeight: 1.6,
          color: 'var(--sub)' }} data-regeluitleg>
          <div style={{ marginBottom: 6 }}>
            De coach loopt elke dag deze vier vragen af en stopt bij de eerste
            die iets oplevert. Vandaag was dat vraag {d.voorstel.regel || '—'}.
          </div>
          <ol style={{ margin: 0, paddingLeft: 16 }}>
            {REGEL.map(r => (
              <li key={r.nr} style={{ marginBottom: 2,
                fontWeight: r.nr === d.voorstel.regel ? 800 : 400,
                color: r.nr === d.voorstel.regel ? 'var(--ink)' : 'var(--sub)' }}>
                {r.vraag} <span style={{ color: 'var(--ghost)' }}>{r.uitleg}</span>
              </li>
            ))}
          </ol>
          {!d.poort.open && (
            <div style={{ marginTop: 6 }}>{d.poort.kop}</div>
          )}
        </div>
      )}

    </div>
  );
}
