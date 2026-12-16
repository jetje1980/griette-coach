// ── De Digitale Koelkast ────────────────────────────────────────
//
// WAT ZIJ VROEG (addendum V4, VERLANGEN)
//
// "Een bewerkbaar fotografisch moodboard voor mijn doelen: hardlopen,
// kracht, lichaamscompositie, energie, voeding, slaap, vrijheid en
// plezier. Laat mij eigen foto's, teksten en doelbeelden toevoegen. Toon
// regelmatig één relevant beeld op Vandaag."
//
// ─────────────────────────────────────────────────────────────────
// WAAROM DIT EEN EIGEN SOORT IS EN GEEN MAP
//
// De app kent al twee fotoreeksen: de vier wekelijkse aanzichten en de
// twee dagelijkse plekken. Die zijn allebei metingen — zelfde plek,
// zelfde licht, bedoeld om te vergelijken.
//
// Een koelkastfoto is het tegenovergestelde. Hij hoeft niet van haar te
// zijn, niet op een vaste plek genomen, niet vergelijkbaar met iets. Hij
// hoeft alleen iets op te roepen. Hem tussen de progressiefoto's zetten
// zou beide bederven: de meting wordt onbetrouwbaar en het beeld wordt
// een meting.
//
// Vandaar een eigen soort in dezelfde opslag (photoStore), met een eigen
// index hier. De foto's gaan mee naar de cloud zoals alle andere; alleen
// de ordening staat apart.
//
// WAT "REGELMATIG ÉÉN BEELD OP VANDAAG" BETEKENT
//
// Eén per dag, stabiel binnen die dag, en roterend over de dagen heen —
// dezelfde regel als bij Future Self. Een moodboard dat bij elke keer
// kijken iets anders laat zien, wordt behang.
//
// GEEN STOCKFOTO'S
//
// Als zij er niets in heeft gezet, blijft hij leeg en zegt hij dat. Een
// koelkast die zichzelf vult met plaatjes van andermans lichaam is
// precies het tegendeel van wat hier moet gebeuren.
// ─────────────────────────────────────────────────────────────────

import { todayLocal } from './datetime';

export const KEY = 'gc_koelkast';
export const FOTO_TYPE = 'koelkast';

// Haar eigen acht thema's, in haar eigen woorden en volgorde.
export const THEMA = {
  HARDLOPEN: 'hardlopen',
  KRACHT: 'kracht',
  LICHAAM: 'lichaamscompositie',
  ENERGIE: 'energie',
  VOEDING: 'voeding',
  SLAAP: 'slaap',
  VRIJHEID: 'vrijheid',
  PLEZIER: 'plezier',
};

export const THEMAS = Object.values(THEMA);

export function loadKoelkast() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || 'null');
    return Array.isArray(r?.items) ? r.items : [];
  } catch { return []; }
}

export function saveKoelkast(items) {
  try {
    localStorage.setItem(KEY, JSON.stringify({
      items: Array.isArray(items) ? items : [],
      bijgewerkt: new Date().toISOString(),
    }));
    return true;
  } catch { return false; }
}

// Een item is een foto, een tekst, of allebei. Alledrie zijn geldig: een
// zin op de koelkast is net zo goed een koelkastbriefje als een foto.
// ── Een label onder de tegel, en een thema erachter ─────────────
//
// Zij liet zien wat zij voor zich ziet: een raster van grote beelden met
// een kort label eronder — "Mijn finish", "Sterker worden", "Vrijheid",
// "Mijn waarom". Dat label is háár woord voor dit beeld en niet de naam
// van het thema; twee tegels kunnen best allebei onder "hardlopen" vallen
// en toch iets heel anders zeggen.
//
// Daarom twee velden. `label` staat onder de tegel. `thema` ordent, en
// bepaalt welk beeld bij welk perspectief op Vandaag terechtkomt.
export function voegToe({ thema, label = null, tekst = null, fotoDatum = null,
  fotoType = null } = {}) {
  if (!THEMAS.includes(thema)) return null;
  if (!label && !tekst && !fotoDatum) return null;
  const item = {
    id: `kk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    thema,
    label: label || null,
    tekst: tekst || null,
    // Verwijzing naar de foto in photoStore, niet de foto zelf: anders
    // staat hetzelfde beeld twee keer in de opslag en lopen ze uit elkaar.
    fotoDatum: fotoDatum || null,
    fotoType: fotoType || null,
    toegevoegd: new Date().toISOString().slice(0, 10),
  };
  saveKoelkast([...loadKoelkast(), item]);
  return item;
}

// ── Er later iets bij schrijven ─────────────────────────────────
//
// Zij vroeg hierom: "bij koelkast plaatje wil ik als ik een plaatje of
// foto heb toegevoegd later nog een zinnetje of doel kunnen toevoegen."
//
// Dat kon niet. Het veld `tekst` bestond al in het model en stond bij al
// haar tegels op null, want er was geen enkele weg om het te vullen —
// voegToe() krijgt het mee bij het aanmaken en daarna nooit meer. Een
// beeld op de koelkast krijgt zijn betekenis juist vaak later.
//
// Alleen label en tekst zijn te wijzigen. Het thema en de foto niet: een
// tegel die van thema wisselt verschijnt stil bij een ander perspectief
// op Vandaag, en dat is een verandering die zij niet ziet gebeuren.
export function wijzig(id, { label, tekst } = {}) {
  const items = loadKoelkast();
  const i = items.findIndex(x => x.id === id);
  if (i < 0) return null;

  const nieuw = { ...items[i] };
  // Een leeg veld betekent "weghalen", undefined betekent "laat staan".
  // Zonder dat verschil kan zij een zin niet meer wissen.
  if (label !== undefined) nieuw.label = label?.trim() ? label.trim() : null;
  if (tekst !== undefined) nieuw.tekst = tekst?.trim() ? tekst.trim() : null;

  // Een tegel zonder foto, zonder label én zonder tekst is leeg en zou
  // als een gat in het raster staan. Dan blijft het oude staan.
  if (!nieuw.label && !nieuw.tekst && !nieuw.fotoDatum) return null;

  nieuw.bijgewerkt = new Date().toISOString().slice(0, 10);
  const uit = [...items];
  uit[i] = nieuw;
  saveKoelkast(uit);
  return nieuw;
}

export function verwijder(id) {
  saveKoelkast(loadKoelkast().filter(x => x.id !== id));
}

export function perThema(items = null) {
  const lijst = items || loadKoelkast();
  return Object.fromEntries(THEMAS.map(t => [t, lijst.filter(x => x.thema === t)]));
}

// ── Het beeld van vandaag ───────────────────────────────────────
//
// Stabiel per dag, roterend over dagen. Voorkeur voor een item met een
// foto: "toon regelmatig één relevant beeld" vroeg om een beeld.
//
// `voorkeurThema` laat Future Self sturen welk thema past bij het
// perspectief van die dag; staat daar niets van in de koelkast, dan valt
// hij terug op alles.
export function vandaag({ currentDate = todayLocal(), voorkeurThema = null,
  items = null } = {}) {
  const alle = items || loadKoelkast();
  if (!alle.length) return null;

  const binnenThema = voorkeurThema
    ? alle.filter(x => x.thema === voorkeurThema) : [];
  const pool = binnenThema.length ? binnenThema : alle;
  const metFoto = pool.filter(x => x.fotoDatum);
  const keus = metFoto.length ? metFoto : pool;

  let h = 0;
  for (const ch of String(currentDate)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return keus[h % keus.length];
}
