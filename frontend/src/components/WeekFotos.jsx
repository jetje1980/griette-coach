// ── De wekelijkse progressiefoto's: eindelijk een invoerplek ────
//
// WAT ZIJ VROEG
//
// "En de wekelijkse meet- en progressiefoto's? Waar voer ik die in?"
//
// Het antwoord was: nergens. Ik heb de hele app nagelopen en er was
// precies één component die een foto kon opslaan (DagFotos), en dat zijn
// de twee dagelijkse plekken van de 75-dagenreeks. De vier aanzichten —
// voor, zij, achter, gezicht — konden wél worden getoond, vergeleken en
// uit de cloud teruggehaald, maar niet worden toegevoegd.
//
// Haar 52 bestaande progressiefoto's komen dus uit een eerdere versie van
// de app. Sinds de herinrichting kon zij er geen enkele bij doen. Dat is
// geen instelling en geen vergissing van haar kant; dat is een gat dat ik
// heb laten vallen.
//
// WAAROM DIT GEEN KOPIE VAN DagFotos IS
//
// DagFotos hoort bij de 75-dagenreeks en boekt elke foto daar ook in
// (markPhoto). Deze reeks staat daar los van: een ander ritme (wekelijks),
// vaste aanzichten, en een ander doel — de vergelijking over maanden.
// Twee reeksen door elkaar halen is precies hoe haar foto van dag 1 eerder
// in de verkeerde verzameling belandde.
//
// WAT HIER NIET STAAT
//
// Geen "je bent deze week nog niet geweest", geen weekteller, geen
// achterstand. Vier plekken, en wat er staat.

import React, { useCallback, useEffect, useState } from 'react';
import { photoStore, PHOTO_TYPES, PHOTO_LABELS } from '../photoStore';
import { downscaleForStorage } from '../imageDownscale';

export default function WeekFotos({ date, onChanged }) {
  const [aanwezig, setAanwezig] = useState(null);
  const [bezig, setBezig] = useState(null);
  const [melding, setMelding] = useState('');

  const laden = useCallback(() => {
    photoStore.getAll?.()
      .then(sessies => {
        const dag = (sessies || []).find(s => s.date === date);
        setAanwezig(new Set(Object.keys(dag?.views || {})));
      })
      .catch(() => setAanwezig(new Set()));
  }, [date]);
  useEffect(() => { laden(); setMelding(''); }, [laden]);

  async function kies(type, e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBezig(type); setMelding('');
    try {
      const klein = await downscaleForStorage(file);
      const uit = await photoStore.save(date, type, klein.base64, klein.mimeType,
        { source: 'week', resized: klein.resized,
          originalBytes: klein.originalBytes });
      laden();
      onChanged?.();
      // Eerlijk over waar de foto staat. Een foto die alleen op dit
      // toestel staat is één wipe van verdwenen, en dat hoort zij te
      // weten op het moment zelf.
      setMelding(uit?.ok === false
        ? `${PHOTO_LABELS[type]} staat op dit toestel; hij gaat mee zodra er verbinding is.`
        : `${PHOTO_LABELS[type]} bewaard.`);
    } catch {
      setMelding('Die foto kon niet worden gelezen. Probeer een andere.');
    } finally { setBezig(null); }
  }

  const klaar = aanwezig != null;

  return (
    <div data-weekfotos={klaar ? aanwezig.size : 'laden'}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {PHOTO_TYPES.map(type => {
          const staat = klaar && aanwezig.has(type);
          return (
            <label key={type} data-weekfoto={type}
              data-weekfoto-staat={staat ? 'ja' : 'nee'}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4,
                fontSize: 11.5, cursor: 'pointer', fontWeight: 600,
                color: staat ? 'var(--sage)' : 'var(--gold)' }}>
              {staat ? '✓' : '📷'} {PHOTO_LABELS[type]}
              <input type="file" accept="image/*" disabled={!!bezig}
                onChange={e => kies(type, e)} style={{ display: 'none' }} />
            </label>
          );
        })}
      </div>
      {melding && (
        <div style={{ fontSize: 10.5, color: 'var(--sage)', marginTop: 4 }}
          data-weekfoto-melding>{melding}</div>
      )}
      <div style={{ fontSize: 10, color: 'var(--ghost)', lineHeight: 1.45,
        marginTop: 4 }}>
        Zelfde plek, zelfde licht, zelfde moment. Vier aanzichten hoeft niet —
        met één aanzicht dat je volhoudt zie je meer dan met vier die je
        twee keer doet.
      </div>
    </div>
  );
}
