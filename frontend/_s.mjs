import { chromium } from 'playwright';
import { readFileSync } from 'fs';
const RACE='2026-12-12';
const seed = {
  gc_onboarding_done:'1',
  gc_race_goals: JSON.stringify([{id:'ameland',name:'Ameland Adventure Run 5 km',distanceKm:5,targetTimeSec:2100,date:RACE,type:'TARGET',priority:1,enabled:true,terrain:'trail'}]),
  gc_workouts: readFileSync('/tmp/claude-0/s/001032138667/scratchpad/w.json','utf8'),
  gc_hr_settings: JSON.stringify({easyLow:106,easyHigh:150,walkTrigger:150,resumeBelow:105,recoveryHR:null,rpeEasy:4,rpeThreshold:6}),
  gc_agenda: JSON.stringify([{date:'2026-12-10',tijd:'13:00',wat:'Massage',soort:'massage'}]),
  gc_auth_session: JSON.stringify({access_token:'t',refresh_token:'t',token_type:'bearer',expires_in:999999,expires_at:Math.floor(Date.now()/1000)+999999,user:{id:'00000000-0000-0000-0000-000000000001',email:'t@t.nl',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}}}),
};
const b = await chromium.launch({ executablePath:'/opt/pw-browsers/chromium', args:['--no-sandbox'] });
const page = await b.newPage({ viewport:{width:430,height:1000}, deviceScaleFactor:2 });
const errors=[]; page.on('pageerror', e=>errors.push(String(e)));
await page.route('**/*supabase.co/**', r => r.abort());
await page.addInitScript(([d])=>{for(const[k,v]of Object.entries(d))localStorage.setItem(k,v);},[seed]);
await page.goto('http://127.0.0.1:4173/griette-coach/',{waitUntil:'networkidle'});
await page.waitForTimeout(2000);
await page.evaluate(()=>{const re=/^Ameland$/i;for(const el of document.querySelectorAll('button,[role=tab],div,span')){if(re.test((el.textContent||'').trim())){el.click();return;}}});
await page.waitForTimeout(1800);
await page.evaluate(()=>{for(const el of document.querySelectorAll('*')){const t=el.textContent||'';if(/Online opslaan mislukt/.test(t)&&t.length<140){el.style.visibility='hidden';break;}}});
const card = page.locator('[data-racedag]').first();
await card.scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
await card.screenshot({ path:'/tmp/claude-0/s/001032138667/scratchpad/kaart2.png' });
console.log('fouten:', errors.slice(0,2));
await b.close();
