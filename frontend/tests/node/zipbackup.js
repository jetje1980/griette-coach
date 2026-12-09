// Een backup die niet opengaat is erger dan geen backup.
//
// Deze suite schrijft een zip met de eigen schrijver en laat hem daarna
// door een onafhankelijk programma openen (`unzip`), zodat er niet
// alleen getoetst wordt of mijn eigen code zichzelf kan lezen. Dat is de
// hele reden dat dit bestand bestaat: een zelfgeschreven archiefformaat
// dat alleen door zichzelf gelezen wordt, is geen archiefformaat.

import './_storage-stub.js';
import { execFileSync } from 'child_process';
import { writeFileSync, mkdtempSync, readFileSync, existsSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { maakZip, crc32 } from '../../src/zip.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 220)}` : ''}`); }
};
const S = t => console.log(`\n── ${t} ──`);

console.log('\n████ De backup-zip ████');

S('1 · CRC32 klopt met de bekende waarden');
{
  const enc = new TextEncoder();
  // De standaardcontrolewaarde voor CRC-32: "123456789" → 0xCBF43926.
  ok('"123456789" geeft 0xCBF43926', crc32(enc.encode('123456789')) === 0xCBF43926,
    crc32(enc.encode('123456789')).toString(16));
  ok('een lege invoer geeft 0', crc32(new Uint8Array(0)) === 0, '');
}

S('2 · Een echt programma kan het bestand openen');
{
  const dir = mkdtempSync(join(tmpdir(), 'zip-'));
  const pad = join(dir, 'test.zip');

  // Inhoud die lijkt op de echte export: tekst, een map, en binaire data
  // die toevallig op een zip-handtekening lijkt.
  const binair = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 1, 2, 255, 128, 64]);
  const blob = maakZip([
    { naam: 'LEESMIJ.md', data: '# Backup\n\nMet accenten: één, café, ëé.\n' },
    { naam: 'data/dagboeken.json', data: JSON.stringify({ '2026-12-09': { hr_rest: 62 } }) },
    { naam: 'fotos/2026-08-20/zij.jpg', data: binair },
  ]);

  const bytes = Buffer.from(new Uint8Array(await blob.arrayBuffer()));
  writeFileSync(pad, bytes);
  ok('er komt een blob uit met inhoud', bytes.length > 100, `${bytes.length} bytes`);

  let lijst = '';
  let unzipBestaat = true;
  try {
    lijst = execFileSync('unzip', ['-l', pad], { encoding: 'utf8' });
  } catch (e) {
    if (/ENOENT/.test(String(e))) unzipBestaat = false;
    else { lijst = `FOUT: ${e}`; }
  }

  if (!unzipBestaat) {
    console.log('      unzip ontbreekt op deze machine — de echtheidstoets wordt overgeslagen');
  } else {
    ok('unzip leest het archief zonder klacht', /3 files/.test(lijst), lijst.slice(0, 200));
    ok('de mappenstructuur blijft staan',
      /fotos\/2026-08-20\/zij\.jpg/.test(lijst), lijst.slice(0, 300));

    // En daadwerkelijk uitpakken: een lijst tonen is makkelijker dan de
    // bytes goed krijgen.
    execFileSync('unzip', ['-q', '-o', pad, '-d', join(dir, 'uit')]);
    const md = join(dir, 'uit', 'LEESMIJ.md');
    const jpg = join(dir, 'uit', 'fotos', '2026-08-20', 'zij.jpg');
    ok('het tekstbestand komt er heel uit',
      existsSync(md) && readFileSync(md, 'utf8').includes('één, café, ëé'),
      existsSync(md) ? readFileSync(md, 'utf8').slice(0, 80) : 'ontbreekt');
    ok('en de binaire bytes zijn byte voor byte gelijk',
      existsSync(jpg) && Buffer.compare(readFileSync(jpg), Buffer.from(binair)) === 0,
      existsSync(jpg) ? [...readFileSync(jpg)].join(',') : 'ontbreekt');
  }
}

S('3 · Een lege export levert een geldig leeg archief');
{
  const blob = maakZip([]);
  const bytes = Buffer.from(new Uint8Array(await blob.arrayBuffer()));
  // Alleen het eindrecord: 22 bytes.
  ok('precies het eindrecord, 22 bytes', bytes.length === 22, `${bytes.length} bytes`);
  ok('met de juiste handtekening', bytes.readUInt32LE(0) === 0x06054b50,
    bytes.readUInt32LE(0).toString(16));
}

console.log(`\n${'█'.repeat(52)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(52)}`);
process.exit(fail ? 1 : 0);
