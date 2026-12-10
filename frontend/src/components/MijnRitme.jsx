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
      <div style={{ fontSize: 12.5, fontWeight: 800, marginBottom: 8 }}>
        Mijn ritme
      </div>

      <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end' }}
        data-ritme-week={w.start}>
        {w.dagen.map((d, i) => (
          <div key={d.datum} style={{ flex: 1, textAlign: 'center' }}
            data-ritme-dag={d.datum} data-ritme-soort={d.soort}
            data-ritme-toekomst={d.toekomst ? 'ja' : 'nee'}
            title={`${d.datum} — ${d.toekomst ? 'komt nog' : DAGLABEL[d.soort]}`}>
            <div style={{
              height: 34, borderRadius: 6,
              background: d.toekomst ? 'transparent' : KLEUR[d.soort],
              border: d.toekomst
                ? '1px dashed var(--border)'
                : (d.soort === DAGSOORT.LEEG ? '1px solid var(--border)' : 'none'),
              // De dag van vandaag krijgt een rand, niet een kleur: zijn
              // inhoud hoort nog te kunnen veranderen.
              outline: d.isVandaag ? '2px solid var(--ink)' : 'none',
              outlineOffset: 1,
            }} />
            <div style={{ fontSize: 9, color: 'var(--ghost)', marginTop: 3,
              fontWeight: d.isVandaag ? 800 : 500 }}>
              {DAGLETTER[i]}
            </div>
          </div>
        ))}
      </div>

      {/* Een legenda van alleen wat er deze week in staat. Een legenda met
          vier soorten waarvan er één voorkomt, leest als een lijst van
          wat je niet deed. */}
      {soortenInWeek.length > 0 && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 8 }}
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
        <div style={{ display: 'flex', gap: 14, marginTop: 10, paddingTop: 9,
          borderTop: '1px solid var(--border)' }} data-ritme-totalen>
          <Getal n={totaal.groeneDagen} woord="dagen"
            test="data-ritme-dagen" />
          <Getal n={totaal.actieveWeken} woord={
            totaal.actieveWeken === 1 ? 'actieve week' : 'actieve weken'}
            test="data-ritme-weken" />
          {totaal.loopdagen > 0 && (
            <Getal n={totaal.loopdagen} woord="keer gelopen"
              test="data-ritme-loop" />
          )}
        </div>
      )}
      {totaal && totaal.groeneDagen > 0 && (
        <div style={{ fontSize: 9.5, color: 'var(--ghost)', marginTop: 6,
          lineHeight: 1.45 }}>
          Deze getallen gaan nooit terug naar nul.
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
