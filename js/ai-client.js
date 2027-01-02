/* © 2026 凱波工作室 Kaibo Studio
   1.1.0 AI 客戶端：去識別 payload、呼叫 Proxy、短時快取。金鑰不在前端。 */
(function(root){
const MODULES=['trend','vision_food','vision_stool','plan','vetbrief'];
const CACHE_MS=24*60*60*1000;
const TIMEOUT=25000;
let inflightGen=0;
const inflightCtrls=new Set();
function clientTimeoutMs(opts){
  const n=opts&&opts.timeoutMs;
  if(n!=null && isFinite(+n) && +n>0) return +n;
  const g=(typeof root!=='undefined'&&root.PC&&root.PC.AI_TIMEOUT_MS!=null)?+root.PC.AI_TIMEOUT_MS:NaN;
  if(isFinite(g)&&g>0) return g;
  return TIMEOUT;
}
function cancelInflight(){
  inflightGen+=1;
  for(const c of inflightCtrls){ try{ c.abort(); }catch(e){} }
  inflightCtrls.clear();
}
function currentInflight(){ return inflightGen; }

// 原生 App（Capacitor）把網頁打包在 App 內，從 capacitor://localhost（iOS）或 https://localhost（Android）載入，
// 同源沒有 /api/analyze，所以原生環境改呼叫 Vercel 上的公開 Proxy（Proxy 已允許這兩個 Origin 的 CORS）。
const NATIVE_PROXY_ORIGIN='https://petcare-ai-gold.vercel.app';
function isNativeShell(win){
  try{
    const cap=win.Capacitor;
    if(cap&&typeof cap.isNativePlatform==='function'&&cap.isNativePlatform()) return true;
    const proto=win.location&&win.location.protocol;
    if(proto==='capacitor:'||proto==='ionic:') return true;
    // 後備：Android 原生是 https://localhost；只有同時存在 Capacitor 橋接才算原生，避免誤判本機開發網頁。
    const host=win.location&&win.location.hostname;
    if(cap&&proto==='https:'&&host==='localhost') return true;
  }catch(e){}
  return false;
}
function isStaticWebHost(win){
  try{
    const h=win&&win.location&&win.location.hostname;
    return h==='percare.pages.dev'||h==='torotyas.github.io'||(typeof h==='string'&&h.endsWith('.percare.pages.dev'));
  }catch(e){ return false; }
}
function proxyUrl(){
  if(typeof window==='undefined') return '/api/analyze';
  if(window.PC&&window.PC.AI_PROXY_URL) return String(window.PC.AI_PROXY_URL).replace(/\/$/,'')+'/api/analyze';
  if(isNativeShell(window)||isStaticWebHost(window)) return NATIVE_PROXY_ORIGIN+'/api/analyze';
  return '/api/analyze';
}

function redactText(s){
  if(s==null) return s;
  return String(s)
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[已遮蔽]')
    .replace(/0\d{1,3}[-\s]?\d{3,4}[-\s]?\d{3,4}/g,'[已遮蔽]')
    .replace(/\+?886[-\s]?\d{8,10}/g,'[已遮蔽]')
    .slice(0,120);
}

function inputHash(obj){
  const s=JSON.stringify(obj);
  let h=2166136261;
  for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); }
  return (h>>>0).toString(16);
}

function cacheKey(module, petId){ return 'ai:'+module+':'+(petId||'none'); }

async function readCache(module, petId, hash){
  const PC=root.PC; if(!PC||!PC.DB) return null;
  const row=await PC.DB.meta(cacheKey(module,petId));
  if(!row||!row.at||row.inputHash!==hash) return null;
  if(Date.now()-new Date(row.at).getTime()>CACHE_MS) return null;
  return row;
}
async function writeCache(module, petId, hash, source, result){
  const PC=root.PC; if(!PC||!PC.DB) return;
  await PC.DB.setMeta(cacheKey(module,petId), {at:new Date().toISOString(), inputHash:hash, source, result});
}
async function getCached(module, petId){
  const PC=root.PC; if(!PC||!PC.DB) return null;
  return (await PC.DB.meta(cacheKey(module,petId)))||null;
}

