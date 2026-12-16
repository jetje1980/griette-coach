import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'fs';
const store = JSON.parse(readFileSync('/tmp/claude-0/s/001032138667/scratchpad/store.json','utf8'));
const seed = { ...store,
  gc_onboarding_done:'1',
  gc_auth_session: JSON.stringify({access_token:'t',refresh_token:'t',token_type:'bearer',expires_in:999999,expires_at:Math.floor(Date.now()/1000)+999999,user:{id:'00000000-0000-0000-0000-000000000001',email:'t@t.nl',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}}}),
};
const TABS = ['Vandaag','Ameland','Week','Lichaam','Leven','Progressie','Coach'];
const b = await chromium.launch({ executablePath:'/opt/pw-browsers/chromium', args:['--no-sandbox'] });
const page = await b.newPage({ viewport:{width:430,height:1200}, deviceScaleFactor:1 });
const errors=[]; page.on('pageerror', e=>errors.push(String(e)));
await page.route('**/*supabase.co/**', r => r.abort());
await page.addInitScript(([d])=>{for(const[k,v]of Object.entries(d))localStorage.setItem(k,v);},[seed]);
await page.goto('http://127.0.0.1:4173/griette-coach/',{waitUntil:'networkidle'});
await page.waitForTimeout(2500);

// patronen die dezelfde vraag beantwoorden
const PAT = {
  tijd:    /\b(\d{1,2}):([0-5]\d)(?!\/)(?!\s*\/km)\b/g,
  tempo:   /\b(\d{1,2}):([0-5]\d)\s*\/\s*km/g,
  hartslag:/\bhartslag\s+(\d{2,3})\b|\balarm op (\d{2,3})\b|\bhr\s*(\d{2,3})\b/gi,
};
const uit = {};
for (const t of TABS) {
  const ok = await page.evaluate(x => {
    const re = new RegExp(`^${x}$`, 'i');
    for (const el of document.querySelectorAll('button,[role=tab],div,span')) {
      if (re.test((el.textContent||'').trim())) { el.click(); return true; }
    }
    return false;
  }, t);
  if (!ok) { uit[t] = { fout: 'tab niet gevonden' }; continue; }
  await page.waitForTimeout(1600);
  const tekst = (await page.evaluate(() => document.body.innerText)).replace(/ /g,' ');
  uit[t] = { tekst };
}
writeFileSync('/tmp/claude-0/s/001032138667/scratchpad/audit.json', JSON.stringify(uit,null,1));
console.log('fouten:', errors.slice(0,3));
for (const [t,v] of Object.entries(uit)) console.log(t, v.fout || `${v.tekst.length} tekens`);
await b.close();
