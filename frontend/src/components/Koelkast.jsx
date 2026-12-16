// ── De Digitale Koelkast: "Waar ik naartoe wil" ─────────────────
//
// WAT ZIJ LIET ZIEN
//
// Een raster van twee kolommen met grote, vierkante beelden en een kort
// label eronder: "Mijn finish", "Sterker worden", "Vrijheid", "Mijn
// waarom". Daartussen tegels die alleen tekst zijn — grote groene letters
// op een zacht groen vlak.
//
// Mijn eerste versie was een rijtje strookjes van 94 pixels, geordend per
// thema met het thema als kopje erboven. Technisch hetzelfde, maar het
// werkt niet: een koelkast werkt omdat je er vanaf een meter afstand naar
// kijkt en iets voelt. Kleine plaatjes met een categorienaam erboven zijn
// een archief.
//
// Dus: groot, vierkant, twee naast elkaar, label eronder, thema's
// onzichtbaar. Het thema blijft bestaan — het bepaalt welk beeld bij welk
// perspectief op Vandaag verschijnt — maar het hoort niet op het scherm.
//
// WAT NOG STEEDS GELDT
//
// Geen stockfoto's als zij niets heeft toegevoegd. Een lege koelkast
// blijft leeg en legt uit wat hij is.

import React, { useEffect, useMemo, useState } from 'react';
import { loadKoelkast, voegToe, wijzig, verwijder, THEMAS, FOTO_TYPE } from '../koelkast';
import { photoStore, fotoUrl } from '../photoStore';
import { downscaleForStorage } from '../imageDownscale';
import { todayLocal } from '../datetime';