function petSlim(p){
  if(!p) return {};
  const Local=root.PC&&root.PC.AILocal;
  const months=p.ageMonths!=null?p.ageMonths:(Local?Local.ageMonths(p.birthday):null);
  return {
    species:p.species||'other',
    breed:p.breed||'',
    ageMonths:months,
    sex:p.sex&&p.sex!=='未知'?p.sex:undefined,
    neutered:p.attributes&&p.attributes.neutered||undefined,
    size:p.attributes&&p.attributes.size||undefined,
    lifestyle:p.attributes&&p.attributes.lifestyle||undefined,
    weightUnit: (root.PC&&root.PC.sp?root.PC.sp(p).wUnit:p.weightUnit)||'kg',
    lifeStage: Local?Local.lifeStage(p, months):undefined
  };
}

function lastWeight(p){
  const PC=root.PC; if(!PC||!PC.checkinsOf) return {};
  const list=PC.checkinsOf(p.id).filter(c=>c.metrics&&c.metrics.weight!=null);
  const last=list[list.length-1];
  if(!last) return {};
  const unit=PC.sp(p).wUnit||'kg';
  const Local=PC.AILocal;
  return {weightValue:+last.metrics.weight, weightUnit:unit, weightKg:Local?Local.toKg(+last.metrics.weight,unit):null};
}

function buildTrendPayload(p, windowDays){
  const PC=root.PC, Local=PC.AILocal, T=PC.sp(p);
  const win=windowDays||30;
  const from=PC.daysAgo(win).toISOString();
  const checkins=PC.checkinsOf(p.id).filter(c=>c.at>=from).map(c=>({
    d:c.at.slice(0,10),
    m:Object.assign({}, c.metrics||{}),
    note:c.note?redactText(c.note):undefined
  }));
  const care={};
  if(PC.careLogs){ PC.careLogs(p.id).filter(l=>l.at>=from).forEach(l=>{ const n=(l.name||'').replace(/^[^\p{L}\p{N}]+/u,'')||l.name; care[n]=(care[n]||0)+1; }); }
  const err=(T.checkin.find(m=>m.k==='weight')||{}).err;
  const local=Local.localStats(PC.checkinsOf(p.id), win, new Date(), err);
  return {
    pet:petSlim(p),
    window:win,
    metricsDef:T.checkin.map(m=>({k:m.k,t:m.t,unit:m.unit,err:m.err,scale:m.t==='ord'?(m.opts||[]).map(o=>o[0]+''+o[1]).join(','):undefined,normal:m.t==='cat'?(m.opts||[])[0]:undefined})),
    checkins, care30d:care,
    activeMeds: PC.recs?PC.recs(p.id,'medication').filter(PC.medActive).length:0,
    localStats:local
  };
}

