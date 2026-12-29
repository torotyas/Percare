/* © 2026 凱波工作室 Kaibo Studio
   1.1.0 虛構範例毛孩「範例・豆豆」。不含真實飼主或真實病歷。 */
(function(root){
const PC=(root&&root.PC)||{}; const DB=PC.DB||{}; const S=PC.S||{pets:[]}; const save=PC.save;
const DEMO_ID='demo-doudou';
const DEMO_SET='doudou-v2';
const DEMO_NAME='範例・豆豆';

function dstr(d){ if(PC.dstr) return PC.dstr(d); const x=d instanceof Date?d:new Date(d); const n=v=>String(v).padStart(2,'0'); return x.getFullYear()+'-'+n(x.getMonth()+1)+'-'+n(x.getDate()); }
function daysAgo(n, from){ const d=from?new Date(from):new Date(); d.setHours(12,0,0,0); d.setDate(d.getDate()-n); return d; }
function iso(d){ return new Date(d).toISOString(); }

function build(now){
  const today=now?new Date(now):new Date();
  today.setHours(12,0,0,0);
  const birthday=new Date(today); birthday.setFullYear(birthday.getFullYear()-12); birthday.setMonth(birthday.getMonth()-2);
  const pet={
    id:DEMO_ID, name:DEMO_NAME, species:'dog', breed:'貴賓', sex:'公',
    birthday:dstr(birthday), chip:'', notes:'此為虛構範例資料，僅供體驗與示範。',
    attributes:{neutered:'已結紮', size:'小型', coat:'杏色'}, photoFileId:null,
    careItems:[{id:'c:散步',name:'散步',every:1,daily:true},{id:'c:刷牙',name:'刷牙',every:1,daily:true}],
    templateVersion:1, isDemo:true, demoSet:DEMO_SET
  };
  const checkins=[], carelogs=[];
  for(let i=29;i>=0;i--){
    const day=daysAgo(i, today);
    const t=(29-i)/29; // 0 = oldest, 1 = newest
    const noise=((i*17)%7-3)*0.02;
    const weight=Math.round((5.9-0.3*t+noise)*100)/100;
    const appetite = (i<=6 && (i===1||i===3))?1:2;
    const stool = (i<=6 && (i===0||i===2||i===5))?'偏軟':'正常';
    const activity = (i<=6 && (i===1||i===4))?1:2;
    const vomit = (i===2);
    const note = vomit?'早上吐了一次黃水（範例）': (stool==='偏軟'?'排便偏軟（範例）':'');
    checkins.push({id:'demo-ck-'+i, petId:DEMO_ID, at:iso(day), metrics:{weight,appetite,water:2,stool,activity,vomit:vomit||undefined,cough:false}, note, isDemo:true, demoSet:DEMO_SET, source:'demo'});
    if(i%1===0) carelogs.push({id:'demo-walk-'+i, petId:DEMO_ID, itemId:'c:散步', name:'散步', at:iso(day), note:'', isDemo:true, demoSet:DEMO_SET});
    if(i%2===0) carelogs.push({id:'demo-brush-'+i, petId:DEMO_ID, itemId:'c:刷牙', name:'刷牙', at:iso(day), note:'', isDemo:true, demoSet:DEMO_SET});
  }
  const records=[
    {id:'demo-vac-rabies', petId:DEMO_ID, kind:'vaccine', title:'狂犬病', date:dstr(daysAgo(270,today)), nextDate:dstr(daysAgo(-90,today)), clinic:'', notes:'範例', isDemo:true, demoSet:DEMO_SET},
    {id:'demo-vac-multi', petId:DEMO_ID, kind:'vaccine', title:'多合一', date:dstr(daysAgo(270,today)), nextDate:dstr(daysAgo(-80,today)), clinic:'', notes:'範例', isDemo:true, demoSet:DEMO_SET},
    {id:'demo-cond-1', petId:DEMO_ID, kind:'condition', title:'心臟雜音（範例）', date:dstr(daysAgo(400,today)), status:'長期控制', notes:'虛構示範用', isDemo:true, demoSet:DEMO_SET},
    {id:'demo-al-1', petId:DEMO_ID, kind:'allergy', title:'雞肉', reaction:'皮膚癢（範例）', severity:'輕微', date:dstr(daysAgo(500,today)), notes:'', isDemo:true, demoSet:DEMO_SET},
    {id:'demo-visit-1', petId:DEMO_ID, kind:'visit', title:'年度健康檢查（範例）', date:dstr(daysAgo(210,today)), clinic:'', vetSays:'', amount:'', notes:'虛構示範', isDemo:true, demoSet:DEMO_SET},
    {id:'demo-diet-1', petId:DEMO_ID, kind:'diet', title:'高齡犬飼料（範例）', date:dstr(daysAgo(40,today)), notes:'虛構示範用日常飲食，每日約 80 克', isDemo:true, demoSet:DEMO_SET},
    {id:'demo-med-1', petId:DEMO_ID, kind:'medication', title:'心臟用藥（範例）', date:dstr(daysAgo(30,today)), notes:'虛構示範，非真實處方', isDemo:true, demoSet:DEMO_SET}
  ];
  const reminders=[
    {id:'demo-rem-hw', petId:DEMO_ID, type:'heartworm', title:'心絲蟲預防（範例）', date:dstr(new Date(today.getFullYear(), today.getMonth(), Math.min(28,today.getDate()+3))), every:'1', unit:'month', lastNotified:null, isDemo:true, demoSet:DEMO_SET, source:'demo'},
    {id:'demo-rem-dew', petId:DEMO_ID, type:'deworm', title:'體內外驅蟲（範例）', date:dstr(daysAgo(-14,today)), every:'3', unit:'month', lastNotified:null, isDemo:true, demoSet:DEMO_SET, source:'demo'},
    {id:'demo-rem-chk', petId:DEMO_ID, type:'checkup', title:'健康檢查（範例）', date:dstr(daysAgo(-45,today)), every:'12', unit:'month', lastNotified:null, isDemo:true, demoSet:DEMO_SET, source:'demo'}
  ];
  const actions=[{id:'demo-act-dew', kind:'reminder_done', petId:DEMO_ID, title:'範例・豆豆：驅蟲', dueDate:dstr(daysAgo(100,today)), at:iso(daysAgo(100,today)), isDemo:true, demoSet:DEMO_SET}];
  return {pet, checkins, records, reminders, carelogs, actions};
}

function isDemoRow(r){ return !!(r&&(r.isDemo||r.demoSet===DEMO_SET||r.id===DEMO_ID||r.petId===DEMO_ID||(r.k&&String(r.k).indexOf('ai:')===0&&String(r.v&&r.v).indexOf('demo')>=0))); }

async function attachDemoPhoto(pet){
  try{
    const res=await fetch('img/doudou.webp');
    if(!res.ok) throw new Error('no illustration');
    const blob=await res.blob();
    if(DB&&DB.putFile){
      pet.photoFileId=await DB.putFile(blob,{name:'doudou.webp',petId:DEMO_ID});
    }
  }catch(e){ pet.photoFileId=null; }
  return pet;
}

async function loadDemo(now){
  await clearDemo(true);
  const data=build(now);
  await attachDemoPhoto(data.pet);
  const rec=await save('pets', data.pet);
  for(const c of data.checkins) await save('checkins', c);
  for(const r of data.records) await save('records', r);
  for(const r of data.reminders) await save('reminders', r);
  for(const l of data.carelogs) await save('carelogs', l);
  for(const a of data.actions) await DB.logAction(a);
  await PC.setCur(DEMO_ID);
  if(PC.syncNotifs) PC.syncNotifs();
  return rec;
}

async function clearDemo(silent){
  const stores=['pets','records','checkins','reminders','actions','carelogs'];
  for(const s of stores){
    const rows=await DB.all(s);
    for(const r of rows){
      if(r.isDemo||r.demoSet===DEMO_SET||r.id===DEMO_ID||r.petId===DEMO_ID) await DB.softDelete(s,r.id);
    }
  }
  await PC.load();
  if(S.cur===DEMO_ID||!S.pets.find(p=>p.id===S.cur)){
    const real=S.pets.find(p=>!p.isDemo);
    await PC.setCur(real?real.id:null);
  }
  if(PC.syncNotifs) PC.syncNotifs();
  return !silent;
}

function demoLoaded(){ return !!(S.pets||[]).some(p=>p.id===DEMO_ID||p.isDemo); }

function filterExport(data){
  if(!data||typeof data!=='object') return data;
  const out=Object.assign({}, data);
  const demoIds=new Set((data.pets||[]).filter(p=>p.isDemo||p.id===DEMO_ID||p.demoSet===DEMO_SET).map(p=>p.id));
  demoIds.add(DEMO_ID);
  for(const s of Object.keys(out)){
    if(!Array.isArray(out[s])) continue;
    out[s]=out[s].filter(r=>{
      if(!r) return false;
      if(r.isDemo||r.demoSet===DEMO_SET||r.id===DEMO_ID||(r.petId&&demoIds.has(r.petId))) return false;
      if(s==='meta'&&r.k&&String(r.k).indexOf('ai:')===0&&String(r.k).indexOf(DEMO_ID)>=0) return false;
      return true;
    });
  }
  return out;
}

async function exportBackup(){
  const d=await DB.exportAll();
  return filterExport(d);
}

if(PC) PC.Demo={DEMO_ID,DEMO_SET,DEMO_NAME,build,loadDemo,clearDemo,demoLoaded,filterExport,exportBackup,isDemoRow};
if(typeof module!=='undefined'&&module.exports) module.exports={DEMO_ID,DEMO_SET,DEMO_NAME,build,filterExport,isDemoRow};
})(typeof window!=='undefined'?window:typeof global!=='undefined'?global:{});
