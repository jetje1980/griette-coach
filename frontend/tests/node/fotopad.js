// Herkent de app een koelkastfoto als nieuwe indeling?
//
// migratePaths() zet foto's van een oud pad over naar het nieuwe en slaat
// alles over wat al nieuw is. Koelkastfoto's heten koelkast_<id> en
// stonden niet in de lijst met soorten, dus werden ze bij elke start
// opnieuw geüpload — in de logboeken van 16 en 17 december ruim dertig
// keer per foto. Deze toets legt vast dat ze herkend worden, en dat een
// echt oud pad nog steeds als oud geldt.
import './_storage-stub.js';
import { isNewLayout } from '../../src/photoStore.js';

let pass = 0, fail = 0;
const ok = (n, c, e = '') => {
  if (c) { pass++; console.log(`  ✓ ${n}`); }
  else { fail++; console.log(`  ✗ ${n}${e ? ` — ${String(e).slice(0, 240)}` : ''}`); }
};
const U = '00000000-0000-0000-0000-000000000001';

const koelkast = `${U}/progress/2026-12-16/koelkast_mxqhy4ad/p_mxqhy4ai_0xhft.jpg`;
ok('een koelkastfoto op het nieuwe pad geldt als nieuw', isNewLayout(koelkast), koelkast);

const zij = `${U}/progress/2026-08-20/zij/p_mxqtjo79_hi5vd.jpg`;
ok('een gewone soort op het nieuwe pad geldt als nieuw', isNewLayout(zij), zij);

const oud = `${U}/progress/2026-08-20/zij.jpg`;
ok('de vorige indeling (soort als bestandsnaam) geldt als oud', !isNewLayout(oud), oud);

const onbekend = `${U}/progress/2026-08-20/vakantie/p_x.jpg`;
ok('een onbekende soort wordt niet stilletjes als nieuw gezien', !isNewLayout(onbekend), onbekend);

ok('geen pad is geen nieuw pad', !isNewLayout(null) && !isNewLayout(''), 'null of leeg gaf true');

console.log(`\n${pass} geslaagd, ${fail} mislukt`);
process.exit(fail ? 1 : 0);