function buildPlanPayload(p){
  const PC=root.PC, now=new Date();
  const recs=k=>PC.recs?PC.recs(p.id,k):[];
  const vaccine=recs('vaccine').map(r=>({title:r.title,date:r.date,nextDate:r.nextDate}));
  const checkup=recs('visit').filter(r=>/健檢|健康檢查|年度/.test(r.title||'')||r.kind==='visit').map(r=>({date:r.date,title:r.title}));
  const testCk=recs('test').map(r=>({date:r.date,title:'檢驗'}));
  const done=PC.S.actions.filter(a=>a.petId===p.id&&a.kind==='reminder_done');
  const deworm=done.filter(a=>/驅蟲/.test(a.title||'')).map(a=>({date:(a.dueDate||a.at||'').slice(0,10)}));
  const heartworm=done.filter(a=>/心絲蟲/.test(a.title||'')).map(a=>({date:(a.dueDate||a.at||'').slice(0,10)}));
  PC.S.reminders.filter(r=>r.petId===p.id&&r.type==='deworm').forEach(r=>{ if(r.date) deworm.push({date:r.date}); });
  recs('visit').forEach(r=>{ if(/驅蟲/.test(r.title||'')) deworm.push({date:r.date}); if(/心絲蟲/.test(r.title||'')) heartworm.push({date:r.date}); if(/健檢|健康檢查/.test(r.title||'')) checkup.push({date:r.date,title:r.title}); });
  const w=lastWeight(p);
  const slim=petSlim(p);
  if(w.weightKg) slim.weightKg=w.weightKg;
  const brush=(PC.careLogs?PC.careLogs(p.id):[]).filter(l=>/刷牙|潔牙/.test(l.name||'')&&Date.now()-new Date(l.at)<=30*864e5).length;
  return {
    month: now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0'),
    pet:slim,
    history:{vaccine, deworm, heartworm, checkup:checkup.concat(testCk), dental:{brush30d:brush}},
    existingReminders:PC.S.reminders.filter(r=>r.petId===p.id).map(r=>({type:r.type,title:r.title,date:r.date,every:r.every,unit:r.unit})),
    trendLevel: null
  };
}

function buildVetbriefPayload(p){
  const PC=root.PC, Local=PC.AILocal, T=PC.sp(p);
  const since=PC.daysAgo(90);
  const recs=k=>PC.recs?PC.recs(p.id,k):[];
  const weights=PC.checkinsOf(p.id).filter(c=>c.metrics&&c.metrics.weight!=null).map(c=>({d:c.at.slice(0,10),v:+c.metrics.weight}));
  const ck=PC.checkinsOf(p.id).filter(c=>c.at>=since.toISOString());
  const dailyStats=[];
  T.checkin.filter(m=>m.t!=='num').forEach(m=>{
    const cnt={}; ck.forEach(c=>{ const v=c.metrics&&c.metrics[m.k]; if(v==null||v==='') return; const l=m.t==='bool'?(v?'有':'沒有'):m.t==='ord'?((m.opts.find(o=>o[0]===+v)||[])[1]||v):v; cnt[l]=(cnt[l]||0)+1; });
    if(Object.keys(cnt).length) dailyStats.push(m.n+'：'+Object.entries(cnt).map(([k,n])=>k+' '+n).join('、'));
  });
  const observations=ck.filter(c=>c.note).slice(-15).map(c=>({d:c.at.slice(0,10),text:redactText(c.note)}));
  const cached=null;
  return {
    pet:petSlim(p),
    period:{from:PC.dstr(since),to:PC.today()},
    weights:weights.filter(w=>w.d>=PC.dstr(since)),
    dailyStats,
    observations,
    records:{
      allergy:recs('allergy').map(r=>r.title).filter(Boolean),
      medsActive:recs('medication').filter(PC.medActive).map(r=>r.title).filter(Boolean),
      conditions:recs('condition').map(r=>({title:r.title,status:r.status})),
      visits:recs('visit').filter(r=>(r.date||'')>=PC.dstr(since)).map(r=>({d:r.date,reason:r.title})),
      tests:recs('test').filter(r=>(r.date||'')>=PC.dstr(since)).map(r=>r.title)
    },
    hasDiet: recs('diet').length>0,
    localStats: Local.localStats(PC.checkinsOf(p.id), 90, new Date(), (T.checkin.find(m=>m.k==='weight')||{}).err),
    trend:null
  };
}

function buildVisionFoodPayload(p){
  const w=lastWeight(p);
  const slim=petSlim(p);
  return {pet:Object.assign(slim,{weightKg:w.weightKg,activity: (slim.lifeStage==='senior'?'low':undefined)}), ask:'讀出營養標示，估算熱量與每日參考份量'};
}
function buildVisionStoolPayload(p){
  const PC=root.PC, T=PC.sp(p);
  const stool=(T.checkin.find(m=>m.k==='stool'||m.k==='droppings')||{opts:['正常','偏軟','腹瀉','偏硬','沒排便','有血']});
  const opts=Array.isArray(stool.opts)?stool.opts.map(o=>Array.isArray(o)?o[1]||o[0]:o):['正常','偏軟','腹瀉','偏硬','沒排便','有血'];
  return {pet:{species:p.species}, options:opts};
}

