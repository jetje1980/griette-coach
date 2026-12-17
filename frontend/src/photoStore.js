// IndexedDB voor progressiefoto's — per datum en type (voor/zij/achter)
// Cloud backup via Supabase Storage (progress-photos bucket)
import { supabase, getUserId } from './supabase';
import { mediaUploadStart, mediaUploadDone } from './sync';

const DB_NAME = 'gc_photos';
const STORE = 'photos';
// Waar de uitkomst van het laatste ophalen staat. Zie leesFotoStatus().
const STATUS_KEY = 'gc_fotos_restore';
const VERSION = 2;
const BUCKET = 'progress-photos';



function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = e => {
      const db = e.target.result;
      // Verwijder oude store als die bestaat (v1 had keyPath: 'date')
      if (db.objectStoreNames.contains(STORE)) db.deleteObjectStore(STORE);
      db.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = e => resolve(e.target.result);
    req.onerror = () => reject(req.error);

    // ── Een geblokkeerde opening hing stil ─────────────────────
    //
    // Hier stonden alleen onsuccess en onerror. Houdt een ander tabblad de
    // database nog open op een oudere versie, dan vuurt IndexedDB
    // `onblocked` en géén van die twee: de belofte bleef dan eeuwig open
    // staan, en elk scherm dat op een foto wachtte bleef leeg zonder
    // melding. Dat is precies het soort stille leegte waar je als
    // gebruiker niets aan kunt doen omdat je niet weet dát er iets wacht.
    //
    // Ik liep hiertegenaan in een test die een tweede verbinding opende.
    // Twee tabbladen van deze app is net zo goed twee verbindingen.
    req.onblocked = () => reject(new Error(
      'De fotodatabase is in gebruik door een ander tabblad van deze app. '
      + 'Sluit dat tabblad en probeer het opnieuw.'));

    // En een harde bovengrens, voor het geval de browser noch success, noch
    // error, noch blocked geeft. Liever een nette fout dan een scherm dat
    // blijft laden.
    setTimeout(() => reject(new Error('De fotodatabase reageerde niet.')), 8000);
  });
}

function b64toBlob(base64, mimeType) {
  const bytes = atob(base64);
  const arr = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
  return new Blob([arr], { type: mimeType });
}

// ── Het pad ─────────────────────────────────────────────────────
//
//   {user_id}/progress/{datum}/{type}/{id}.{ext}
//
// Vier dingen, elk met een reden:
//
//   user_id   het opslagbeleid schrijft eigenaar-alleen voor; met het id
//             vooraan is dat ook aan het pad te zien;
//   progress  deze bucket herbergt ook workout-screenshots en droombeelden.
//             Zonder dit segment lopen die door elkaar;
//   datum     één fotomoment is één map;
//   type      voor, zij, achter — een eigen map, geen bestandsnaam. Zo kan er
//             later een tweede opname bij zonder de eerste te overschrijven;
//   id        het beslissende verschil met het oude pad. Daar heette het
//             bestand `voor.jpeg`, en een tweede foto van hetzelfde moment
//             overschreef de eerste stilzwijgend.
//
// Twee oudere indelingen blijven leesbaar zolang er nog bestanden op staan:
//   {user_id}/progress/{datum}/{type}.{ext}   (vorige versie)
//   {datum}/{type}.{ext}                      (de allereerste)
export async function userPrefix() {
  const uid = await getUserId();
  return uid ? `${uid}/progress` : null;
}

// 'gezicht' is er later bij gekomen. Het staat hier niet alleen voor het
// opslaan maar vooral voor het terughalen: restoreFromCloud loopt de mappen
// per aanzicht af, en een aanzicht dat niet in deze lijst staat wordt bij
// een herstelactie stilzwijgend overgeslagen.
// Geëxporteerd sinds er eindelijk een invoerscherm voor deze reeks is
// (WeekFotos.jsx). Zolang dat er niet was, kon zij deze foto's alleen
// bekijken en niet toevoegen.
export const PHOTO_TYPES = ['voor', 'zij', 'achter', 'gezicht'];
export const PHOTO_LABELS = {
  voor: 'voor', zij: 'zij', achter: 'achter', gezicht: 'gezicht',
};

