// ── De Digitale Koelkast op het scherm ──────────────────────────
//
// Acht thema's, en per thema wat zij er zelf in heeft gezet: foto's,
// zinnen, of allebei. Bewerkbaar, want dat was de vraag — "laat mij eigen
// foto's, teksten en doelbeelden toevoegen".
//
// Alleen thema's die iets bevatten worden getoond, plus een knop om een
// nieuw item te maken. Acht lege vakjes zijn acht dingen die je nog niet
// gedaan hebt, en dat is precies de vorm die zij eruit wilde hebben.

import React, { useEffect, useMemo, useState } from 'react';
import { loadKoelkast, voegToe, verwijder, perThema, THEMAS, FOTO_TYPE }
  from '../koelkast';
import { photoStore, fotoUrl } from '../photoStore';
import { downscaleForStorage } from '../imageDownscale';
import { todayLocal } from '../datetime';

export default function Koelkast({ currentDate, onChanged }) {
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState(false);
  const [thema, setThema] = useState(THEMAS[0]);
  const [tekst, setTekst] = useState('');
  const [bezig, setBezig] = useState(false);
  const [melding, setMelding] = useState('');
  const [fotos, setFotos] = useState({});

  const items = useMemo(() => loadKoelkast(), [tick]);
  const gevuld = useMemo(() => {
    const p = perThema(items);
    return THEMAS.filter(t => p[t].length).map(t => [t, p[t]]);
  }, [items]);

  // De beelden zelf staan in photoStore; hier worden ze erbij gezocht.
  useEffect(() => {
    let levend = true;
    (async () => {
      try {
        const alle = (await photoStore.getAll?.()) || [];
        const daily = (await photoStore.getDaily?.()) || [];
        const kaart = {};
        for (const s of alle) {
          for (const [type, foto] of Object.entries(s.views || {})) {
            kaart[`${s.date}_${type}`] = foto;
          }
        }
        for (const f of daily) kaart[`${f.date}_${f.type}`] = f;
        if (levend) setFotos(kaart);
      } catch { /* geen foto's is geen fout */ }
    })();
    return () => { levend = false; };
  }, [tick]);

  async function kiesFoto(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBezig(true); setMelding('');
    try {
      const klein = await downscaleForStorage(file);
      // Elke koelkastfoto krijgt zijn eigen datumsleutel, want er kunnen
      // er meerdere op één dag bij komen en de opslag is per datum+type.
      const sleutel = `${todayLocal()}`;
      const type = `${FOTO_TYPE}_${Date.now().toString(36)}`;
      const uit = await photoStore.save(sleutel, type, klein.base64,
        klein.mimeType, { source: 'koelkast' });
      voegToe({ thema, tekst: tekst.trim() || null,
        fotoDatum: sleutel, fotoType: type });
      setTekst(''); setOpen(false); setTick(t => t + 1); onChanged?.();
      setMelding(uit?.ok === false
        ? 'Staat op dit toestel; gaat mee zodra er verbinding is.'
        : 'Op de koelkast gezet.');
    } catch {
      setMelding('Die foto kon niet worden gelezen. Probeer een andere.');
    } finally { setBezig(false); }
  }

  return (
    <div data-koelkast={items.length}>
      {gevuld.length === 0 && (
        <div style={{ fontSize: 11.5, color: 'var(--sub)', lineHeight: 1.5 }}>
          Je koelkast is nog leeg. Zet er beelden en zinnen op die je laten
          verlangen naar waar je heen gaat — hardlopen, kracht, energie,
          vrijheid, plezier. Eén ervan verschijnt dan elke dag op Vandaag.
        </div>
      )}

      {gevuld.map(([t, lijst]) => (
        <div key={t} data-koelkast-thema={t} style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 9, fontWeight: 800, letterSpacing: '0.4px',
            textTransform: 'uppercase', color: 'var(--ghost)', marginBottom: 4 }}>
            {t}
          </div>
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            {lijst.map(x => {
              const foto = x.fotoDatum
                ? fotos[`${x.fotoDatum}_${x.fotoType}`] : null;
              return (
                <div key={x.id} data-koelkast-item={x.id}
                  style={{ position: 'relative', width: foto ? 94 : 'auto',
                    maxWidth: '100%', borderRadius: 9, overflow: 'hidden',
                    border: '1px solid var(--border)',
                    background: foto ? 'transparent' : 'var(--bg)' }}>
                  {foto && (
                    <img src={fotoUrl(foto)} alt="" data-koelkast-foto
                      style={{ width: 94, height: 118, objectFit: 'cover',
                        display: 'block' }} />
                  )}
                  {x.tekst && (
                    <div style={{ fontSize: 10.5, lineHeight: 1.4,
                      padding: '6px 8px', color: 'var(--ink)',
                      maxWidth: foto ? 94 : 230 }}>
                      {x.tekst}
                    </div>
                  )}
                  <button type="button" data-koelkast-weg
                    onClick={() => { verwijder(x.id); setTick(k => k + 1); }}
                    aria-label="verwijderen"
                    style={{ position: 'absolute', top: 2, right: 2,
                      width: 18, height: 18, borderRadius: 9, border: 'none',
                      background: 'rgba(28,26,23,0.55)', color: '#F6F1E7',
                      fontSize: 11, lineHeight: '18px', cursor: 'pointer',
                      padding: 0 }}>×</button>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {melding && (
        <div style={{ fontSize: 10.5, color: 'var(--sage)', marginBottom: 6 }}
          data-koelkast-melding>{melding}</div>
      )}

      {!open ? (
        <button type="button" data-koelkast-toevoegen onClick={() => setOpen(true)}
          style={{ fontSize: 11, fontWeight: 700, color: 'var(--sage)',
            background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
          + iets op de koelkast zetten
        </button>
      ) : (
        <div data-koelkast-formulier style={{ display: 'flex',
          flexDirection: 'column', gap: 6 }}>
          <select value={thema} onChange={e => setThema(e.target.value)}
            data-koelkast-thema-keuze
            style={{ fontSize: 12, padding: '6px 8px', borderRadius: 7,
              border: '1px solid var(--border)', background: 'var(--card)' }}>
            {THEMAS.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <input type="text" value={tekst} placeholder="Een zin erbij (mag leeg)"
            onChange={e => setTekst(e.target.value)}
            style={{ fontSize: 12, padding: '6px 8px', borderRadius: 7,
              border: '1px solid var(--border)', background: 'var(--card)' }} />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <label data-koelkast-foto-kies
              style={{ fontSize: 11, fontWeight: 700, padding: '6px 12px',
                borderRadius: 7, border: '1px solid var(--border)',
                background: 'transparent', color: 'var(--ink)',
                cursor: bezig ? 'default' : 'pointer' }}>
              {bezig ? 'bezig…' : '📷 foto erbij'}
              <input type="file" accept="image/*" disabled={bezig}
                onChange={kiesFoto} style={{ display: 'none' }} />
            </label>
            <button type="button" data-koelkast-alleen-tekst
              disabled={!tekst.trim() || bezig}
              onClick={() => {
                voegToe({ thema, tekst: tekst.trim() });
                setTekst(''); setOpen(false); setTick(t => t + 1);
              }}
              style={{ fontSize: 11, fontWeight: 700, padding: '6px 12px',
                borderRadius: 7, border: 'none', background: 'var(--sage)',
                color: '#F6F1E7', cursor: tekst.trim() ? 'pointer' : 'default',
                opacity: tekst.trim() ? 1 : 0.5 }}>
              alleen de zin
            </button>
            <button type="button" onClick={() => { setOpen(false); setTekst(''); }}
              style={{ fontSize: 11, padding: '6px 10px', borderRadius: 7,
                border: '1px solid var(--border)', background: 'transparent',
                color: 'var(--sub)', cursor: 'pointer' }}>annuleren</button>
          </div>
        </div>
      )}
    </div>
  );
}
