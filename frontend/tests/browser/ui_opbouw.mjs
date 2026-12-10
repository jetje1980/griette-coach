// Van het scherm afgelezen: krijgt zij een sessie die bij haar niveau past,
// en groeit er in de taperweek niets meer? Haar situatie: alles goed
// verdragen, ritme 3-4 dagen, blokken van vijf minuten bewezen.
//
// ── Wat hier veranderde bij de herinrichting ────────────────────
//
// Deze test las eerst drie vakken van het Progressie-tabblad:
// [data-volgende-loop] (de vorm), [data-as] (waaraan je nu bouwt) en
// [data-rijpheid] ("de stap is verdiend, 2 van 2"). Die vakken zaten in
// RunForecastPanel en RunDashboard, en die zijn weg.
//
// Dat was een keuze, niet een ongeluk. Die drie vakken waren precies de
// dubbeling waar zij over klaagde: ze gaven een eigen antwoord op "welke
// training vandaag" naast het Vandaag-scherm en naast het raceplan, en
// ze konden het oneens zijn. Eén vraag, één rol, één antwoord — dus
// bestaat er nu één plek waar een sessie staat: de dagkaart.
//
// Wat daarmee wél verdween en niet terugkwam:
//
//   • de as waaraan je bouwt, in woorden ("langere blokken", "x% van je
//     doelduur"). Het niveau staat er nog als getal, de as niet meer als
//     zin. Komt er een plek waar dat hoort, dan hoort het op Lijn.
//   • de rijpheidsteller ("2 van 2 goed verdragen, de stap is verdiend").
//     Dat de stap verdiend is, blijkt nu alleen uit het feit dát het
//     niveau omhoog gaat.
//
// Wat deze test nog wél afdwingt, en dat is de kern: de sessie die zij
// te zien krijgt staat niet ónder haar bewezen niveau, en in de week
// voor een race staat er niets zwaarders dan ze al kan.
import { chromium } from 'playwright';
const BASE='http://127.0.0.1:4173/griette-coach/';
let pass=0,fail=0;
const ok=(n,c,e='')=>{if(c){pass++;console.log(`  ✓ ${n}`);}else{fail++;console.log(`  ✗ ${n}${e?' — '+String(e).slice(0,300):''}`);}};
const NL = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam',
  year: 'numeric', month: '2-digit', day: '2-digit' });