// ── De dagelijkse challengefoto is een eigen soort ──────────────
//
// WAT ER MIS WAS
//
// De 75-dagenfoto werd opgeslagen als type 'front'. Dat is geen aanzicht
// uit PHOTO_TYPES, dus:
//
//   · in de progressieschermen verscheen hij nergens (die filteren op de
//     vier aanzichten), maar de datum verscheen wél als fotosessie — een
//     lege rij "0/4" tussen haar echte progressiesessies;
//   · restoreFromCloud loopt de mappen per aanzicht af, en een map die
//     niet in de lijst staat wordt stilzwijgend overgeslagen. Op een nieuw
//     toestel zouden de challengefoto's dus niet terugkomen.
//
// Nu is het een eigen soort met een eigen naam. Hij hoort niet tussen de
// wekelijkse progressiefoto's — dat is een andere reeks, met een ander
// doel en een ander ritme — en hij krijgt zijn eigen tijdlijn.
export const DAILY_TYPE = 'dag';

// ── Twee foto's per dag ─────────────────────────────────────────
//
// Zij wil er elke dag twee kunnen maken. Dat is geen luxe: één beeld van
// voren zegt weinig over een middel dat strakker wordt, en twee hoeken op
// hetzelfde moment vergelijken veel eerlijker dan twee hoeken op
// verschillende dagen.
//
// Het blijft een eigen reeks, los van de wekelijkse progressiefoto's — die
// hebben vier vaste aanzichten, een ander ritme en een ander doel. Hier
// zijn het gewoon twee plekken per dag; wat erop staat bepaalt zij.
//
// 'dag' blijft de eerste plek en verandert niet van naam: alles wat al is
// opgeslagen (haar foto van dag 2) blijft precies waar het staat.
export const DAILY_TYPE_2 = 'dag2';
export const DAILY_TYPES = [DAILY_TYPE, DAILY_TYPE_2];
export const DAILY_LABELS = { [DAILY_TYPE]: 'foto 1', [DAILY_TYPE_2]: 'foto 2' };

// Alle soorten die teruggehaald moeten worden. De vier aanzichten plus de
// dagelijkse: zonder deze lijst blijft een hele reeks op één toestel staan.
const ALL_TYPES = [...PHOTO_TYPES, ...DAILY_TYPES];

// ── Namen uit een eerdere versie ────────────────────────────────
//
// De eerste versie van de 75-dagenkaart schreef type 'front'. Dat was mijn
// fout, en hij heeft gevolgen die verder reiken dan één verkeerd label:
// restoreFromCloud loopt de mappen af en slaat elke naam over die hij niet
// kent. Een foto die als 'front' in de cloud staat kan daardoor op géén
// enkel toestel meer terugkomen — ook niet op het toestel waar hij vandaan
// kwam, zodra de lokale opslag een keer is geschoond.
//
// In haar opslag staat precies één zo'n bestand (24 oktober, haar dag 1).
// Deze afbeelding haalt hem binnen onder de juiste soort, zodat de reeks
// zichzelf herstelt in plaats van dat er een handmatige actie nodig is.
//
// Andere Engelse namen uit VIEWS ('side', 'back', 'face') blijken niet in
// haar opslag voor te komen; ze staan er toch bij, want als ze ooit zijn
// weggeschreven hoort dezelfde reparatie te gelden.
const LEGACY_TYPES = {
  front: DAILY_TYPE,     // de challengefoto van de eerste versie
  side: 'zij',
  back: 'achter',
  face: 'gezicht',
};

// De soort zoals hij lokaal hoort te heten.
function soortVan(naam) {
  return LEGACY_TYPES[naam] || naam;
}

// ── Soorten met een eigen naam per beeld ────────────────────────
//
// De koelkast slaat elk beeld op onder een eigen soort (koelkast_<id>),
// omdat er meerdere op één dag bij kunnen komen en de sleutel datum+soort
// is. Die namen staan per definitie niet in een vaste lijst.
//
// Zonder deze regel sloeg de restore ze over: de bestanden stonden wél in
// de cloud, maar kwamen op geen enkel toestel meer terug. Dat is dezelfde
// fout als eerder met 'front' — en hij is hier erger, want een koelkast
// is juist bedoeld om te blijven.
const OPEN_SOORTEN = ['koelkast_'];

