// ── Een minimale zip-schrijver ──────────────────────────────────
//
// Nodig omdat een backup uit één bestand moet bestaan: tweehonderd losse
// downloads is geen backup maar een middag werk. Een bibliotheek erbij
// halen hoeft niet: haar foto's zijn jpeg en dus al gecomprimeerd, en
// voor de json-bestanden is de winst de afhankelijkheid niet waard.
//
// Dus: zip zonder compressie (methode 0, "stored"). Dat is een geldig
// zip-bestand dat elk besturingssysteem opent.

function crc32Tabel() {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
}
const TABEL = crc32Tabel();

export function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = TABEL[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

// Datum en tijd in het formaat dat zip uit 1989 gebruikt. Zonder dit
// krijgt elk bestand 1 januari 1980 en is de volgorde in een
// bestandsbeheerder willekeurig.
function dosTijd(d) {
  const tijd = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5)
    | ((Math.floor(d.getSeconds() / 2)) & 31);
  const datum = (((d.getFullYear() - 1980) & 127) << 9) | (((d.getMonth() + 1) & 15) << 5)
    | (d.getDate() & 31);
  return { tijd, datum };
}

const enc = new TextEncoder();

export function maakZip(bestanden) {
  const delen = [];
  const centraal = [];
  let offset = 0;

  for (const b of bestanden) {
    const naam = enc.encode(b.naam);
    const data = b.data instanceof Uint8Array ? b.data : enc.encode(String(b.data));
    const som = crc32(data);
    const { tijd, datum } = dosTijd(b.datum instanceof Date ? b.datum : new Date());

    const lokaal = new DataView(new ArrayBuffer(30));
    lokaal.setUint32(0, 0x04034b50, true);   // handtekening
    lokaal.setUint16(4, 20, true);           // versie
    lokaal.setUint16(6, 0x0800, true);       // vlag: naam is utf-8
    lokaal.setUint16(8, 0, true);            // methode 0 = opslaan
    lokaal.setUint16(10, tijd, true);
    lokaal.setUint16(12, datum, true);
    lokaal.setUint32(14, som, true);
    lokaal.setUint32(18, data.length, true);
    lokaal.setUint32(22, data.length, true);
    lokaal.setUint16(26, naam.length, true);
    lokaal.setUint16(28, 0, true);
    delen.push(new Uint8Array(lokaal.buffer), naam, data);

    const kop = new DataView(new ArrayBuffer(46));
    kop.setUint32(0, 0x02014b50, true);
    kop.setUint16(4, 20, true);
    kop.setUint16(6, 20, true);
    kop.setUint16(8, 0x0800, true);
    kop.setUint16(10, 0, true);
    kop.setUint16(12, tijd, true);
    kop.setUint16(14, datum, true);
    kop.setUint32(16, som, true);
    kop.setUint32(20, data.length, true);
    kop.setUint32(24, data.length, true);
    kop.setUint16(28, naam.length, true);
    kop.setUint16(30, 0, true);
    kop.setUint16(32, 0, true);
    kop.setUint16(34, 0, true);
    kop.setUint16(36, 0, true);
    kop.setUint32(38, 0, true);
    kop.setUint32(42, offset, true);
    centraal.push(new Uint8Array(kop.buffer), naam);

    offset += 30 + naam.length + data.length;
  }

  const centraalLengte = centraal.reduce((a, d) => a + d.length, 0);
  const eind = new DataView(new ArrayBuffer(22));
  eind.setUint32(0, 0x06054b50, true);
  eind.setUint16(8, bestanden.length, true);
  eind.setUint16(10, bestanden.length, true);
  eind.setUint32(12, centraalLengte, true);
  eind.setUint32(16, offset, true);

  return new Blob([...delen, ...centraal, new Uint8Array(eind.buffer)],
    { type: 'application/zip' });
}
