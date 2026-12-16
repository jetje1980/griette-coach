// ── Behaald ─────────────────────────────────────────────────────
//
// De pagina waar gevierd wordt. Zij vroeg erom in deze woorden: "een
// soort strava / spotify wrap achtig gebeuren waar echt gevierd wordt.
// Dat mag met confettie, foto's, tijdlijn. Het doel is dat het een fijne
// pagina is voor mij om naar toe te gaan en mij herinnert dat ik zeker
// resultaten, doelen en mijlpalen kan behalen."
//
// EEN OMSLAG DIE EXPLICIET IS
//
// In MijnBewijs stond: "Geen confetti, geen badges, geen niveaus. Zij
// heeft daar expliciet om gevraagd." Dat klopte toen. Op 16 december
// vroeg zij er juist wél om, voor déze pagina. Dat is geen vergissing en
// hoort niet teruggedraaid te worden.
//
// Het verschil zit in waar het staat. Op Vandaag zou een feestje een
// beloning worden voor gedrag, en dat is het mechanisme dat zij
// verboden heeft. Hier gaat het af bij iets wat al gebeurd is, één keer
// per nieuw ding, en daarna nooit meer voor datzelfde ding. Een feestje
// dat elke keer opnieuw afgaat betekent na drie keer niets.
//
// Deze pagina verving Mijn Bewijs en staat er niet naast: twee lijsten
// met dezelfde mijlpalen is precies de dubbeling waar zij over viel.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { tijdlijn, perJaar, races, nieuweItems, markeerGezien,
  datumLang, SOORT } from '../hero';
import { voegEigenToe, verwijderEigen } from '../bewijs';
import { photoStore, fotoUrl, PHOTO_LABELS } from '../photoStore';
import { todayLocal } from '../datetime';

// Hoeveel fotodagen er in de tijdlijn komen. Zij heeft er honderden; die
// allemaal tegelijk uit IndexedDB halen en als data-URL in de pagina
// zetten maakt het scherm traag en het geheugen vol.
const MAX_FOTODAGEN = 20;

// ── Confetti ────────────────────────────────────────────────────
//
// Klein en zonder bibliotheek. Hij ruimt zichzelf op en respecteert de
// systeeminstelling voor minder beweging: wie daarvoor kiest heeft daar
// een reden voor en krijgt hier geen uitzondering.
function Confetti({ aan }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!aan || !ref.current) return undefined;
    const minder = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (minder) return undefined;

    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const b = canvas.offsetWidth, h = canvas.offsetHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = b * dpr; canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    const kleuren = ['#8A9A7B', '#C9A227', '#C4704F', '#6E7F63', '#E0C9A6'];
    const stukjes = Array.from({ length: 70 }, () => ({
      x: Math.random() * b,
      y: -20 - Math.random() * h,
      r: 3 + Math.random() * 4,
      val: 1.2 + Math.random() * 1.8,
      zij: (Math.random() - 0.5) * 1.2,
      draai: Math.random() * Math.PI,
      draaisnelheid: (Math.random() - 0.5) * 0.15,
      kleur: kleuren[Math.floor(Math.random() * kleuren.length)],
    }));

    let frame = 0, id = null;
    const teken = () => {
      frame++;
      ctx.clearRect(0, 0, b, h);
      for (const s of stukjes) {
        s.y += s.val; s.x += s.zij; s.draai += s.draaisnelheid;
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.draai);
        ctx.fillStyle = s.kleur;
        ctx.globalAlpha = Math.max(0, 1 - frame / 260);
        ctx.fillRect(-s.r / 2, -s.r / 2, s.r, s.r * 1.6);
        ctx.restore();
      }
      if (frame < 260) id = requestAnimationFrame(teken);
      else ctx.clearRect(0, 0, b, h);
    };
    id = requestAnimationFrame(teken);
    return () => { if (id) cancelAnimationFrame(id); };
  }, [aan]);

  if (!aan) return null;
  return (
    <canvas ref={ref} data-hero-confetti aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%',
        pointerEvents: 'none', zIndex: 2 }} />
  );
}