export default function Koelkast({ currentDate, onChanged }) {
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState(false);
  const [thema, setThema] = useState(THEMAS[0]);
  // Welke tegel er bewerkt wordt, en wat er in de velden staat. Zij
  // vroeg of zij later nog een zin bij een beeld kon zetten; het veld
  // bestond al maar er was geen weg naartoe.
  const [bewerkId, setBewerkId] = useState(null);
  const [bewerkLabel, setBewerkLabel] = useState('');
  const [bewerkTekst, setBewerkTekst] = useState('');

  const [label, setLabel] = useState('');
  const [tekst, setTekst] = useState('');
  const [bezig, setBezig] = useState(false);
  const [melding, setMelding] = useState('');
  const [fotos, setFotos] = useState({});

  const items = useMemo(() => loadKoelkast(), [tick]);

  useEffect(() => {
    let levend = true;
    (async () => {
      try {
        const kaart = {};
        for (const f of (await photoStore.getMetPrefix?.(FOTO_TYPE)) || []) {
          kaart[`${f.date}_${f.type}`] = f;
        }
        if (levend) setFotos(kaart);
      } catch { /* geen foto's is geen fout */ }
    })();
    return () => { levend = false; };
  }, [tick]);

  function leegFormulier() {
    setLabel(''); setTekst(''); setOpen(false); setTick(t => t + 1);
  }

  async function kiesFoto(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBezig(true); setMelding('');
    try {
      const klein = await downscaleForStorage(file);
      // Eigen soort per beeld: er kunnen er meerdere op één dag bij komen
      // en de sleutel in de opslag is datum + soort.
      const datum = todayLocal();
      const type = `${FOTO_TYPE}_${Date.now().toString(36)}`;
      const uit = await photoStore.save(datum, type, klein.base64,
        klein.mimeType, { source: 'koelkast' });
      voegToe({ thema, label: label.trim() || null, tekst: tekst.trim() || null,
        fotoDatum: datum, fotoType: type });
      leegFormulier(); onChanged?.();
      setMelding(uit?.ok === false
        ? 'Staat op dit toestel; gaat mee zodra er verbinding is.'
        : 'Op de koelkast gezet.');
    } catch {
      setMelding('Die foto kon niet worden gelezen. Probeer een andere.');
    } finally { setBezig(false); }
  }

  return (
    <div data-koelkast={items.length}>
      {items.length === 0 && (
        <div style={{ fontSize: 11.5, color: 'var(--sub)', lineHeight: 1.55 }}>
          Je koelkast is nog leeg. Zet er beelden en zinnen op die je laten
          verlangen naar waar je heen gaat — je finish, sterker worden,
          vrijheid, je waarom. Eén ervan verschijnt dan elke dag op Vandaag.
        </div>
      )}

      {/* Twee kolommen, vierkante tegels, label eronder. */}
      {items.length > 0 && (
        <div data-koelkast-raster
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr',
            gap: 12, alignItems: 'start' }}>
          {items.map(x => {
            const foto = x.fotoDatum ? fotos[`${x.fotoDatum}_${x.fotoType}`] : null;
            return (
              <div key={x.id} data-koelkast-item={x.id}
                data-koelkast-thema={x.thema}
                style={{ position: 'relative' }}>
                {foto ? (
                  <img src={fotoUrl(foto)} alt={x.label || ''} data-koelkast-foto
                    style={{ width: '100%', aspectRatio: '1 / 1',
                      objectFit: 'cover', borderRadius: 12, display: 'block',
                      border: '1px solid var(--border)' }} />
                ) : x.fotoDatum ? (
                  // ── Er hoort hier een foto, maar hij is er niet ──
                  //
                  // Precies dit ging mis: drie tegels met een foto die
                  // nergens werd opgezocht, en dus drie lege vakjes. Voor
                  // haar zag dat eruit alsof er niets bewaard was, terwijl
                  // alles er gewoon stond.
                  //
                  // Een tegel die naar een beeld verwijst dat (nog) niet
                  // op dit toestel staat, hoort dat te zeggen.
                  <div data-koelkast-wacht
                    style={{ width: '100%', aspectRatio: '1 / 1',
                      borderRadius: 12, background: 'var(--bg)',
                      border: '1px dashed var(--border)', display: 'flex',
                      alignItems: 'center', justifyContent: 'center',
                      padding: 12, textAlign: 'center' }}>
                    <div style={{ fontSize: 11, color: 'var(--sub)',
                      lineHeight: 1.45 }}>
                      Beeld staat in de cloud en wordt opgehaald
                    </div>
                  </div>
                ) : (
                  // Een tegel zonder beeld is geen leeg vak maar een
                  // koelkastbriefje: grote letters op een zacht vlak.
                  <div data-koelkast-tekstvlak
                    style={{ width: '100%', aspectRatio: '1 / 1',
                      borderRadius: 12, background: 'var(--sage-l)',
                      display: 'flex', alignItems: 'center', padding: 14 }}>
                    <div style={{ fontSize: 18, fontWeight: 800,
                      lineHeight: 1.22, color: 'var(--sage)',
                      fontFamily: 'var(--font-serif)', textWrap: 'balance' }}>
                      {x.tekst || x.label}
                    </div>
                  </div>
                )}
                {bewerkId === x.id ? (
                  // ── De tegel bijschrijven ────────────────────
                  // Thema en foto staan hier niet: een tegel die stil van
                  // thema wisselt verschijnt bij een ander perspectief op
                  // Vandaag, en dat ziet zij niet gebeuren.
                  <div data-koelkast-bewerk={x.id} style={{ marginTop: 5,
                    display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <input type="text" value={bewerkLabel}
                      data-koelkast-bewerk-label placeholder="label"
                      onChange={e => setBewerkLabel(e.target.value)}
                      style={{ fontSize: 12, padding: '5px 7px', borderRadius: 7,
                        border: '1px solid var(--border)', background: 'var(--card)' }} />
                    <input type="text" value={bewerkTekst}
                      data-koelkast-bewerk-tekst placeholder="een zin of je doel"
                      onChange={e => setBewerkTekst(e.target.value)}
                      style={{ fontSize: 12, padding: '5px 7px', borderRadius: 7,
                        border: '1px solid var(--border)', background: 'var(--card)' }} />
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" data-koelkast-bewerk-bewaar
                        onClick={() => {
                          wijzig(x.id, { label: bewerkLabel, tekst: bewerkTekst });
                          setBewerkId(null); setTick(k => k + 1);
                        }}
                        style={{ fontSize: 11, fontWeight: 700, padding: '5px 10px',
                          borderRadius: 7, border: 'none', background: 'var(--sage)',
                          color: '#F6F1E7', cursor: 'pointer' }}>bewaren</button>
                      <button type="button" onClick={() => setBewerkId(null)}
                        style={{ fontSize: 11, padding: '5px 9px', borderRadius: 7,
                          border: '1px solid var(--border)', background: 'transparent',
                          color: 'var(--sub)', cursor: 'pointer' }}>annuleren</button>
                    </div>
                  </div>
                ) : (
                  <>
                    {(x.label || x.tekst) && (
                      <div data-koelkast-label style={{ fontSize: 12,
                        fontWeight: 700, marginTop: 5, lineHeight: 1.3 }}>
                        {x.label || x.tekst}
                      </div>
                    )}
                    {/* De zin die zij er later bij schreef. Stond hij
                        al in het label, dan niet nog een keer. */}
                    {x.tekst && x.label && (
                      <div data-koelkast-zin style={{ fontSize: 11,
                        color: 'var(--sub)', marginTop: 2, lineHeight: 1.4 }}>
                        {x.tekst}
                      </div>
                    )}
                    <button type="button" data-koelkast-bewerk-knop={x.id}
                      onClick={() => {
                        setBewerkId(x.id);
                        setBewerkLabel(x.label || '');
                        setBewerkTekst(x.tekst || '');
                      }}
                      style={{ marginTop: 3, fontSize: 10.5, fontWeight: 700,
                        color: 'var(--sage)', background: 'none', border: 'none',
                        padding: 0, cursor: 'pointer', minHeight: 0 }}>
                      {x.tekst ? 'bijschrijven' : '+ een zin erbij'}
                    </button>
                  </>
                )}
                <button type="button" data-koelkast-weg
                  onClick={() => { verwijder(x.id); setTick(k => k + 1); }}
                  aria-label="verwijderen"
                  style={{ position: 'absolute', top: 6, right: 6,
                    width: 22, height: 22, borderRadius: 11, border: 'none',
                    background: 'rgba(28,26,23,0.5)', color: '#F6F1E7',
                    fontSize: 13, lineHeight: '22px', cursor: 'pointer',
                    padding: 0 }}>×</button>
              </div>
            );
          })}
        </div>
      )}

      {melding && (
        <div style={{ fontSize: 11, color: 'var(--sage)', marginTop: 8 }}
          data-koelkast-melding>{melding}</div>
      )}

      {!open ? (
        <button type="button" data-koelkast-toevoegen onClick={() => setOpen(true)}
          style={{ marginTop: 12, fontSize: 11.5, fontWeight: 700,
            color: 'var(--sage)', background: 'none', border: 'none',
            padding: 0, cursor: 'pointer' }}>
          + iets op de koelkast zetten
        </button>
      ) : (
        <div data-koelkast-formulier style={{ marginTop: 12, display: 'flex',
          flexDirection: 'column', gap: 6 }}>
          <input type="text" value={label} data-koelkast-label-invoer
            placeholder="Label onder de tegel, bijv. Mijn finish"
            onChange={e => setLabel(e.target.value)}
            style={{ fontSize: 12, padding: '7px 9px', borderRadius: 8,
              border: '1px solid var(--border)', background: 'var(--card)' }} />
          <input type="text" value={tekst}
            placeholder="Of een zin, als tegel zonder beeld"
            onChange={e => setTekst(e.target.value)}
            style={{ fontSize: 12, padding: '7px 9px', borderRadius: 8,
              border: '1px solid var(--border)', background: 'var(--card)' }} />
          <select value={thema} onChange={e => setThema(e.target.value)}
            data-koelkast-thema-keuze
            style={{ fontSize: 12, padding: '7px 9px', borderRadius: 8,
              border: '1px solid var(--border)', background: 'var(--card)' }}>
            {THEMAS.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <div style={{ fontSize: 10, color: 'var(--ghost)', lineHeight: 1.45 }}>
            Het thema zie je niet terug op de koelkast. Het bepaalt alleen
            welk beeld bij welk onderwerp op Vandaag verschijnt.
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <label data-koelkast-foto-kies
              style={{ fontSize: 11, fontWeight: 700, padding: '7px 13px',
                borderRadius: 8, border: 'none', background: 'var(--sage)',
                color: '#F6F1E7', cursor: bezig ? 'default' : 'pointer' }}>
              {bezig ? 'bezig…' : '📷 beeld kiezen'}
              <input type="file" accept="image/*" disabled={bezig}
                onChange={kiesFoto} style={{ display: 'none' }} />
            </label>
            <button type="button" data-koelkast-alleen-tekst
              disabled={(!tekst.trim() && !label.trim()) || bezig}
              onClick={() => { voegToe({ thema, label: label.trim() || null,
                tekst: tekst.trim() || null }); leegFormulier(); }}
              style={{ fontSize: 11, fontWeight: 700, padding: '7px 13px',
                borderRadius: 8, border: '1px solid var(--border)',
                background: 'transparent', color: 'var(--ink)',
                cursor: (tekst.trim() || label.trim()) ? 'pointer' : 'default',
                opacity: (tekst.trim() || label.trim()) ? 1 : 0.5 }}>
              zonder beeld
            </button>
            <button type="button" onClick={leegFormulier}
              style={{ fontSize: 11, padding: '7px 11px', borderRadius: 8,
                border: '1px solid var(--border)', background: 'transparent',
                color: 'var(--sub)', cursor: 'pointer' }}>annuleren</button>
          </div>
        </div>
      )}
    </div>
  );
}
