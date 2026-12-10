// ── Future Self: de kaart waar zij naar wil kijken ──────────────
//
// WAT ZIJ VROEG (addendum V4, VERLANGEN)
//
// "Een grote, fotografische motivatiekaart op Vandaag. Gebruik mijn eigen
// finishfoto's, doelbeelden en persoonlijke foto's. Combineer deze met
// één concreet toekomstperspectief en een korte, datagedragen
// coachboodschap." Met als vormeisen: groot beeld, rustige typografie,
// saliegroen/crème/zand/warm bruin, geen schreeuwerige fitnessvormgeving.
//
// ─────────────────────────────────────────────────────────────────
// WAT DEZE KAART NIET DOET
//
// Hij rekent niets uit. De keuze van het perspectief, de tekst en het
// bewijs komen uit futureself.js; hier staat alleen hoe dat eruitziet.
// Dat is dezelfde scheiding als bij DagScherm: één plek waar bepaald
// wordt wát er gezegd wordt, en één plek waar bepaald wordt hoe.
//
// En hij toont niets als er niets te tonen is. Een motivatiekaart die
// zichzelf vult op een lege dag, verzint vooruitgang — en dat is het
// eerste wat zij verboden heeft.
//
// HET BEELD
//
// Haar eigen foto's, in de volgorde die bij het perspectief past (zie
// BEELDVOORKEUR). Staat er geen enkele foto, dan blijft het een
// tekstkaart met een rustige kleurvlak eronder: geen stockfoto, geen
// illustratie. Dit gaat over háár lichaam en háár races; een geleend
// beeld zou het hele punt onderuithalen.
// ─────────────────────────────────────────────────────────────────

import React, { useEffect, useMemo, useState } from 'react';
import { futureSelf } from '../futureself';
import { loadDoelfoto } from '../streefbeeld';
import { photoStore, fotoUrl } from '../photoStore';
import { loadRaceGoals } from '../raceGoalModel';
import { loadDoel } from '../lichaamsdoel';
import { vandaag as kiesKoelkast, FOTO_TYPE, THEMA } from '../koelkast';
import { SOORT } from '../futureself';

// Welk koelkastthema past bij welk perspectief. Een beeld over vrijheid
// onder een regel over je rusthartslag is decoratie; dit houdt de twee
// bij elkaar. Staat er in dat thema niets, dan kiest de koelkast zelf.
const THEMA_BIJ_SOORT = {
  [SOORT.RACE]: THEMA.HARDLOPEN,
  [SOORT.HARDLOPEN]: THEMA.HARDLOPEN,
  [SOORT.LICHAAM]: THEMA.LICHAAM,
  [SOORT.ZELFZORG]: THEMA.SLAAP,
  [SOORT.RITME]: THEMA.ENERGIE,
  [SOORT.MIJLPAAL]: THEMA.PLEZIER,
  [SOORT.PLAN]: THEMA.KRACHT,
};