// Herkent de restore deze mapnaam? Oude namen horen erbij, anders blijven
// ze onzichtbaar.
function herkend(naam) {
  return ALL_TYPES.includes(naam) || !!LEGACY_TYPES[naam]
    || OPEN_SOORTEN.some(p => typeof naam === 'string' && naam.startsWith(p));
}

function newPhotoId() {
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function photoPath({ prefix, date, type, id, ext }) {
  return `${prefix}/${date}/${type}/${id}.${ext}`;
}

// Het nieuwe pad herken je aan de aanzichtmap: .../{datum}/{type}/{id}.{ext}
// Langste naam eerst: anders knabbelt 'dag' aan 'dag2' en moet de regex
// terugkrabbelen om alsnog te kloppen. Dat werkt, maar het is het soort
// detail dat bij de volgende soort wél misgaat.
//
// De open soorten (koelkast_<id>) horen er ook bij. Zonder die regel zag
// migratePaths() elke koelkastfoto als "oude indeling" en uploadde hem bij
// elke start opnieuw: op 16 en 17 december ruim dertig keer per foto, elk
// met een of twee lijstopvragingen om hem terug te lezen. Dezelfde fout als in
// herkend() hierboven, op een plek die die lijst niet kende.
const NEW_LAYOUT = new RegExp(
  `/\\d{4}-\\d{2}-\\d{2}/(?:${[
    ...[...ALL_TYPES].sort((a, b) => b.length - a.length),
    ...OPEN_SOORTEN.map(p => `${p}[^/]+`),
  ].join('|')})/[^/]+\\.[A-Za-z0-9]+$`);

export function isNewLayout(path) {
  return !!path && NEW_LAYOUT.test(path);
}

// Naar de cloud, en eerlijk over de afloop.
//
// Dit ging eerder mis op twee manieren tegelijk: de aanroeper wachtte niet
// op het resultaat, en een fout werd alleen naar de console geschreven. Een
// foto kon dus alleen op dit toestel staan zonder dat er iets van te zien
// was — precies het scenario waarin een gewiste telefoon hem meeneemt.
//
// Nu: de upload wordt afgewacht, de status gaat naar de centrale melding,
// en de uitkomst komt terug als { ok, path, reason }.
async function uploadToCloud(date, type, base64, mimeType, photoId = null) {
  const prefix = await userPrefix();
  if (!prefix) {
    return { ok: false, skipped: true, reason: 'niet ingelogd' };
  }
  const ext = (mimeType.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
  const id = photoId || newPhotoId();
  const path = photoPath({ prefix, date, type, id, ext });
  mediaUploadStart();
  try {
    const blob = b64toBlob(base64, mimeType);
    const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
      upsert: true,
      contentType: mimeType,
    });
    if (error) throw error;

    // ── Teruglezen, en wel op twee manieren ─────────────────
    //
    // Een upload zonder readback is geen bewijs; die regel blijft. Maar
    // de readback zelf was een bewijs dat te vaak nee zei.
    //
    // Zij kreeg "7 foto's staan nog niet in de cloud" terwijl drie
    // daarvan aantoonbaar in de opslag stonden — ik heb ze opgezocht.
    // Het gevolg stapelt op: een geslaagde upload die als mislukt
    // terugkomt, zet cloudOk niet, dus probeert de app hem bij elke
    // start opnieuw, en elke keer komt dezelfde melding terug. Een
    // waarschuwing die onterecht is en niet weggaat, leert je om alle
    // waarschuwingen te negeren — ook de terechte.
    //
    // Daarom nu: eerst de gerichte zoekopdracht, en als die niets
    // oplevert de hele map aflopen en op naam vergelijken. Pas als
    // beide niets vinden, is het echt misgegaan.
    const map = `${prefix}/${date}/${type}`;
    const bestand = `${id}.${ext}`;
    let gevonden = false;

    const { data: gericht, error: readErr } = await supabase.storage.from(BUCKET)
      .list(map, { search: bestand });
    if (readErr) throw readErr;
    gevonden = (gericht || []).some(f => f.name === bestand);

    if (!gevonden) {
      const { data: alles } = await supabase.storage.from(BUCKET)
        .list(map, { limit: 1000 });
      gevonden = (alles || []).some(f => f.name === bestand);
    }
    if (!gevonden) throw new Error('bestand niet terug te vinden na uploaden');

    mediaUploadDone(path, null);
    return { ok: true, path, photoId: id };
  } catch (e) {
    const reason = e?.message || String(e);
    mediaUploadDone(path, reason, `foto ${type} van ${date}`);
    return { ok: false, path, reason };
  }
}

