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
import { futureSelf, beeldkeuzeVan, saveBeeldkeuze } from '../futureself';
import { loadDoelfoto } from '../streefbeeld';
import { photoStore, fotoUrl } from '../photoStore';
import { loadRaceGoals } from '../raceGoalModel';
import { loadDoel } from '../lichaamsdoel';
import { vandaag as kiesKoelkast, voegToe as koelkastToe, FOTO_TYPE, THEMA }
  from '../koelkast';
import { downscaleForStorage } from '../imageDownscale';
import { todayLocal } from '../datetime';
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
  // ── Zelf een beeld kiezen, hier, op deze kaart ──────────────
  //
  // Zij vroeg: "bij vandaag een foto die ik er zelf in kan zetten of een
  // mooie stockfoto van een hardlopende vrouw of buitenzwembad."
  //
  // Stockfoto's meeleveren kan ik niet: deze omgeving mag geen beelden
  // ophalen, en een plaatje dat ik niet heb gezien wil ik niet in haar
  // app zetten. Maar het tweede deel van haar vraag lost het eerste op:
  // een beeld dat zij mooi vindt en op haar telefoon bewaart, is met één
  // tik hier te zetten. Dat werkt voor een eigen finishfoto net zo goed
  // als voor iets wat ze ergens vond.
  //
  // Het beeld gaat naar de koelkast onder het thema dat bij dit
  // perspectief hoort, zodat het daar ook terugkomt en niet een losse
  // foto is die alleen vandaag bestaat.
  const [eigenBezig, setEigenBezig] = useState(false);
  const [eigenTick, setEigenTick] = useState(0);
  const [eigenKeuze, setEigenKeuze] = useState(false);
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
        // 'nieuwste' bestaat hier niet meer. Haar progressiefoto's zijn
        // metingen en horen niet paginabreed op het beginscherm; zie de
        // uitleg bij BEELDVOORKEUR in futureself.js.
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

      // ── Haar eigen keuze gaat vóór alles ────────────────────
      //
      // Hier ging het mis: een beeld dat zij koos belandde in de
      // koelkast, en 'koelkast' staat bij de meeste onderwerpen
      // achteraan in de voorkeurslijst. De keuze werd dus opgeslagen en
      // meteen overruled door haar nieuwste progressiefoto.
      //
      // Een voorkeurslijst kiest wanneer zij niets koos. Koos zij wel,
      // dan is er niets meer te kiezen.
      const eigen = beeldkeuzeVan(keuze.gekozen?.soort);
      let gekozen = null;
      if (eigen?.fotoDatum) {
        const s = sessies.find(x => x.date === eigen.fotoDatum);
        gekozen = s?.views?.[eigen.fotoType]
          || losseFotos[`${eigen.fotoDatum}_${eigen.fotoType}`] || null;
      }
      if (!gekozen) {
        for (const naam of volgorde) {
          gekozen = kandidaat[naam]?.();
          if (gekozen) break;
        }
      }
      if (levend) { setBeeld(gekozen); setEigenKeuze(!!eigen && !!gekozen); }
    })();
    return () => { levend = false; };
  }, [keuze, fotoTick, eigenTick]);

  async function kiesEigenBeeld(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setEigenBezig(true);
    try {
      const klein = await downscaleForStorage(file);
      const datum = todayLocal();
      const type = `${FOTO_TYPE}_${Date.now().toString(36)}`;
      await photoStore.save(datum, type, klein.base64, klein.mimeType,
        { source: 'koelkast' });
      koelkastToe({
        thema: THEMA_BIJ_SOORT[keuze.gekozen?.soort] || THEMA.PLEZIER,
        label: keuze.gekozen?.boven || null,
        fotoDatum: datum, fotoType: type,
      });
      // En vastleggen dát zij dit beeld voor dit onderwerp wil zien.
      // Zonder deze regel verdwijnt haar keuze achter de voorkeurslijst.
      saveBeeldkeuze(keuze.gekozen?.soort, { fotoDatum: datum, fotoType: type });
      setEigenTick(t => t + 1);
    } catch { /* een mislukte keuze laat de kaart zoals hij was */ }
    finally { setEigenBezig(false); }
  }

  const k = keuze.gekozen;
  if (!k) return null;

  // Het soort als chip op de foto, zoals zij het liet zien ("hardlopen"
  // linksonder in het beeld).
  const chip = { race: 'hardlopen', hardlopen: 'hardlopen', lichaam: 'kracht',
    zelfzorg: 'zelfzorg', ritme: 'ritme', mijlpaal: 'mijlpaal',
    plan: 'schema' }[k.soort] || null;

  return (
    <div data-futureself={k.soort} data-futureself-reden={keuze.reden}
      style={{ borderRadius: 14, overflow: 'hidden', marginBottom: 12,
        border: '1px solid var(--border)', background: 'var(--card)' }}>

      {/* ── Beeld boven, tekst eronder ──────────────────────────
          Mijn eerste versie legde de tekst óver de foto met een verloop
          erachter. Zij liet iets anders zien: de foto onaangetast, en
          daaronder een rustig gekleurd vlak met de woorden. Dat leest
          beter én het laat de foto de foto. */}
      {!beeld && (
        // Geen nepfoto als er nog geen beeld is. Een warm vlak met een
        // uitnodiging: dan is zichtbaar dat hier iets hoort en wat.
        <label data-futureself-leegbeeld
          style={{ display: 'flex', alignItems: 'center',
            justifyContent: 'center', height: 150, cursor: 'pointer',
            background: 'linear-gradient(135deg, var(--sage-l) 0%, '
              + 'var(--gold-l) 100%)' }}>
          <div style={{ textAlign: 'center', padding: 16 }}>
            <div style={{ fontSize: 22 }}>{eigenBezig ? '…' : '📷'}</div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--sage)',
              marginTop: 4 }}>
              {eigenBezig ? 'bezig…' : 'zet hier je eigen beeld'}
            </div>
            <div style={{ fontSize: 10, color: 'var(--sub)', marginTop: 2,
              lineHeight: 1.4 }}>
              Je finishfoto, of iets wat je ergens vond en bewaarde
            </div>
          </div>
          <input type="file" accept="image/*" disabled={eigenBezig}
            onChange={kiesEigenBeeld} style={{ display: 'none' }} />
        </label>
      )}

      {beeld && (
        <div style={{ position: 'relative' }}>
          <img src={fotoUrl(beeld)} alt=""
            data-futureself-beeld={beeld.date || ''}
            style={{ width: '100%', height: 168, objectFit: 'cover',
              display: 'block' }} />
          <label data-futureself-vervang
            // Raakvlak van minstens 40 px hoog. Hier stond 10,5 px tekst
            // met 3 px lucht eromheen: op een telefoon is dat een doelwit
            // van een kwart vingertop, en een knop die je net naast raakt
            // is niet te onderscheiden van een knop die niet werkt.
            style={{ position: 'absolute', right: 8, bottom: 8,
              display: 'inline-flex', alignItems: 'center', minHeight: 40,
              fontSize: 12, fontWeight: 700, color: '#F6F1E7',
              background: 'rgba(28,26,23,0.5)', padding: '0 16px',
              borderRadius: 999, cursor: 'pointer', backdropFilter: 'blur(3px)' }}>
            {eigenBezig ? 'bezig…' : 'ander beeld'}
            <input type="file" accept="image/*" disabled={eigenBezig}
              onChange={kiesEigenBeeld} style={{ display: 'none' }} />
          </label>
          {/* Een keuze die je niet kunt terugdraaien is geen keuze. */}
          {eigenKeuze && (
            <button type="button" data-futureself-terug
              onClick={() => {
                saveBeeldkeuze(keuze.gekozen?.soort, null);
                setEigenTick(t => t + 1);
              }}
              style={{ position: 'absolute', right: 8, top: 8,
                display: 'inline-flex', alignItems: 'center', minHeight: 40,
                fontSize: 12, fontWeight: 700, color: '#F6F1E7',
                background: 'rgba(28,26,23,0.5)', padding: '0 16px',
                borderRadius: 999, cursor: 'pointer', border: 'none',
                backdropFilter: 'blur(3px)' }}>
              laat de app kiezen
            </button>
          )}
          {chip && (
            <div data-futureself-chip style={{ position: 'absolute',
              left: 10, bottom: 18, fontSize: 10.5, fontWeight: 700,
              color: '#F6F1E7', background: 'rgba(28,26,23,0.45)',
              padding: '3px 9px', borderRadius: 999,
              backdropFilter: 'blur(3px)' }}>
              {chip}
            </div>
          )}
        </div>
      )}

      <div style={{ padding: '11px 15px 12px',
        background: beeld ? 'var(--sage-l)' : 'transparent' }}>
        {k.boven && (
          <div data-futureself-boven style={{ fontSize: 10.5, fontWeight: 700,
            letterSpacing: '0.09em', textTransform: 'uppercase',
            color: 'var(--sub)' }}>
            {k.boven}
          </div>
        )}
        <div data-futureself-kop style={{
          fontSize: 20, fontWeight: 800, lineHeight: 1.2, marginTop: 2,
          fontFamily: 'var(--font-serif)', color: 'var(--sage)',
          textWrap: 'balance',
        }}>
          {k.kop}
        </div>
        <div data-futureself-regel style={{
          fontSize: 13, lineHeight: 1.5, marginTop: 5, color: 'var(--ink)',
        }}>
          {k.regel}
        </div>
        {/* Waar deze zin op rust. Klein, altijd, en niet weg te klikken:
            dit is wat het verschil maakt tussen een coach en een poster. */}
        <div data-futureself-bewijs style={{
          fontSize: 9.5, marginTop: 8, letterSpacing: '0.4px',
          textTransform: 'uppercase', fontWeight: 700, color: 'var(--ghost)',
        }}>
          {k.bewijs}
        </div>
      </div>
    </div>
  );

}