export default function FutureSelf({ currentDate, logs, fotoTick = 0 }) {
  const keuze = useMemo(() => {
    try {
      return futureSelf({ currentDate, logs,
        doel: loadDoel(), races: loadRaceGoals() });
    } catch { return { gekozen: null }; }
  }, [currentDate, logs]);

  const [beeld, setBeeld] = useState(null);

  useEffect(() => {
    let levend = true;
    (async () => {
      const volgorde = keuze.beeldvoorkeur || ['doelfoto', 'nieuwste', 'koelkast'];
      let sessies = [];
      try { sessies = (await photoStore.getAll?.()) || []; } catch { /* leeg */ }
      // Koelkastfoto's hebben een eigen soort en vallen dus buiten de vier
      // aanzichten die getAll() teruggeeft. Ze staan wel in dezelfde
      // opslag; getDaily() haalt de losse soorten op.
      const losseFotos = {};
      try {
        for (const f of (await photoStore.getMetPrefix?.(FOTO_TYPE)) || []) {
          losseFotos[`${f.date}_${f.type}`] = f;
        }
      } catch { /* leeg */ }
      const doelfoto = (() => {
        try { return loadDoelfoto(); } catch { return null; }
      })();

      const kandidaat = {
        // De foto die zij zelf als doelbeeld heeft aangewezen.
        doelfoto: () => {
          if (!doelfoto?.date) return null;
          const s = sessies.find(x => x.date === doelfoto.date);
          return s?.views?.[doelfoto.type || 'voor'] || null;
        },
        // Haar meest recente progressiefoto.
        nieuwste: () => {
          const s = sessies[0];
          if (!s) return null;
          return s.views?.voor || s.views?.zij || s.views?.achter
            || Object.values(s.views || {})[0] || null;
        },
        // Een beeld van haar koelkast, bij voorkeur uit het thema dat bij
        // het perspectief van vandaag past. Staat daar niets, dan pakt
        // koelkast.vandaag() iets uit de rest; is de koelkast leeg, dan
        // komt er niets — geen stockfoto.
        koelkast: () => {
          const item = kiesKoelkast({ currentDate,
            voorkeurThema: THEMA_BIJ_SOORT[keuze.gekozen?.soort] || null });
          if (!item?.fotoDatum) return null;
          const s = sessies.find(x => x.date === item.fotoDatum);
          return s?.views?.[item.fotoType]
            || losseFotos[`${item.fotoDatum}_${item.fotoType}`] || null;
        },
      };

      let gekozen = null;
      for (const naam of volgorde) {
        gekozen = kandidaat[naam]?.();
        if (gekozen) break;
      }
      if (levend) setBeeld(gekozen);
    })();
    return () => { levend = false; };
  }, [keuze, fotoTick]);

  const k = keuze.gekozen;
  if (!k) return null;

  return (
    <div data-futureself={k.soort} data-futureself-reden={keuze.reden}
      style={{
        position: 'relative', borderRadius: 14, overflow: 'hidden',
        marginBottom: 12, minHeight: beeld ? 220 : 0,
        // Zand als ondergrond wanneer er geen foto is: rustig, warm, en
        // duidelijk een vlak en geen plaatje.
        background: beeld ? 'var(--ink)' : 'var(--card)',
        border: beeld ? 'none' : '1px solid var(--border)',
      }}>
      {beeld && (
        <>
          <img src={fotoUrl(beeld)} alt=""
            data-futureself-beeld={beeld.date || ''}
            style={{ width: '100%', height: 260, objectFit: 'cover',
              display: 'block' }} />
          {/* Een verloop, geen matte deklaag: de foto blijft een foto en
              de tekst blijft leesbaar. */}
          <div style={{ position: 'absolute', inset: 0,
            background: 'linear-gradient(to top, rgba(28,26,23,0.86) 0%, '
              + 'rgba(28,26,23,0.45) 42%, rgba(28,26,23,0) 72%)' }} />
        </>
      )}
      <div style={{
        position: beeld ? 'absolute' : 'static',
        left: 0, right: 0, bottom: 0, padding: beeld ? '16px 16px 14px' : 14,
      }}>
        <div data-futureself-kop style={{
          fontSize: 19, fontWeight: 700, lineHeight: 1.22,
          letterSpacing: '-0.015em',
          color: beeld ? '#F6F1E7' : 'var(--ink)',
          textWrap: 'balance',
        }}>
          {k.kop}
        </div>
        <div data-futureself-regel style={{
          fontSize: 12.5, lineHeight: 1.5, marginTop: 6,
          color: beeld ? 'rgba(246,241,231,0.84)' : 'var(--sub)',
        }}>
          {k.regel}
        </div>
        {/* Waar deze zin op rust. Klein, altijd, en niet weg te klikken:
            dit is wat het verschil maakt tussen een coach en een poster. */}
        <div data-futureself-bewijs style={{
          fontSize: 9.5, marginTop: 7, letterSpacing: '0.4px',
          textTransform: 'uppercase', fontWeight: 700,
          color: beeld ? 'rgba(246,241,231,0.55)' : 'var(--ghost)',
        }}>
          {k.bewijs}
        </div>
      </div>
    </div>
  );
}
