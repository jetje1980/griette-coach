// ── De foto van vandaag, op Vandaag ─────────────────────────────
//
// WAT ZIJ VROEG
//
// "En waar kan ik elke dag mn foto's invoeren van mn 8 min challenge
// kracht?"
//
// Dat zij dit vraagt is het bewijs dat het antwoord onvindbaar was. De
// invoer zat op Lijn, achter de uitklapper "Jouw reeks", op het tweede
// tabblad. Een handeling die zij elke dag doet, twee kliks diep op een
// scherm dat over de lange lijn gaat.
//
// WAAROM NIET DE HELE 75-DAGENKAART TERUG
//
// Die kaart stond vroeger wél op Vandaag en is er met opzet weggehaald:
// hij toonde "48 van 75 · 15 afgerond" — een tekort, elke dag, in beeld.
// Dat is precies de machine waar zij van verzandt, en het was een tweede
// reeks náást de groene dag. Die beslissing blijft staan.
//
// Dus staat hier alleen de hándeling: twee fotoplekken en het dagnummer.
// Geen teller, geen achterstand, geen percentage. Het scorebord blijft op
// Lijn, waar zij het opzoekt als ze het wil zien — niet elke ochtend
// ongevraagd.
//
// En: dit werkt ook als de uitdaging nog niet gestart is. Een foto maken
// hoort niet te wachten op een administratieve handeling; de reeks kan
// later om die foto's heen worden gelegd.

import React, { useMemo, useState } from 'react';
import { challengeStatus, loadChallenge } from '../challenge75';
import DagFotos from './DagFotos';

export default function DagFotoKaart({ currentDate }) {
  const [tick, setTick] = useState(0);
  const st = useMemo(() => {
    try { return challengeStatus({ currentDate }); } catch { return null; }
  }, [currentDate, tick]);
  const gestart = !!loadChallenge();

  // Zonder dagnummer is er nog geen reeks; dan is dit gewoon "de foto van
  // vandaag". De datum zelf staat al boven het scherm.
  const dagNr = gestart && st?.day ? st.day : null;

  return (
    <div className="os-card" data-dagfotokaart style={{ marginBottom: 10 }}>
      <div style={{ display: 'flex', alignItems: 'baseline',
        justifyContent: 'space-between', marginBottom: 6 }}>
        <div style={{ fontSize: 12.5, fontWeight: 800 }}>
          Foto van vandaag
        </div>
        {dagNr != null && (
          <div style={{ fontSize: 10.5, color: 'var(--ghost)' }}
            data-dagfotokaart-dag={dagNr}>dag {dagNr}</div>
        )}
      </div>
      <DagFotos date={currentDate} dayNr={dagNr} onChanged={() => setTick(t => t + 1)}
        uitleg={'Zelfde plek, zelfde licht, zelfde moment. Twee plekken per dag; '
          + 'wat erop staat bepaal jij. Je reeks en de vergelijking staan op Lijn.'} />
    </div>
  );
}
