import React, { useEffect, useState, useRef } from 'react';
import { onSyncSummary, forceSyncNow, mediaFailures } from '../sync';
import { photoStore } from '../photoStore';

// Eén melding voor alle cloudopslag.
//
// Er liepen twee kanalen naar Supabase — de sleutels via gc_coach_data, het
// beeldmateriaal via Storage — en alleen het eerste liet iets van zich horen.
// Een foto die niet omhoog kwam bleef onzichtbaar op één toestel staan.
//
// Deze balk kent maar drie dingen te zeggen, en zegt ze altijd:
//
//   ✓ Alles online opgeslagen
//   ⏳ Bezig met synchroniseren
//   ⚠ Online opslaan mislukt
//
// De groene versie verdwijnt na een paar seconden — je hoeft niet permanent
// verteld te worden dat het goed gaat. De rode blijft staan tot het gelukt is.

const COLOR = {
  ok: 'var(--sage)',
  pending: 'var(--gold)',
  error: 'var(--rust)',
  offline: 'var(--rust)',
  'signed-out': 'var(--ghost)',
  idle: 'var(--ghost)',
};

export default function SyncStatus() {
  const [s, setS] = useState(null);
  const [hideOk, setHideOk] = useState(true);
  const [retrying, setRetrying] = useState(false);
  // Weggeklikt blijft weg tot de staat verandert: een nieuwe fout of
  // een geslaagde sync laat hem opnieuw zien, een herhaling van
  // dezelfde melding niet.
  const [weg, setWeg] = useState(false);
  const [meer, setMeer] = useState(false);
  // Eén timer, in een ref. Zonder dat kan de wegvaltimer van een vorige
  // geslaagde synchronisatie de volgende meteen weer onzichtbaar maken.
  const hideTimer = useRef(null);
  const vorigeStaat = useRef(null);

  useEffect(() => {
    const off = onSyncSummary(next => {
      // Een andere staat is nieuw nieuws en mag opnieuw gezien worden.
      // Dezelfde foutmelding die blijft herhalen niet: die heeft zij
      // net weggeklikt.
      if (vorigeStaat.current !== next.state) {
        vorigeStaat.current = next.state;
        setWeg(false);
        setMeer(false);
      }
      setS(next);
      clearTimeout(hideTimer.current);
      // Groen laten zien op het moment dat het net gelukt is, daarna wegvallen.
      if (next.state === 'ok') {
        setHideOk(false);
        hideTimer.current = setTimeout(() => setHideOk(true), 2500);
      } else {
        setHideOk(true);
      }
    });
    return () => { off(); clearTimeout(hideTimer.current); };
  }, []);

  if (!s) return null;
  if (s.state === 'idle') return null;
  if (s.state === 'signed-out') return null;      // het inlogscherm zegt dit al
  if (s.state === 'ok' && hideOk) return null;

  async function retry() {
    setRetrying(true);
    try {
      await forceSyncNow();
      await photoStore.pushMissingToCloud().catch(() => {});
    } finally { setRetrying(false); }
  }

  const bad = s.state === 'error' || s.state === 'offline';
  const failed = bad ? mediaFailures() : [];

  // ── Hij stond over haar knoppen heen ──────────────────────────
  //
  // Deze melding hangt vast aan de onderkant van het scherm, en daar
  // staan op Vandaag precies de knoppen "gedaan" en "niet". Op een
  // telefoon van 390 bij 844 dekte hij ze allebei af. Drie dingen
  // veranderd: hij is één regel in plaats van drie, hij is weg te
  // klikken, en de knoppen erin zijn met een vinger te raken.
  //
  // De details zitten achter een tik. Een synchronisatiefout hoeft niet
  // vier regels uit te leggen terwijl zij haar training wil afvinken;
  // de gegevens blijven hoe dan ook lokaal bewaard, en dat is wat er in
  // die ene regel staat.
  if (weg) return null;

  return (
    <div role="status" aria-live="polite" data-sync-state={s.state}
      style={{ position: 'fixed', bottom: 8, left: '50%', transform: 'translateX(-50%)',
        zIndex: 150, background: 'var(--card)', border: `1px solid ${COLOR[s.state]}`,
        borderRadius: 12, padding: '4px 6px 4px 12px', maxWidth: '94vw',
        boxShadow: '0 2px 10px rgba(0,0,0,0.12)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {/* Niet afbreken: met drie knoppen ernaast werd de melding
            anders drie regels hoog en dekte ze nog méér af dan eerst. */}
        <span style={{ fontSize: 12, fontWeight: 700, color: COLOR[s.state],
          whiteSpace: 'nowrap' }}>
          {s.icon} {s.label}
        </span>
        {bad && (
          <>
            <button onClick={retry} disabled={retrying} data-sync-opnieuw
              style={{ background: 'none', border: 'none', color: 'var(--sage)',
                cursor: 'pointer', fontWeight: 700, fontSize: 12, minHeight: 44,
                padding: '0 8px' }}>
              {retrying ? 'bezig…' : 'opnieuw'}
            </button>
            <button onClick={() => setMeer(m => !m)} data-sync-meer
              style={{ background: 'none', border: 'none', color: 'var(--sub)',
                cursor: 'pointer', fontSize: 12, minHeight: 44, padding: '0 6px' }}>
              {meer ? 'minder' : 'wat?'}
            </button>
          </>
        )}
        <button onClick={() => setWeg(true)} aria-label="melding sluiten"
          data-sync-weg
          style={{ background: 'none', border: 'none', color: 'var(--ghost)',
            cursor: 'pointer', fontSize: 16, minHeight: 44, minWidth: 44 }}>
          ×
        </button>
      </div>
      {bad && meer && s.detail && (
        <div style={{ fontSize: 11, color: 'var(--sub)', lineHeight: 1.45,
          padding: '0 6px 6px' }}>
          {s.detail}
          {failed.length > 0 && (
            <div style={{ fontSize: 11, color: 'var(--ghost)', marginTop: 3 }}>
              {failed.slice(0, 3).map(f => f.what).join(' · ')}
              {failed.length > 3 ? ` · +${failed.length - 3}` : ''}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