// Verwijderen moet alle drie de indelingen raken, anders blijft er een kopie
// achter die bij de volgende herstelactie gewoon weer terugkomt.
async function deleteFromCloud(date, type) {
  try {
    const prefix = await userPrefix();
    const exts = ['jpg', 'jpeg', 'png', 'webp'];
    const paths = [];

    if (prefix) {
      // Nieuw: alles in {prefix}/{datum}/{type}/ — het aantal bestanden staat
      // niet vast, dus eerst opvragen.
      const { data } = await supabase.storage.from(BUCKET).list(`${prefix}/${date}/${type}`);
      for (const f of data || []) if (f.id) paths.push(`${prefix}/${date}/${type}/${f.name}`);
      // Vorige indeling.
      for (const e of exts) paths.push(`${prefix}/${date}/${type}.${e}`);
    }
    // Allereerste indeling, in de bucketroot.
    for (const e of exts) paths.push(`${date}/${type}.${e}`);

    if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
  } catch (e) {
    console.warn('Foto delete fout:', e.message);
  }
}

export async function checkPhotoCloud() {
  try {
    const { data, error } = await supabase.storage.from(BUCKET).list('', { limit: 1 });
    if (error) return { ok: false, reason: error.message };
    return { ok: true, folders: data?.length ?? 0 };
  } catch (e) {
    return { ok: false, reason: e.message };
  }
}

