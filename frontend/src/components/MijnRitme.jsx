// ── Mijn Ritme: de week, en wat er bij elkaar staat ─────────────
//
// WAT ZIJ VROEG (addendum V4, VERLANGEN)
//
// "Een visueel weekoverzicht met uitgevoerde activiteiten, krachttraining,
// bewust herstel en rustdagen. Geen gebroken streaks, achterstanden of
// inhaalverplichtingen. Toon cumulatieve aantallen en actieve weken die
// nooit worden teruggezet naar nul."
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DIT ER ZO UITZIET
//
// Zeven staafjes, elk met de kleur van wat die dag was. Geen vinkjes en
// geen kruisjes: een kruisje is een oordeel over een dag die misschien
// precies goed was — een geplande rustdag bijvoorbeeld, waarvan er in haar
// schema 32 van de 111 staan.
//
// Dagen die nog moeten komen zijn lichtgrijs omlijnd en niet gevuld. Zonder
// dat verschil ziet haar week er op maandagochtend uit als zes
// mislukkingen, en dat is precies het mechanisme dat zij eruit wilde.
//
// Onder de week staan drie getallen die alleen kunnen stijgen. Geen doel
// ernaast, geen percentage, geen "deze week nog twee". Dat laatste is
// bewust weggelaten: elke zin die vertelt hoeveel er nog moet, is een
// uitnodiging om op een slechte dag tóch te gaan.
// ─────────────────────────────────────────────────────────────────

import React, { useMemo } from 'react';
import { ritme, week, DAGSOORT, DAGLABEL } from '../ritme';
import { planOp } from '../science2move';

const KLEUR = {
  [DAGSOORT.LOOP]: 'var(--sage)',
  [DAGSOORT.KRACHT]: 'var(--clay)',
  [DAGSOORT.HERSTEL]: 'var(--gold)',
  [DAGSOORT.RUST]: 'var(--border)',
  [DAGSOORT.LEEG]: 'transparent',
};

const DAGLETTER = ['M', 'D', 'W', 'D', 'V', 'Z', 'Z'];

// Wat er in de cirkel staat. Nooit een kruis: een dag waarop niets
// gebeurde is geen fout, en een dag die nog moet komen al helemaal niet.
function TEKEN(d, gedaan) {
  if (d.toekomst) return '·';
  if (gedaan) {
    if (d.soort === DAGSOORT.LOOP) return '✓';
    if (d.soort === DAGSOORT.KRACHT) return '✓';
    return '✓';
  }
  if (d.soort === DAGSOORT.RUST) return '☾';
  return '–';
}