// Dezelfde kalenderdag als de app: die rekent alles in Europe/Amsterdam.
// toISOString() geeft de UTC-datum en dat is 's avonds al de vorige dag —
// precies de fout waarvoor datetime.js bestaat, en die ik hier zelf maakte.
const TODAY = NL.format(new Date());
const addDays=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return x.toISOString().slice(0,10);};
function sessie(date,runMin,walkMin,reps){const laps=[];const hr=130,p=8.2;
for(let i=0;i<reps;i++){laps.push({distance:(runMin/p)*1000,moving_time:runMin*60,average_heartrate:hr,average_cadence:80});
if(i<reps-1)laps.push({distance:(walkMin/11.5)*1000,moving_time:walkMin*60,average_heartrate:hr-20,average_cadence:54});}
const km=laps.reduce((s,l)=>s+l.distance,0)/1000,min=laps.reduce((s,l)=>s+l.moving_time,0)/60;
return{id:`w_${date}`,date,activityType:'run',source:'strava',distance:+km.toFixed(2),duration:Math.round(min),averageHR:hr,laps,confirmedByUser:true};}
const runs=[];for(let i=9;i>=0;i--)runs.push(sessie(addDays(TODAY,-(i*3+1)),5,2,4));
// Een eigen racedoel, ver genoeg weg om buiten de taper te vallen maar
// binnen de 42 dagen waarop het Race-tabblad verschijnt. Staat de race
// verder weg, dan is er geen Race-tabblad en valt er niets af te lezen;
// staat hij dichterbij, dan is de fase TAPER en groeit er terecht niets.
// De taperfase heeft zijn eigen deel hieronder.
const RACE = addDays(TODAY, 30);
const s={gc_onboarding_done:'1',gc_workouts:JSON.stringify([...runs].reverse()),
gc_race_goals:JSON.stringify([{id:'test10k',name:'Testrace 10 km',distanceKm:10,
  targetTimeSec:65*60,date:RACE,type:'TARGET',priority:1,enabled:true,terrain:'road'}]),
gc_cycle_start:addDays(TODAY,-6),
gc_hr_settings:JSON.stringify({easyLow:129,easyHigh:132,released:154,vt1:132,vt2:156}),
gc_auth_session:JSON.stringify({access_token:'t',refresh_token:'t',token_type:'bearer',expires_in:999999,expires_at:Math.floor(Date.now()/1000)+999999,user:{id:'00000000-0000-0000-0000-000000000001',email:'t@t.nl',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}}})};
for(let i=0;i<80;i++){const d=addDays(TODAY,-i);const log={date:d,energy:2,sleep_quality:2,sleep_hours:7.5,steps:8000,
headache_severity:0,recovery_check:'good',training_recovery:0,muscle_type:'none'};
if(runs.some(r=>r.date===d))log.run_done=true; s[`gc_log_${d}`]=JSON.stringify(log);}
const browser=await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
const page=await browser.newPage({viewport:{width:390,height:844}});
const errors=[];page.on('pageerror',e=>errors.push(String(e)));
await page.route('**/*supabase.co/**',r=>r.abort());
await page.addInitScript(([d])=>{for(const[k,v]of Object.entries(d))localStorage.setItem(k,v);},[s]);
console.log('\n████ Opbouw op het scherm ████\n');
await page.goto(BASE,{waitUntil:'networkidle'});await page.waitForTimeout(1600);
const klik=async t=>page.evaluate(x=>{const re=new RegExp(`^${x}$`,'i');
const el=[...document.querySelectorAll('button,a,div,span')].find(e=>re.test(e.textContent.trim())&&e.offsetHeight>0);el?.click();return !!el;},t);

// Alle dagkaarten van het raceplan, met hun soort en hun tekst. De vorm
// van de sessie staat in de kop van de kaart, dus hij is leesbaar zonder
// de kaart open te klikken.
const dagkaarten = () => page.evaluate(() =>
  [...document.querySelectorAll('[data-dag]')].map(e => ({
    datum: e.getAttribute('data-dag'),
    soort: e.getAttribute('data-dag-soort'),
    tekst: e.textContent.replace(/\s+/g, ' ').trim(),
  })));
// De eerste loopdag die vooruit ligt: dát is de sessie die zij als
// volgende te zien krijgt.
const eersteLoop = (kaarten) => kaarten.find(k => k.soort === 'run' && k.datum >= TODAY) || null;
// "8 min lopen / 2 min wandelen × 3" → 8. Ook "3 × 3 min op 8:12/km".
const blokMinuten = (t) => {
  const a = /(\d+(?:,\d+)?) min lopen/.exec(t);
  if (a) return parseFloat(a[1].replace(',', '.'));
  const b = /\d+ × (\d+(?:,\d+)?) min/.exec(t);
  if (b) return parseFloat(b[1].replace(',', '.'));
  const c = /(\d+(?:,\d+)?) min doorlopend/.exec(t);
  return c ? parseFloat(c[1].replace(',', '.')) : null;
};

ok('het Race-tabblad staat er bij een race binnen zes weken', await klik('Race'));
await page.waitForTimeout(1500);
const kaarten = await dagkaarten();
const loop = eersteLoop(kaarten);
console.log(`  kaarten  : ${kaarten.length}`);
console.log(`  sessie   : ${loop ? `${loop.datum} — ${loop.tekst.slice(0, 120)}` : null}`);