export const photoStore = {
  // meta: vrije beschrijvende velden (bron, afmetingen, oriëntatie). Ze
  // gaan mee de lokale opslag in zodat later te zien is waar een foto
  // vandaan kwam en hoe hij bewerkt is.
  async save(date, type, base64, mimeType, meta = {}) {
    const db = await openDB();
    // De sleutel in IndexedDB blijft {datum}_{type}: per fotomoment één beeld
    // per aanzicht, dat is wat het scherm toont. photoId is de identiteit van
    // het bestand in de cloud, en die is een ander ding.
    const photoId = meta.photoId || newPhotoId();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put({
        id: `${date}_${type}`,
        photoId,
        date, type, base64, mimeType,
        savedAt: new Date().toISOString(),
        ...meta,
      });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    // Eerst lokaal (dan is hij nooit kwijt), daarna naar de cloud — en op
    // die cloud wachten we wél, zodat het scherm de waarheid kan tonen.
    const res = await uploadToCloud(date, type, base64, mimeType, photoId);
    if (res.ok) {
      const db2 = await openDB();
      await new Promise(done => {
        const tx = db2.transaction(STORE, 'readwrite');
        const st = tx.objectStore(STORE);
        const req = st.get(`${date}_${type}`);
        req.onsuccess = () => {
          if (req.result) st.put({ ...req.result, cloudOk: true, cloudPath: res.path,
            photoId: res.photoId || req.result.photoId });
        };
        tx.oncomplete = done; tx.onerror = done;
      });
    }
    return res;
  },

  // De progressiesessies: uitsluitend de vier aanzichten.
  //
  // Hier stond geen filter, en daardoor maakte één foto van een ander soort
  // een lege sessierij tussen haar echte progressiesessies. Een reeks die
  // iets toont wat er niet bij hoort, is een reeks die je niet meer
  // vertrouwt.
  async getAll() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => {
        const byDate = {};
        for (const p of req.result) {
          if (!PHOTO_TYPES.includes(p.type)) continue;
          if (!byDate[p.date]) byDate[p.date] = {};
          byDate[p.date][p.type] = p;
        }
        const sorted = Object.entries(byDate)
          .sort(([a], [b]) => b.localeCompare(a))
          .map(([date, views]) => ({ date, views }));
        resolve(sorted);
      };
      req.onerror = () => reject(req.error);
    });
  },

  // ── De dagelijkse reeks ──────────────────────────────────────
  // Nieuwste eerst, want zo kijk je naar een feed. Het dagnummer komt uit
  // de uitdaging zelf en wordt hier niet opnieuw berekend.
  async getDaily() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      // Beide dagplekken, nieuwste dag eerst en binnen een dag foto 1 vóór
      // foto 2 — zo staat een dag in de feed altijd in dezelfde volgorde.
      req.onsuccess = () => resolve((req.result || [])
        .filter(p => DAILY_TYPES.includes(p.type))
        .sort((a, b) => b.date.localeCompare(a.date)
          || a.type.localeCompare(b.type)));
      req.onerror = () => reject(req.error);
    });
  },

  // ── Foto's van een soort die niet in een vaste lijst staat ───
  //
  // getAll() filtert op de vier aanzichten en getDaily() op de twee
  // dagelijkse plekken. De koelkast heeft per beeld een eigen soort
  // (koelkast_<id>), omdat er meerdere op één dag bij kunnen komen en de
  // sleutel datum+soort is. Zonder deze methode zijn die foto's wel
  // opgeslagen maar nergens meer op te halen.
  async getMetPrefix(prefix) {
    if (!prefix) return [];
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => resolve((req.result || [])
        .filter(p => typeof p.type === 'string' && p.type.startsWith(prefix))
        .sort((a, b) => b.date.localeCompare(a.date)));
      req.onerror = () => reject(req.error);
    });
  },

  // Eenmalige verhuizing van de foto's die als 'front' waren opgeslagen.
  //
  // Dat was mijn fout: de eerste versie van de 75-dagenkaart schreef type
  // 'front' in plaats van een eigen soort. Haar foto van dag 1 staat zo in
  // haar opslag, en die hoort niet verloren te gaan en niet tussen de
  // progressiesessies te blijven staan. Deze functie draait bij het
  // opstarten, doet niets als er niets te verhuizen is, en raakt de vier
  // aanzichten nooit aan.
  async migrateDailyPhotos() {
    const db = await openDB();
    const alle = await new Promise((res, rej) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => res(req.result || []);
      req.onerror = () => rej(req.error);
    });
    // DAILY_TYPES en niet DAILY_TYPE: anders wordt de tweede dagfoto ('dag2')
    // gezien als verkeerd opgeslagen en over de eerste heen geschreven — een
    // verhuizing die een foto wist in plaats van redt.
    const teVerhuizen = alle.filter(p =>
      p.type === 'front' || (p.source === 'challenge75' && !DAILY_TYPES.includes(p.type)));
    if (!teVerhuizen.length) return { moved: 0 };

    for (const p of teVerhuizen) {
      await new Promise(done => {
        const tx = db.transaction(STORE, 'readwrite');
        const st = tx.objectStore(STORE);
        st.put({ ...p, id: `${p.date}_${DAILY_TYPE}`, type: DAILY_TYPE });
        st.delete(p.id);
        tx.oncomplete = done;
        tx.onerror = done;
      });
      // Opnieuw uploaden onder het juiste pad; het oude pad blijft staan en
      // doet geen kwaad, maar dit zorgt dat een nieuw toestel hem terugvindt.
      try {
        await uploadToCloud(p.date, DAILY_TYPE, p.base64, p.mimeType, p.photoId);
      } catch { /* komt mee bij de volgende pushMissingToCloud */ }
    }
    return { moved: teVerhuizen.length };
  },

  async delete(date, type) {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(`${date}_${type}`);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    deleteFromCloud(date, type);
  },

  // Alles wat lokaal staat maar niet in de cloud, alsnog omhoog.
  // Dit is de tegenhanger van restoreFromCloud: die haalt op, deze brengt.
  // Draait bij het opstarten, zodat een foto die tijdens een slechte
  // verbinding is gemaakt niet op één toestel blijft hangen.
  async pushMissingToCloud() {
    const prefix = await userPrefix();
    if (!prefix) return { uploaded: 0, failed: 0, skipped: true };
    const db = await openDB();
    const all = await new Promise((res, rej) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => res(req.result || []);
      req.onerror = () => rej(req.error);
    });
    let uploaded = 0, failed = 0;
    for (const p of all) {
      if (p.cloudOk) continue;
      const r = await uploadToCloud(p.date, p.type, p.base64, p.mimeType || 'image/jpeg', p.photoId);
      if (r.ok) {
        uploaded++;
        await new Promise(res => {
          const tx = db.transaction(STORE, 'readwrite');
          tx.objectStore(STORE).put({ ...p, cloudOk: true, cloudPath: r.path,
            photoId: r.photoId || p.photoId });
          tx.oncomplete = res; tx.onerror = res;
        });
      } else if (!r.skipped) failed++;
    }
    return { uploaded, failed };
  },

  // Foto's op een oude padindeling overzetten naar de nieuwe.
  //
  // Niet-destructief: het oude bestand blijft staan. Wat hier gebeurt is een
  // kopie op het nieuwe pad, en pas als die aantoonbaar gelukt is verhuist de
  // verwijzing mee. Wie het oude bestand meteen zou weghalen, wist een foto
  // op grond van een upload die misschien niet is aangekomen.
  async migratePaths() {
    const prefix = await userPrefix();
    if (!prefix) return { migrated: 0, skipped: true };
    const db = await openDB();
    const all = await new Promise((res, rej) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => res(req.result || []); req.onerror = () => rej(req.error);
    });

    let migrated = 0, failed = 0;
    for (const p of all) {
      if (isNewLayout(p.cloudPath)) continue;
      if (!p.base64) continue;
      const r = await uploadToCloud(p.date, p.type, p.base64, p.mimeType || 'image/jpeg',
        p.photoId || null);
      if (!r.ok) { if (!r.skipped) failed++; continue; }
      await new Promise(done => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put({ ...p, cloudOk: true, cloudPath: r.path,
          photoId: r.photoId, legacyPath: p.cloudPath || null });
        tx.oncomplete = done; tx.onerror = done;
      });
      migrated++;
    }
    return { migrated, failed };
  },

  // Restore photos from cloud that are missing in IndexedDB
  //
  // ── Waarom deze functie nu vertelt wat hij doet ──────────────
  //
  // Zij meldde twee keer achter elkaar: "de foto's doen het nog niet."
  // Mijn eerste reparatie was een signaal ná het ophalen, want ik dacht
  // dat het een timingkwestie was. Dat was het niet — of niet alleen.
  //
  // Deze functie werd aangeroepen als `.catch(() => 0)`. Elke fout
  // verdween daarmee geruisloos: niet ingelogd, geen netwerk, een
  // storagebeleid dat de lijst weigert, een halverwege afgebroken
  // download — in alle gevallen zag zij een leeg scherm zonder uitleg, en
  // in alle gevallen was de enige conclusie die zij kon trekken "de app
  // doet het niet".
  //
  // Nu legt hij vast wat er gebeurde (gc_fotos_restore) en meldt hij elke
  // binnengehaalde dag apart, zodat het scherm kan bijwerken terwijl het
  // ophalen nog loopt. Dat tweede is geen luxe: haar opslag bevat ruim
  // 190 bestanden, en alles-of-niets aan het eind betekent op een telefoon
  // minuten zwart.
  //
  // onDag: wordt na elke datummap aangeroepen met het aantal tot nu toe.
  async restoreFromCloud({ onDag = null } = {}) {
    const status = (v) => {
      try {
        localStorage.setItem(STATUS_KEY, JSON.stringify(
          { tijd: new Date().toISOString(), ...v }));
      } catch { /* opslag vol of geblokkeerd: dan maar geen status */ }
    };
    try {
      const prefix = await userPrefix();
      if (!prefix) {
        // Dit is de meest waarschijnlijke oorzaak van een leeg
        // fotoscherm op een toestel waar zij niet opnieuw heeft
        // ingelogd, en juist die werd nooit gemeld.
        status({ fout: 'niet-ingelogd', opgehaald: 0 });
        return 0;
      }

      // Beide locaties, allebei helemaal.
      //
      // Hier zat een fout die pas zichtbaar werd toen ik in de echte opslag
      // keek: de lus stopte bij het eerste pad dat iets opleverde. Omdat er
      // onder {user_id}/progress altijd wel iets staat, werd de bucketroot
      // nooit meer bekeken — en daar staan haar eerste series nog, van 6 en
      // 25 juni, uit de tijd dat de paden nog geen gebruikers-id hadden.
      // Zes foto's die na een wipe niet terug zouden komen.
      const folders = [];
      // Een mislukte lijst en een lege lijst zijn niet hetzelfde. Zonder dit
      // onderscheid meldt een weggevallen netwerk "er staan geen foto's in
      // de cloud" — een gerust antwoord op een verkeerde vraag.
      let misluktelijsten = 0;
      for (const root of [prefix, '']) {
        const { data, error } = await supabase.storage.from(BUCKET).list(root, {
          limit: 500, sortBy: { column: 'name', order: 'desc' },
        }).catch(e => ({ data: null, error: e }));
        if (error) { misluktelijsten++; continue; }
        if (!data?.length) continue;
        for (const entry of data) {
          // Alleen datummappen (id === null); losse bestanden overslaan.
          if (entry.id) continue;
          // In de bucketroot staan ook de mappen van de ingelogde gebruiker
          // zelf; die zijn via het volledige pad al gezien.
          if (!root && !/^\d{4}-\d{2}-\d{2}$/.test(entry.name)) continue;
          folders.push({ root, name: entry.name });
        }
      }
      if (!folders.length) {
        status({ fout: misluktelijsten ? 'geen-verbinding' : 'geen-mappen',
          opgehaald: 0 });
        return 0;
      }

      // Nieuwste dag eerst. De kaarten bovenaan Lijn tonen "toen" en "nu";
      // "nu" is wat zij als eerste wil zien, en het ophalen van alles kan
      // minuten duren.
      folders.sort((a, b) => b.name.localeCompare(a.name));

      const db = await openDB();
      const existing = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).getAllKeys();
        req.onsuccess = () => resolve(new Set(req.result));
        req.onerror = () => reject(req.error);
      });

      let restored = 0;
      for (const folder of folders) {
        const folderPath = folder.root ? `${folder.root}/${folder.name}` : folder.name;
        const { data: entries } = await supabase.storage.from(BUCKET).list(folderPath);
        if (!entries) continue;

        // Binnen een datummap staat óf een bestand per aanzicht (de oude
        // indelingen), óf een map per aanzicht met daarin de bestanden (de
        // nieuwe). Beide kunnen naast elkaar bestaan zolang niet alles is
        // overgezet, dus we lopen ze allebei af.
        const targets = [];
        for (const entry of entries) {
          if (entry.id) {
            // Bestand direct in de datummap: {type}.{ext}
            targets.push({
              type: soortVan(entry.name.replace(/\.[^.]+$/, '')),
              path: `${folderPath}/${entry.name}`,
              photoId: null,
            });
          } else if (herkend(entry.name)) {
            // Map per aanzicht: {type}/{id}.{ext}. Bij meerdere bestanden
            // wint de nieuwste — het scherm toont er één per aanzicht.
            const { data: files } = await supabase.storage.from(BUCKET)
              .list(`${folderPath}/${entry.name}`, {
                limit: 100, sortBy: { column: 'created_at', order: 'desc' } });
            const newest = (files || []).find(f => f.id);
            if (!newest) continue;
            targets.push({
              // soortVan(): een map die 'front' heet, komt lokaal als
              // dagfoto binnen. Zie LEGACY_TYPES.
              type: soortVan(entry.name),
              path: `${folderPath}/${entry.name}/${newest.name}`,
              photoId: newest.name.replace(/\.[^.]+$/, ''),
            });
          }
        }

        for (const t of targets) {
          const key = `${folder.name}_${t.type}`;
          if (existing.has(key)) continue;

          const { data: blob } = await supabase.storage.from(BUCKET).download(t.path);
          if (!blob) continue;

          const base64 = await new Promise(res => {
            const reader = new FileReader();
            reader.onloadend = () => res(String(reader.result).split(',')[1]);
            reader.readAsDataURL(blob);
          });

          await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE, 'readwrite');
            tx.objectStore(STORE).put({
              id: key,
              photoId: t.photoId,
              date: folder.name,
              type: t.type,
              base64,
              mimeType: blob.type || 'image/jpeg',
              savedAt: new Date().toISOString(),
              // Van deze foto is bewezen dat hij in de cloud staat: hij komt
              // er net vandaan. Zo probeert pushMissingToCloud hem niet
              // meteen weer omhoog te duwen.
              cloudOk: true,
              cloudPath: t.path,
            });
            tx.oncomplete = resolve;
            tx.onerror = () => reject(tx.error);
          });
          existing.add(key);
          restored++;
        }
        // Na elke dag, niet pas aan het eind: zo vult het scherm zich
        // terwijl het ophalen doorloopt.
        if (restored) onDag?.(restored);
      }
      status({ fout: null, opgehaald: restored, mappen: folders.length });
      return restored;
    } catch (e) {
      // Niet meer stil. Wat hier misgaat is het verschil tussen "er zijn
      // geen foto's" en "ik kon er niet bij".
      console.warn('Foto restore mislukt:', e.message);
      status({ fout: e?.message || 'onbekend', opgehaald: 0 });
      return 0;
    }
  },
};