export default function MijnRitme({ currentDate, logs }) {
  const planSoort = useMemo(() => (d) => {
    try { return planOp(d)?.soort || null; } catch { return null; }
  }, []);

  const w = useMemo(() => {
    try { return week({ currentDate, logs, planSoort }); }
    catch { return null; }
  }, [currentDate, logs, planSoort]);

  const totaal = useMemo(() => {
    try { return ritme({ currentDate, logs, planSoort }); }
    catch { return null; }
  }, [currentDate, logs, planSoort]);

  if (!w) return null;

  const soortenInWeek = [...new Set(w.dagen
    .filter(d => !d.toekomst && d.soort !== DAGSOORT.LEEG)
    .map(d => d.soort))];

  return (
    <div className="os-card" data-mijnritme style={{ marginBottom: 10 }}>
      <div style={{ fontSize: 12.5, fontWeight: 800, marginBottom: 6 }}>
        Mijn ritme
      </div>

      {/* ── Zeven cirkels, zoals zij het liet zien ─────────────
          Mijn eerste versie waren staafjes. Zij tekende cirkels met een
          teken erin: een vinkje voor gedaan, een maan voor een rustdag,
          een streepje voor wat nog komt. Dat leest in één oogopslag en
          het belangrijkste: een streepje is geen kruis. Een dag die nog
          moet komen en een dag waarop niets gebeurde zien er allebei
          rustig uit, want geen van beide is een fout. */}
      <div style={{ display: 'flex', gap: 4, alignItems: 'flex-start' }}
        data-ritme-week={w.start}>
        {w.dagen.map((d, i) => {
          const gedaan = [DAGSOORT.LOOP, DAGSOORT.KRACHT, DAGSOORT.HERSTEL]
            .includes(d.soort) && !d.toekomst;
          return (
            <div key={d.datum} style={{ flex: 1, textAlign: 'center' }}
              data-ritme-dag={d.datum} data-ritme-soort={d.soort}
              data-ritme-toekomst={d.toekomst ? 'ja' : 'nee'}
              title={`${d.datum} — ${d.toekomst ? 'komt nog' : DAGLABEL[d.soort]}`}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--sub)',
                marginBottom: 4 }}>
                {DAGLETTER[i]}
              </div>
              <div style={{
                width: 30, height: 30, borderRadius: 15, margin: '0 auto',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 13, lineHeight: 1,
                background: gedaan ? KLEUR[d.soort]
                  : (d.soort === DAGSOORT.RUST && !d.toekomst
                    ? 'var(--border)' : 'transparent'),
                border: gedaan || (d.soort === DAGSOORT.RUST && !d.toekomst)
                  ? 'none' : '1px solid var(--border)',
                color: gedaan ? '#F6F1E7' : 'var(--ghost)',
                outline: d.isVandaag ? '2px solid var(--ink)' : 'none',
                outlineOffset: 2,
              }}>
                {TEKEN(d, gedaan)}
              </div>
            </div>
          );
        })}
      </div>

      {/* Een legenda van alleen wat er deze week in staat. Een legenda met
          vier soorten waarvan er één voorkomt, leest als een lijst van
          wat je niet deed. */}
      {soortenInWeek.length > 0 && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 6 }}
          data-ritme-legenda>
          {soortenInWeek.map(s => (
            <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 4,
              fontSize: 9.5, color: 'var(--sub)' }}>
              <span style={{ width: 8, height: 8, borderRadius: 2,
                background: KLEUR[s], display: 'inline-block' }} />
              {DAGLABEL[s]}
            </div>
          ))}
        </div>
      )}

      {totaal && totaal.groeneDagen > 0 && (
        <div style={{ display: 'flex', gap: 14, marginTop: 8, paddingTop: 7,
          borderTop: '1px solid var(--border)' }} data-ritme-totalen>
          {/* ── Zeggen wat er geteld is ──────────────────────
              Hier stond "1163 dagen" onder het kopje van een reeks. Dat
              getal klopt — het is elke dag waarop iets is vastgelegd —
              maar het grootste deel komt uit haar geïmporteerde
              Garmin-geschiedenis en niet uit iets wat zij die dag deed.
              Een getal dat klopt en toch iets anders suggereert, is
              hetzelfde probleem als een getal dat niet klopt. */}
          <Getal n={totaal.groeneDagen} woord="dagen bijgehouden"
            test="data-ritme-dagen" />
          <Getal n={totaal.actieveWeken} woord={
            totaal.actieveWeken === 1 ? 'week' : 'weken'}
            test="data-ritme-weken" />
          {totaal.loopdagen > 0 && (
            <Getal n={totaal.loopdagen} woord="keer gelopen"
              test="data-ritme-loop" />
          )}
        </div>
      )}
      {totaal && totaal.groeneDagen > 0 && (
        <div style={{ fontSize: 9, color: 'var(--ghost)', marginTop: 4,
          lineHeight: 1.4 }}>
          Nooit terug naar nul — inclusief je ingelezen geschiedenis.
        </div>
      )}
    </div>
  );
}

function Getal({ n, woord, test }) {
  return (
    <div {...{ [test]: n }}>
      <div style={{ fontSize: 19, fontWeight: 800, lineHeight: 1,
        fontVariantNumeric: 'tabular-nums' }}>{n}</div>
      <div style={{ fontSize: 9.5, color: 'var(--sub)', marginTop: 2 }}>{woord}</div>
    </div>
  );
}