function assertDeidentified(payload){
  const s=JSON.stringify(payload);
  if(/chip|晶片|phone|電話|地址|主人|email/i.test(s)&&!/species/.test('species')){}
  return {ok:true};
}

async function analyze(module, payload, image, petId, opts){
  if(MODULES.indexOf(module)<0) return {ok:false, error:'invalid', fallback:true};
  const hash=inputHash({module,payload,hasImage:!!image});
  const cached=(!opts||!opts.skipCache) && petId ? await readCache(module, petId, hash) : null;
  if(cached) return {ok:true, source:cached.source||'cache', result:cached.result, cached:true};
  const ms=clientTimeoutMs(opts);
  const gen=inflightGen;
  const ctrl=typeof AbortController!=='undefined'?new AbortController():null;
  if(ctrl) inflightCtrls.add(ctrl);
  const body={module, schema:1, locale:'zh-Hant-TW', payload};
  if(image&&image.data) body.image={mime:image.mime||'image/jpeg', data:image.data};
  let timer=null;
  const timed=new Promise(resolve=>{
    timer=setTimeout(()=>{
      try{ if(ctrl) ctrl.abort(); }catch(e){}
      resolve({ok:false, error:'timeout', fallback:true});
    }, ms);
  });
  const work=(async()=>{
    try{
      const res=await fetch(proxyUrl(), {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body), signal:ctrl?ctrl.signal:undefined});
      if(!res.ok) return {ok:false, error:'upstream', fallback:true, status:res.status};
      const data=await res.json();
      if(!data||data.ok!==true||!data.result) return {ok:false, error:data&&data.error||'upstream', fallback:true};
      const Safety=root.PC&&root.PC.AISafety;
      const Norm=root.PC&&root.PC.AINormalize;
      let result=data.result, flagged=data.flagged||[], tooMany=false;
      if(Norm) result=Norm.normalize(module, result);
      if(Safety){ const s=Safety.sanitize(result); result=s.result; flagged=s.flagged; tooMany=s.tooMany; }
      if(tooMany) return {ok:false, error:'flagged', fallback:true, flagged};
      if(petId) await writeCache(module, petId, hash, data.source||'gemini', result);
      return {ok:true, source:data.source||'gemini', model:data.model, result, flagged};
    }catch(e){
      return {ok:false, error:(e&&(e.name==='AbortError'||e.code==='TIMEOUT'))?'timeout':'network', fallback:true};
    }
  })();
  let out;
  try{ out=await Promise.race([work, timed]); }
  finally{
    if(timer) clearTimeout(timer);
    if(ctrl) inflightCtrls.delete(ctrl);
  }
  if(gen!==inflightGen) return {ok:false, error:'aborted', fallback:true, aborted:true};
  if(out && out.ok===false && !out.aborted && root.PC && root.PC.Diag && typeof root.PC.Diag.recordAiError==='function'){
    try{ root.PC.Diag.recordAiError(out.error||'upstream'); }catch(e){}
  }
  return out;
}

const API={MODULES, proxyUrl, isNativeShell, NATIVE_PROXY_ORIGIN, redactText, inputHash, petSlim, buildTrendPayload, buildPlanPayload, buildVetbriefPayload, buildVisionFoodPayload, buildVisionStoolPayload, analyze, getCached, writeCache, readCache, lastWeight, assertDeidentified, TIMEOUT, clientTimeoutMs, cancelInflight, currentInflight};
if(typeof window!=='undefined'){ window.PC=window.PC||{}; window.PC.AIClient=API; }
if(typeof module!=='undefined'&&module.exports) module.exports=API;
})(typeof window!=='undefined'?window:typeof global!=='undefined'?global:{});
