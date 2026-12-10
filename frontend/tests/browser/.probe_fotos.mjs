import { chromium } from 'playwright';
const BASE='http://127.0.0.1:4173/griette-coach/';
const auth=JSON.stringify({access_token:'t',refresh_token:'t',token_type:'bearer',expires_in:999999,expires_at:Math.floor(Date.now()/1000)+999999,user:{id:'00000000-0000-0000-0000-000000000001',email:'t@t.nl',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}}});
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const page=await b.newPage({viewport:{width:390,height:844}});
const errors=[];page.on('pageerror',e=>errors.push(String(e)));
page.on('console',m=>{ if(m.type()==='error'||/foto|photo/i.test(m.text())) console.log('  [console]',m.text().slice(0,160)); });
await page.route('**/*supabase.co/**',r=>r.abort());
await page.addInitScript((a)=>{localStorage.setItem('gc_onboarding_done','1');localStorage.setItem('gc_auth_session',a);localStorage.setItem('gc_tp_import','1');},auth);
await page.goto(BASE,{waitUntil:'networkidle'});await page.waitForTimeout(1500);
// Twee fotomomenten in IndexedDB zetten, met de echte sleutelvorm {datum}_{type}
const gezet = await page.evaluate(async () => {
  const PIX='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';
  const db = await new Promise((res,rej)=>{const r=indexedDB.open('gc_photos');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);r.onupgradeneeded=()=>{};});
  const namen=[...db.objectStoreNames];
  if(!namen.length) return {fout:'geen objectStore', namen};
  const store=namen[0];
  for (const [datum,type] of [['2026-06-01','voor'],['2026-11-02','voor']]) {
    await new Promise((res,rej)=>{const tx=db.transaction(store,'readwrite');
      tx.objectStore(store).put({id:`${datum}_${type}`,photoId:`p_${datum}`,date:datum,type,base64:PIX,mimeType:'image/png',savedAt:new Date().toISOString()});
      tx.oncomplete=res;tx.onerror=()=>rej(tx.error);});
  }
  return {store, namen};
});
console.log('  gezet:', JSON.stringify(gezet));
await page.reload({waitUntil:'networkidle'});await page.waitForTimeout(2000);
const klik=async t=>page.evaluate(x=>{const re=new RegExp(`^${x}$`,'i');const el=[...document.querySelectorAll('button,a,div,span')].find(e=>re.test(e.textContent.trim())&&e.offsetHeight>0);el?.click();return !!el;},t);
await klik('Lijn'); await page.waitForTimeout(1800);
const uit = await page.evaluate(() => ({
  streefbeeld: !!document.querySelector('[data-streefbeeld]'),
  fotokaart: !!document.querySelector('[data-paneel-fotos]'),
  imgs: [...document.querySelectorAll('[data-paneel-fotos] img, [data-streefbeeld] img')]
    .map(i => ({ src: (i.src||'').slice(0,40), w: i.naturalWidth, h: i.naturalHeight })),
}));
console.log('  ', JSON.stringify(uit));
console.log('  JS-fouten:', errors.join(' | ') || 'geen');
await b.close();
