// ── Verlangen: waar je heen gaat ────────────────────────────────
//
// Het derde tabblad. Drie blokken die eerder op Lijn stonden en daar niet
// thuishoorden:
//
//   · de koelkast — waar je naartoe wil, in beelden;
//   · Mijn bewijs — wat er al gebeurd is;
//   · Toen & nu   — of het de goede kant op gaat.
//
// WAAROM NIET OP LIJN
//
// Lijn beantwoordt "waar sta ik": gewicht, hartslag, slaap, de cijfers.
// Dit scherm beantwoordt "waar ga ik heen" en "wat heb ik al". Dat is een
// andere vraag en een andere toon, en ze stoorden elkaar: Lijn was na de
// vorige ronde gegroeid tot vijftien blokken — precies de klacht over
// zeven tabbladen, één niveau hoger.
//
// DE VOLGORDE IS NIET WILLEKEURIG
//
// Eerst waar je heen wil, dan wat je al hebt gedaan, dan pas de cijfers.
// Andersom begin je elke keer bij de meting, en dat is precies de app die
// zij niet wilde.

import React from 'react';
import Koelkast from './Koelkast';
import HeroScherm from './HeroScherm';
import ToenNu from './ToenNu';

function Kaart({ titel, kleur = 'var(--sage)', test, children }) {
  return (
    <div className="os-card" {...(test ? { [test]: '' } : {})}
      style={{ marginBottom: 12, borderLeft: `3px solid ${kleur}` }}>
      <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}>
        {titel}
      </div>
      {children}
    </div>
  );
}

export default function VerlangenScherm({ currentDate, logs }) {
  return (
    <div data-verlangenscherm>
      <Kaart titel="Waar ik naartoe wil" kleur="var(--gold)"
        test="data-lijn-koelkast">
        <Koelkast currentDate={currentDate} />
      </Kaart>

      {/* Mijn Bewijs is hierin opgegaan. Twee lijsten met dezelfde
          mijlpalen naast elkaar was precies de dubbeling waar zij over
          viel; de knop om er zelf een bij te zetten staat hier nu ook. */}
      <Kaart titel="Behaald" kleur="var(--sage)" test="data-lijn-bewijs">
        <HeroScherm currentDate={currentDate} logs={logs} />
      </Kaart>

      <Kaart titel="Toen & nu" kleur="var(--clay)" test="data-lijn-toennu">
        <ToenNu currentDate={currentDate} logs={logs} />
      </Kaart>
    </div>
  );
}