ok('er staat een plan met dagkaarten', kaarten.length >= 7, String(kaarten.length));
ok('er staat een sessie op de eerste loopdag', !!loop, JSON.stringify(loop));
const blok = loop ? blokMinuten(loop.tekst) : null;
console.log(`  blok     : ${blok} min`);
ok('met blokken van minstens zes minuten', blok != null && blok >= 6, `${blok} — ${loop?.tekst?.slice(0,120)}`);
ok('en een ruime wandelpauze (geen 1 min)', !/\/ 1 min wandelen/.test(loop?.tekst || ''), loop?.tekst?.slice(0,120));

// Open de kaart: daar staat het niveau, en dat is wat er van de
// rijpheidsteller over is. Niveau 0 zou betekenen dat de app haar tien
// goed verdragen sessies niet meeweegt.
await page.evaluate((d) => {
  const kaart = document.querySelector(`[data-dag="${d}"]`);
  kaart?.firstElementChild?.click();
}, loop?.datum || TODAY);
await page.waitForTimeout(500);
const open = await page.evaluate((d) =>
  (document.querySelector(`[data-dag="${d}"]`)?.textContent || '').replace(/\s+/g, ' '),
  loop?.datum || TODAY);
const niveau = /niveau (\d+)/.exec(open);
console.log(`  niveau   : ${niveau ? niveau[1] : null}`);
ok('de kaart noemt het niveau van de sessie', !!niveau, open.slice(0, 200));
ok('en dat niveau is niet nul', niveau && Number(niveau[1]) > 0, niveau?.[1]);
ok('met een tempo- of hartslaggrens erbij', /Hartslag:|Tempo:/.test(open), open.slice(0, 300));

// ── Taperweek: minder van wat ze al doet, niet iets zwaarders ──
// Deze vormen stonden op niveau 0 ("op elk niveau bruikbaar") en kwamen
// daardoor voor iedereen in aanmerking — ook "25 min doorlopend" voor
// iemand met blokken van vijf minuten, in de week voor een race.
// Een tweede init-script, want bij een reload loopt het eerste opnieuw en
// zet het de oude race terug. Later toegevoegde scripts draaien later, dus
// deze wint.
await page.addInitScript((race) => {
  localStorage.setItem('gc_race_goals', JSON.stringify([{ id: 'soon', name: 'Race bijna',
    distanceKm: 10, targetTimeSec: 65 * 60, date: race, type: 'TARGET', priority: 1,
    enabled: true, terrain: 'road' }]));
}, addDays(TODAY, 5));
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
await klik('Race');await page.waitForTimeout(1500);
const taper = (await dagkaarten()).filter(k => k.datum >= TODAY);
const taperLopen = taper.filter(k => k.soort === 'run' || k.soort === 'losmaken');
for (const k of taperLopen) console.log(`  taper    : ${k.datum} ${k.soort} — ${k.tekst.slice(40, 150)}`);
ok('in de taper staan loopdagen', taperLopen.length >= 1, String(taperLopen.length));
ok('en geen enkele is langer doorlopend dan ze kan',
  taperLopen.every(k => !/\b(1[0-9]|2[0-9]|[3-9][0-9]) min doorlopend/.test(k.tekst)),
  taperLopen.map(k => k.tekst.slice(0, 80)).join(' | '));
ok('de dag voor de race is losmaken, geen training',
  taper.some(k => k.soort === 'losmaken'),
  taper.map(k => `${k.datum}:${k.soort}`).join(' '));
ok('en op de racedag staat de race zelf',
  taper.some(k => k.soort === 'race'),
  taper.map(k => `${k.datum}:${k.soort}`).join(' '));

ok('geen JS-fout', errors.length===0, errors.join(' | '));
await browser.close();
console.log(`\n${'█'.repeat(54)}\n  ${pass} geslaagd, ${fail} mislukt\n${'█'.repeat(54)}`);
process.exit(fail?1:0);