// ── Van een opgeslagen foto naar iets dat een <img> kan tonen ───
//
// WAT ER MIS WAS, EN WAAROM HET ZO LANG DUURDE
//
// In de opslag staat de base64 kaal: zonder het `data:image/jpeg;base64,`
// ervoor. Dat is een bewuste keuze — zo past er meer in IndexedDB en is
// het precies wat de cloud teruggeeft.
//
// Maar een <img src="/9j/4AAQSkZJRgABAQ..."> is geen afbeelding. De
// browser leest dat als een relatief pad, zoekt een bestand met die naam,
// vindt niets, en toont een leeg vakje. Geen foutmelding, geen rode kruis
// op de meeste telefoons: gewoon niets.
//
// De oudere schermen (DailyFeed, FotoVergelijk) bouwden die voorvoegsel-
// regel zelf, elk apart. Elke nieuwe kaart die ik erbij bouwde, deed dat
// niet — en toonde dus niets, op elk tabblad, met een opslag vol foto's.
//
// Mijn eigen browsertest keurde het goed omdat hij <img>-elementen telde
// en niet of er een plaatje in zat. Die test is nu aangepast: hij kijkt
// naar naturalWidth.
//
// Eén functie dus, en elk scherm gebruikt deze.
export function fotoUrl(foto) {
  if (!foto?.base64) return null;
  // Al een volledige data-URL (oudere records, of een foto die net van
  // een bestand komt): dan niet nog een keer ervoor plakken.
  if (foto.base64.startsWith('data:')) return foto.base64;
  return `data:${foto.mimeType || 'image/jpeg'};base64,${foto.base64}`;
}

// ── Wat er bij het laatste ophalen gebeurde ─────────────────────
//
// Het scherm leest dit om te kunnen zeggen waarom er niets staat. Zonder
// deze regel is "leeg" niet te onderscheiden van "mislukt", en dat is het
// verschil tussen een gerust hart en een kapotte app.
export function leesFotoStatus() {
  try { return JSON.parse(localStorage.getItem(STATUS_KEY) || 'null'); }
  catch { return null; }
}

export const FOTO_STATUS_UITLEG = {
  'niet-ingelogd': 'Je bent op dit toestel niet ingelogd, dus je foto’s '
    + 'konden niet worden opgehaald. Ze staan veilig in de cloud.',
  'geen-mappen': 'In de cloud staan geen fotomappen voor dit account.',
  'geen-verbinding': 'Je foto’s konden niet worden opgehaald: geen '
    + 'verbinding met de opslag. Ze staan er nog; probeer het straks opnieuw.',
};