// ── Eén racekaart ───────────────────────────────────────────────
function Racekaart({ race }) {
  const [open, setOpen] = useState(false);
  return (
    <div data-hero-race={race.datum} style={{ background: 'var(--card)',
      border: '1px solid var(--border)', borderRadius: 14, padding: 14,
      marginBottom: 10 }}>
      <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.5px',
        textTransform: 'uppercase', color: 'var(--clay)' }}>
        {datumLang(race.datum)}
      </div>
      <div style={{ fontFamily: 'var(--font-serif)', fontSize: 20,
        fontWeight: 700, lineHeight: 1.2, marginTop: 2 }} data-hero-race-naam>
        {race.naam}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 10,
        fontVariantNumeric: 'tabular-nums' }}>
        {[['afstand', race.afstandLabel], ['tijd', race.tijd],
          ['tempo', race.tempo ? `${race.tempo}/km` : null],
          ['hartslag', race.hartslag ? `${race.hartslag} bpm` : null]]
          .filter(([, v]) => v).map(([label, waarde]) => (
            <div key={label}>
              <div style={{ fontSize: 17, fontWeight: 800 }}>{waarde}</div>
              <div style={{ fontSize: 10, color: 'var(--ghost)' }}>{label}</div>
            </div>
          ))}
      </div>

      {race.splits.length > 0 && (
        <>
          <button type="button" data-hero-splits onClick={() => setOpen(o => !o)}
            style={{ marginTop: 10, fontSize: 11, fontWeight: 700,
              color: 'var(--sage)', background: 'none', border: 'none',
              padding: 0, cursor: 'pointer' }}>
            {open ? '− kilometers verbergen' : `+ je ${race.splits.length} kilometers`}
          </button>
          {open && (
            <div style={{ marginTop: 8 }} data-hero-splitlijst>
              {race.splits.map(s => (
                <div key={s.km} style={{ display: 'flex', gap: 10,
                  padding: '4px 0', borderTop: '1px solid var(--border)',
                  fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
                  <div style={{ width: 54, color: 'var(--ghost)' }}>
                    km {s.km}{s.deelKm ? ` · ${s.deelKm}` : ''}
                  </div>
                  <div style={{ flex: 1, fontWeight: 700 }}>{s.tempo || '—'}</div>
                  <div style={{ color: 'var(--sub)' }}>
                    {s.hartslag ? `${s.hartslag} bpm` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {race.url && (
        <div style={{ marginTop: 8 }}>
          <a href={race.url} target="_blank" rel="noreferrer"
            style={{ fontSize: 11, color: 'var(--ghost)' }}>
            de activiteit op Strava ↗
          </a>
        </div>
      )}
    </div>
  );
}

export default function HeroScherm({ currentDate, logs }) {
  const [tick, setTick] = useState(0);
  const [fotos, setFotos] = useState({});
  const [vier, setVier] = useState(false);
  const [open, setOpen] = useState(false);
  const [datum, setDatum] = useState(currentDate || todayLocal());
  const [titel, setTitel] = useState('');

  // De foto's staan in IndexedDB en niet in de rekenlaag; die worden hier
  // opgehaald en meegegeven. Alleen de nieuwste dagen, zie MAX_FOTODAGEN.
  useEffect(() => {
    let weg = false;
    (async () => {
      try {
        const alle = await photoStore.getAll();
        const map = {};
        for (const { date, views } of alle.slice(0, MAX_FOTODAGEN)) {
          const lijst = Object.entries(views)
            .map(([type, foto]) => ({ type, url: fotoUrl(foto) }))
            .filter(x => x.url);
          if (lijst.length) map[date] = lijst;
        }
        if (!weg) setFotos(map);
      } catch { if (!weg) setFotos({}); }
    })();
    return () => { weg = true; };
  }, [tick]);

  const alleRaces = useMemo(() => {
    try { return races({ currentDate }); } catch { return []; }
  }, [currentDate, tick]);

  const items = useMemo(() => {
    try { return tijdlijn({ currentDate, logs, fotos }); }
    catch { return []; }
  }, [currentDate, logs, fotos, tick]);

  // De races staan als kaart bovenaan; de jaarlijst toont de rest. Een
  // jaar waarin alleen races zitten kreeg zo een kopje met niets
  // eronder, en dat las als een gat in haar jaar.
  const jaren = useMemo(
    () => perJaar(items.filter(x => x.soort !== SOORT.RACE)), [items]);

  const kop = useMemo(() => {
    const r = alleRaces.length;
    const rest = items.length - r;
    const races = r === 1 ? '1 race gelopen' : `${r} races gelopen`;
    const anders = rest === 1 ? '1 mijlpaal' : `${rest} mijlpalen en foto's`;
    if (r && rest) return `${races}, en ${anders}.`;
    if (r) return `${races}.`;
    return `${anders}.`;
  }, [alleRaces.length, items.length]);

  // Confetti bij iets nieuws, één keer. Pas nadat de foto's binnen zijn,
  // anders telt hij de fotodagen de tweede keer alsnog als nieuw.
  const gevierd = useRef(false);
  useEffect(() => {
    if (gevierd.current || !items.length) return;
    gevierd.current = true;
    const nieuw = nieuweItems(items);
    if (nieuw.length) setVier(true);
    markeerGezien(items);
  }, [items]);

  return (
    <div data-hero data-hero-items={items.length} style={{ position: 'relative' }}>
      <Confetti aan={vier} />

      {items.length === 0 ? (
        <div style={{ fontSize: 12, color: 'var(--sub)', lineHeight: 1.6 }}>
          Hier komt te staan wat je gehaald hebt: je races met je eigen
          uitslag, je mijlpalen en je foto's. Zodra er iets af is, staat het
          hier.
        </div>
      ) : (
        <>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: 15,
            lineHeight: 1.5, marginBottom: 12 }} data-hero-kop>
            {kop}
          </div>

          {alleRaces.map(r => <Racekaart key={r.id} race={r} />)}

          {jaren.map(({ jaar, items: vanJaar }) => (
            <div key={jaar} data-hero-jaar={jaar} style={{ marginTop: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '1px',
                color: 'var(--ghost)', borderBottom: '1px solid var(--border)',
                paddingBottom: 4 }}>{jaar}</div>

              {vanJaar.map(x => (
                <div key={x.id} data-hero-item={x.soort}
                  style={{ display: 'flex', gap: 10, padding: '9px 0',
                    borderBottom: '1px solid var(--border)' }}>
                  <div style={{ width: 52, flexShrink: 0, fontSize: 10,
                    color: 'var(--ghost)', paddingTop: 2 }}>
                    {datumLang(x.datum).replace(` ${jaar}`, '')}
                  </div>

                  {x.soort === SOORT.FOTO ? (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {x.fotos.map(f => (
                        <img key={f.type} src={f.url}
                          alt={PHOTO_LABELS[f.type] || f.type}
                          data-hero-foto={f.type}
                          style={{ width: 62, height: 82, objectFit: 'cover',
                            borderRadius: 8, border: '1px solid var(--border)' }} />
                      ))}
                    </div>
                  ) : (
                    <div style={{ flex: 1, minWidth: 0 }}>
                      {x.label && (
                        <div style={{ fontSize: 9.5, fontWeight: 800,
                          letterSpacing: '0.4px', textTransform: 'uppercase',
                          color: 'var(--sage)' }}>{x.label}</div>
                      )}
                      <div style={{ fontSize: 12.5, fontWeight: 700,
                        marginTop: 1 }}>{x.titel}</div>
                      {x.tekst && (
                        <div style={{ fontSize: 11, color: 'var(--sub)',
                          lineHeight: 1.45, marginTop: 2 }}>{x.tekst}</div>
                      )}
                      {x.bron && (
                        <div data-hero-bron style={{ fontSize: 10,
                          color: 'var(--ghost)', marginTop: 3 }}>{x.bron}</div>
                      )}
                    </div>
                  )}

                  {x.label === 'van jou' && (
                    <button type="button" data-hero-weg
                      onClick={() => {
                        verwijderEigen(String(x.id).replace(/^mijlpaal_/, ''));
                        setTick(t => t + 1);
                      }}
                      style={{ background: 'none', border: 'none',
                        color: 'var(--ghost)', fontSize: 14, cursor: 'pointer',
                        padding: '0 2px' }} aria-label="verwijderen">×</button>
                  )}
                </div>
              ))}
            </div>
          ))}
        </>
      )}

      {/* Zelf iets toevoegen — overgenomen uit Mijn Bewijs, want dat
          scherm is hierin opgegaan en deze knop mocht niet verdwijnen. */}
      {!open ? (
        <button type="button" data-hero-toevoegen onClick={() => setOpen(true)}
          style={{ marginTop: 12, fontSize: 11, fontWeight: 700,
            color: 'var(--sage)', background: 'none', border: 'none',
            padding: 0, cursor: 'pointer' }}>
          + zelf een herinnering toevoegen
        </button>
      ) : (
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column',
          gap: 6 }} data-hero-formulier>
          <input type="date" value={datum} onChange={e => setDatum(e.target.value)}
            style={{ fontSize: 12, padding: '6px 8px', borderRadius: 7,
              border: '1px solid var(--border)', background: 'var(--card)' }} />
          <input type="text" value={titel} placeholder="Wat wil je onthouden?"
            onChange={e => setTitel(e.target.value)}
            style={{ fontSize: 12, padding: '6px 8px', borderRadius: 7,
              border: '1px solid var(--border)', background: 'var(--card)' }} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" data-hero-bewaar disabled={!titel.trim()}
              onClick={() => {
                voegEigenToe({ datum, titel: titel.trim() });
                setTitel(''); setOpen(false); setTick(t => t + 1);
              }}
              style={{ fontSize: 11, fontWeight: 700, padding: '6px 12px',
                borderRadius: 7, border: 'none', background: 'var(--sage)',
                color: '#F6F1E7', cursor: titel.trim() ? 'pointer' : 'default',
                opacity: titel.trim() ? 1 : 0.5 }}>bewaren</button>
            <button type="button" onClick={() => { setOpen(false); setTitel(''); }}
              style={{ fontSize: 11, padding: '6px 10px', borderRadius: 7,
                border: '1px solid var(--border)', background: 'transparent',
                color: 'var(--sub)', cursor: 'pointer' }}>annuleren</button>
          </div>
        </div>
      )}
    </div>
  );
}
