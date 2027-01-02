/* © 2026 凱波工作室 Kaibo Studio
   1.1.0 四個 AI 預防保健模組的畫面與流程。 */
(function(){
const PC=window.PC, {$,esc,openSheet,closeSheet,save,fmtD,fmtDT,sp}=PC;
const Safety=()=>PC.AISafety, Local=()=>PC.AILocal, Client=()=>PC.AIClient;

function toast(h){ let t=$('toast'); if(!t){ t=document.createElement('div'); t.id='toast'; t.className='toast'; document.body.appendChild(t); } t.innerHTML=h; t.classList.add('on'); clearTimeout(t._t); t._t=setTimeout(()=>t.classList.remove('on'),4000); }
let uiRun=0;
function beginUiRun(){ uiRun+=1; if(Client()&&Client().cancelInflight) Client().cancelInflight(); return uiRun; }
function isUiRun(id){ return id===uiRun; }
function cancelUiRuns(){
  uiRun+=1;
  if(Client()&&Client().cancelInflight) Client().cancelInflight();
}
if(!PC._aiCloseWrapped && PC.closeSheet){
  const _close=PC.closeSheet;
  PC.closeSheet=function(){ cancelUiRuns(); return _close.apply(this, arguments); };
  PC._aiCloseWrapped=true;
}
function sourceLabel(src, at, fallback){ const phrase=(Local()&&Local().sourcePhrase)?Local().sourcePhrase(src, fallback):(fallback||src==='local'?'目前使用本機規則分析':({gemini:'雲端 AI',openrouter:'雲端 AI（備援）',groq:'雲端 AI（備援）',cloudflare:'雲端 AI（備援）',cache:'稍早的分析'}[src]||'分析')); return phrase+(at?'・'+fmtDT(at):''); }
function isLocalFallback(r){ return !!(r&&(r.fallback||r.source==='local')); }
function fallbackBanner(r, quiet){ if(quiet||!isLocalFallback(r)) return ''; if(r&&r.declined) return '<div class="ai-fallback" role="status">你選擇不使用 AI，這次由手機上的規則整理，沒有送出任何資料。結果僅供參考，不是診斷。</div>'; return '<div class="ai-fallback" role="status">目前使用本機規則分析。雲端 AI 暫時無法使用，整理結果仍可供參考，不是診斷。</div>'; }
function basisBlock(text){ return '<p class="ai-basis" data-ai-basis="1">這次參考了哪些資料：'+esc(text||'')+'</p>'; }
function trendBasis(p, windowDays, r){
  if(!Local()||!Local().evidenceText) return '';
  const cks=(p&&PC.checkinsOf)?PC.checkinsOf(p.id):[];
  return Local().evidenceText({checkins:cks, window:windowDays||30, source:r&&r.source, fallback:r&&r.fallback});
}
function failedHtml(msg){ return (Safety()&&Safety().disclaimerHtml?Safety().disclaimerHtml():'')+'<div class="ai-fallback" role="status">'+esc(msg||'目前無法連上雲端 AI，也暫時無法完成分析。你可以稍後再試，或先繼續記錄。')+'</div>'; }
function levelBadge(level){ const m={green:['綠','lvl-green','大致穩定'],yellow:['黃','lvl-yellow','需要多留意'],red:['紅','lvl-red','建議盡快聯絡獸醫']}; const x=m[level]||m.yellow; return `<span class="badge ${x[1]}">${x[0]}色・${x[2]}</span>`; }
function coverItems(items,p){
  const Norm=PC.AINormalize;
  if(!Norm||!Norm.coverPlanItems||!p) return items||[];
  const rem=(PC.S&&PC.S.reminders||[]).filter(r=>r.petId===p.id);
  return Norm.coverPlanItems(items||[], rem);
}
function busyHtml(msg){ if(PC.Premium&&PC.Premium.busyHtml) return PC.Premium.busyHtml(msg); return `<div class="ai-prog"><div class="bar"><i class="ind"></i></div><div class="meta">${esc(msg||'分析中…')}</div></div>`; }

function consentFieldsHtml(){
  return `<div class="ai-consent">
    <p class="ai-consent-lead">AI 功能會把部分資料交給第三方 AI 服務分析。第一次使用前，請先確認以下說明；在你按下「同意並繼續」之前，不會送出任何資料。</p>
    <div class="ai-consent-sec"><div class="ai-consent-h">會送出什麼</div>
      <ul class="ai-list"><li>你的照護紀錄：物種、品種、年齡、性別、結紮、體型、體重與每日紀錄（食慾、飲水、排便、活動力等）、照護次數、疫苗／驅蟲／健檢日期</li><li>使用「AI 拍照」時：你這次選的那一張照片</li></ul></div>
    <div class="ai-consent-sec"><div class="ai-consent-h">送到哪裡</div>
      <p>先送到我們的轉送伺服器，再交給第三方 AI 服務分析：Google Gemini；若暫時無法使用，會改用 OpenRouter 或 Groq 的 AI 服務。</p></div>
    <div class="ai-consent-sec"><div class="ai-consent-h">不會送出、不會保存</div>
      <ul class="ai-list"><li>不會送出：毛孩名字、晶片號碼、你的姓名、電話、地址、醫院名稱與費用</li><li>我們不會保存送出的資料；分析結果只存在這支手機</li><li>不使用 AI 時，所有資料都只留在這支手機</li></ul></div>
    <p class="ai-consent-note">選「不使用 AI」時，整理會改由手機上的規則完成，拍照則改為手動填寫。之後可隨時在「設定」更改。</p>
    ${Safety().disclaimerHtml()}
  </div>`;
}
function openConsent(onOk, onDecline){
  openSheet(`<div class="shead"><h2>${(PC.UI&&PC.UI.icolabel)?PC.UI.icolabel('shield','使用 AI 分析前請確認',18):'使用 AI 分析前請確認'}</h2><button class="x" data-close aria-label="關閉">✕</button></div>
    ${consentFieldsHtml()}
    <div class="ai-consent-actions">
      <button class="btn full" id="aiAgree">同意並繼續</button>
      <button class="btn ghost full" id="aiDecline">不使用 AI</button>
      <a class="ai-consent-link" href="https://percare.pages.dev/privacy" target="_blank" rel="noopener">查看隱私權政策</a>
    </div>`, box=>{
    box.querySelector('#aiAgree').onclick=async()=>{ await Safety().setConsent(); closeSheet(); if(onOk) onOk(); };
    box.querySelector('#aiDecline').onclick=async()=>{ await Safety().setDeclined(); closeSheet(); if(onDecline) onDecline(); else if(onOk) onOk(); };
  });
}
async function consentState(){
  if(Safety().consentState) return Safety().consentState();
  const c=await Safety().getConsent(); return c&&c.at?'granted':'unset';
}
async function withConsent(fn, onDecline){
  const st=await consentState();
  if(st==='granted') return fn();
  if(st==='declined') return (onDecline||fn)();
  openConsent(fn, onDecline);
}
function declinedManual(kind, p, file){
  // 不使用 AI：照片不送出，直接開手動表單（保留照片供對照）。
  (async()=>{
    let img=null;
    if(file){ try{ img=await fileToB64(file); }catch(e){ img=null; } }
    closeSheet();
    if(kind==='food') openFoodForm(p,{kcalSource:'manual'},img); else openStoolForm(p,{stoolOption:''},img);
    toast('你選擇不使用 AI，照片不會送出，請手動填寫');
  })();
}

function isCloudSource(src){ return src==='gemini'||src==='openrouter'||src==='groq'||src==='cloudflare'; }
function shouldUseCache(cached, opts){
  if(!cached) return false;
  if(opts&&opts.skipCache) return false;
  if(cached.fallback || cached.source==='local') return false;
  return true;
}

function isAborted(r){ return !!(r&&(r.aborted||r.error==='aborted')); }
function planHasItems(r){
  return !!(r&&r.ok&&r.result&&Array.isArray(r.result.items)&&r.result.items.length);
}
async function runModule(module, payload, image, petId, opts){
  // 使用者選「不使用 AI」：不呼叫雲端，直接用本機規則。
  if(await consentState()==='declined') return declinedLocalResult(module, payload);
  const r=await Client().analyze(module, payload, image, petId, opts);
  if(isAborted(r)) return r;
  if(r.ok && !(module==='plan' && !planHasItems(r))) return r;
  let local=null;
  if(module==='trend') local=Local().trend(payload);
  else if(module==='plan') local=Local().plan(payload);
  else if(module==='vetbrief') local=Local().vetbrief(payload);
  if(local){ const s=Safety().sanitize(local); return {ok:true, source:'local', result:s.result, fallback:true}; }
  return r;
}

function declinedLocalResult(module, payload){
  let local=null;
  if(module==='trend') local=Local().trend(payload);
  else if(module==='plan') local=Local().plan(payload);
  else if(module==='vetbrief') local=Local().vetbrief(payload);
  if(local){ const s=Safety().sanitize(local); return {ok:true, source:'local', result:s.result, fallback:true, declined:true}; }
  return {ok:false, error:'declined', fallback:true, declined:true};
}

function renderTrendResult(r, windowDays, p){
  const d=r.result||{};
  return `${Safety().disclaimerHtml()}
    ${fallbackBanner(r)}
    <div class="ai-head">${levelBadge(d.level||'green')}</div>
    <p class="ai-lead">${esc(d.headline||'')}</p>
    ${basisBlock(trendBasis(p, windowDays, r))}
    ${(d.changes&&d.changes.length)?`<div class="sec">變化</div><ul class="ai-list">${d.changes.map(c=>`<li>${esc(c.text||c)}</li>`).join('')}</ul>`:''}
    ${(d.observeAtHome&&d.observeAtHome.length)?`<div class="sec">居家觀察</div><ul class="ai-list">${d.observeAtHome.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
    ${d.whenToContactVet?`<div class="sec">何時聯絡獸醫</div><p class="note">${esc(d.whenToContactVet)}</p>`:''}
    ${(d.missing&&d.missing.length)?`<div class="meta">${d.missing.map(esc).join('・')}</div>`:''}
    <div class="meta">${esc(sourceLabel(r.source, r.cached?'':new Date().toISOString(), r.fallback))}</div>`;
}

async function fillTrend(el, p, windowDays, opts){
  if(!el||!p) return;
  windowDays=windowDays||30;
  const payload=Client().buildTrendPayload(p, windowDays);
  const hash=Client().inputHash({module:'trend',payload,hasImage:false});
  const cached=(!opts||!opts.skipCache)?await Client().readCache('trend', p.id, hash):null;
  if(shouldUseCache(cached, opts)){
    const r={ok:true,source:cached.source||'cache',result:cached.result,cached:true};
    paintTrend(el,p,windowDays,r); return;
  }
  if(opts&&opts.cacheOnly) return;
  const run=beginUiRun();
  el.innerHTML=busyHtml('正在整理近 '+windowDays+' 天的紀錄…');
  const r=await runModule('trend', payload, null, p.id, opts);
  if(!isUiRun(run)||isAborted(r)) return;
  paintTrend(el,p,windowDays,r);
}
function paintTrend(el,p,windowDays,r){
  el.innerHTML=`<div class="card" id="aiTrendCard"><div class="sec-h"><h3>AI 照護關注</h3><div class="seg">${[[7,'7天'],[30,'30天']].map(([d,l])=>`<button data-ai-win="${d}" class="${windowDays===d?'on':''}">${l}</button>`).join('')}</div></div>
    ${r.ok?renderTrendResult(r,windowDays,p):failedHtml()}
    <div class="row" style="margin-top:8px"><button class="btn sm ghost" id="aiTrendRedo">重新分析</button><button class="btn sm ghost" id="aiTrendToVet">帶去看診前整理</button></div></div>`;
  el.querySelectorAll('[data-ai-win]').forEach(b=>b.onclick=()=>withConsent(()=>fillTrend(el,p,+b.dataset.aiWin)));
  const redo=el.querySelector('#aiTrendRedo'); if(redo) redo.onclick=()=>withConsent(()=>fillTrend(el,p,windowDays,{skipCache:true}));
  const toVet=el.querySelector('#aiTrendToVet'); if(toVet) toVet.onclick=()=>{ if(PC.VetPack&&PC.VetPack.open) PC.VetPack.open(); else if(PC.AI) PC.AI.vetSheet(); };
}

function mountTrendCard(root, p){
  if(!root||!p) return;
  let host=root.querySelector('#aiTrendHost');
  if(!host){ host=document.createElement('div'); host.id='aiTrendHost'; const pad=root.querySelector('#tk')||root; const first=pad.querySelector('.card'); if(first) pad.insertBefore(host, first.nextSibling); else pad.appendChild(host); }
  host.innerHTML=`<div class="card"><div class="sec-h"><h3>AI 照護關注</h3></div>
    <div class="srcs">依你記錄的體重、食慾、排便與活動力，整理近 7／30 天的變化，作為照護提醒（不是診斷）。</div>
    <button class="btn full" id="aiTrendGo" style="margin-top:8px">分析近 30 天</button></div>`;
  host.querySelector('#aiTrendGo').onclick=()=>withConsent(()=>fillTrend(host,p,30));
  fillTrend(host,p,30,{cacheOnly:true});
}

function renderPlanResult(r){
  const d=r.result||{};
  const items=d.items||[];
  const basis='根據年齡層、既有疫苗、驅蟲與健檢提醒。來源：'+sourceLabel(r.source, '', r.fallback);
  return `${Safety().disclaimerHtml()}
    ${fallbackBanner(r)}
    <p class="ai-lead">${esc(d.summary||'')}</p>
    ${basisBlock(basis)}
    ${items.map((it,i)=>`<div class="card plan-item" data-pi="${i}"><div class="rem"><div class="t"><b>${esc(it.title||'')}</b><div class="meta">${it.alreadyCovered?'已有提醒 ✓':(it.suggestDate?fmtD(it.suggestDate):'')}${it.priority==='high'?'・優先與獸醫討論':''}</div></div>${it.alreadyCovered?'':`<button class="btn sm" data-add-plan="${i}">＋ 加入提醒</button>`}</div>
      <div class="note">${esc(it.why||'')}</div></div>`).join('')}
    ${(d.seniorTips&&d.seniorTips.length)?`<div class="sec">高齡照護小提醒</div><ul class="ai-list">${d.seniorTips.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
    <div class="meta">${esc(sourceLabel(r.source))}・間隔請依獸醫指示</div>`;
}

function bindPlanAdd(box, items, p){
  box.querySelectorAll('[data-add-plan]').forEach(b=>b.onclick=()=>{
    const it=items[+b.dataset.addPlan]; if(!it) return;
    const covered=coverItems([it], p)[0];
    if(covered&&covered.alreadyCovered){ toast('已有相同類型的提醒'); return; }
    closeSheet();
    if(PC.remForm) PC.remForm(null, {petId:p.id,type:it.type||'custom',title:it.title,date:it.suggestDate||PC.today(),every:it.every||'',unit:it.unit||'month',source:'ai_plan'});
  });
}

async function fillPlan(el, p, opts){
  if(!el||!p) return;
  const payload=Client().buildPlanPayload(p);
  const cachedTrend=await Client().getCached('trend', p.id);
  if(cachedTrend&&cachedTrend.result) payload.trendLevel=cachedTrend.result.level;
  const hash=Client().inputHash({module:'plan',payload,hasImage:false});
  const cached=(!opts||!opts.skipCache)?await Client().readCache('plan', p.id, hash):null;
  if(shouldUseCache(cached, opts)){ paintPlan(el,p,{ok:true,source:cached.source||'cache',result:cached.result,cached:true}); return; }
  if(opts&&opts.cacheOnly) return;
  const run=beginUiRun();
  el.innerHTML=busyHtml('正在整理本月預防保健建議…');
  const r=await runModule('plan', payload, null, p.id, opts);
  if(!isUiRun(run)||isAborted(r)) return;
  paintPlan(el,p,r);
}
function paintPlan(el,p,r){
  if(r&&r.ok&&r.result) r={...r, result:Object.assign({}, r.result, {items:coverItems(r.result.items,p)})};
  el.innerHTML=`<div class="card" id="aiPlanCard"><div class="sec-h"><h3>本月預防保健建議</h3></div>
    ${r.ok?renderPlanResult(r):failedHtml('目前無法連上雲端 AI，也暫時無法產生建議。你可以稍後再試，或手動新增提醒。')}
    <div class="row" style="margin-top:8px"><button class="btn sm ghost" id="aiPlanRedo">重新產生</button></div></div>`;
  if(r.ok) bindPlanAdd(el, r.result.items||[], p);
  const redo=el.querySelector('#aiPlanRedo'); if(redo) redo.onclick=()=>withConsent(()=>fillPlan(el,p,{skipCache:true}));
}

function mountPlanCard(root, p){
  if(!root) return;
  let host=root.querySelector('#aiPlanHost');
  if(!host){ host=document.createElement('div'); host.id='aiPlanHost'; const rl=root.querySelector('#rl')||root; rl.parentNode.insertBefore(host, rl); }
  if(!p){ host.innerHTML=''; return; }
  host.innerHTML=`<div class="card"><div class="sec-h"><h3>本月預防保健建議</h3></div>
    <div class="srcs">依年齡、既有疫苗／驅蟲／健檢紀錄，整理本月可與獸醫討論的參考時程。</div>
    <button class="btn full" id="aiPlanGo" style="margin-top:8px">產生建議</button></div>`;
  host.querySelector('#aiPlanGo').onclick=()=>withConsent(()=>fillPlan(host,p));
  fillPlan(host,p,{cacheOnly:true});
}

function openCheckup(){
  const p=PC.pet(); if(!p) return PC.go('pets');
  withConsent(()=>{
    const run=beginUiRun();
    openSheet(`<div class="shead"><h2>AI 預防健檢</h2><button class="x" data-close>✕</button></div>
      <div id="ckTrend">${busyHtml('正在分析照護關注…')}</div>
      <div id="ckPlan" style="margin-top:12px">${busyHtml('正在整理本月建議…')}</div>`, box=>{
      const payloadT=Client().buildTrendPayload(p,30);
      const payloadP=Client().buildPlanPayload(p);
      const still=()=>isUiRun(run)&&box&&box.querySelector&&box.querySelector('#ckTrend')&&box.querySelector('#ckPlan');
      (async()=>{
        const tr=await runModule('trend',payloadT,null,p.id);
        if(!still()||isAborted(tr)) return;
        const host=box.querySelector('#ckTrend');
        if(host) host.innerHTML=`<div class="card"><div class="sec-h"><h3>照護關注</h3></div>${tr.ok?renderTrendResult(tr,30):'<div class="meta">無法分析。</div>'}</div>`;
      })();
      (async()=>{
        const pl0=await runModule('plan',payloadP,null,p.id);
        if(!still()||isAborted(pl0)) return;
        let pl=pl0;
        if(pl.ok&&pl.result) pl={...pl, result:Object.assign({}, pl.result, {items:coverItems(pl.result.items,p)})};
        const host=box.querySelector('#ckPlan');
        if(host) host.innerHTML=`<div class="card"><div class="sec-h"><h3>本月建議</h3></div>${pl.ok?renderPlanResult(pl):'<div class="meta">無法產生建議。</div>'}</div>`;
        if(pl.ok) bindPlanAdd(box, pl.result.items||[], p);
      })();
    });
  });
}

function fileToB64(file){
  return new Promise(async(res,rej)=>{
    try{
      const blob=file.type&&file.type.startsWith('image/')?(await PC.resizeImage(file,1024,0.85)):file;
      const fr=new FileReader();
      fr.onload=()=>{ const s=String(fr.result||''); const i=s.indexOf(','); res({mime:blob.type||'image/jpeg', data:i>=0?s.slice(i+1):s, blob}); };
      fr.onerror=rej; fr.readAsDataURL(blob);
    }catch(e){ rej(e); }
  });
}

function openVision(){
  const p=PC.pet(); if(!p) return PC.go('pets');
  openSheet(`<div class="shead"><h2>${(PC.UI&&PC.UI.icolabel)?PC.UI.icolabel('camera','AI 拍照紀錄',20):'AI 拍照紀錄'}</h2><button class="x" data-close>✕</button></div>
    <div class="srcs">辨識飼料包裝上的營養標示，或輔助記錄便便型態。結果都可修改後再存檔，不是診斷。</div>
    <button class="big-btn teal" id="vFood">${(PC.UI&&PC.UI.ico)?PC.UI.ico('bowl',22):''} <span>飼料營養標示<small>讀熱量、估算每日參考份量</small></span></button>
    <button class="big-btn teal" id="vStool">${(PC.UI&&PC.UI.ico)?PC.UI.ico('droplet',22):''} <span>便便型態<small>對應每日打卡的排便選項</small></span></button>
    <button class="btn ghost full" data-close>取消</button>`, box=>{
    box.querySelector('#vFood').onclick=()=>openVisionPick('food', p);
    box.querySelector('#vStool').onclick=()=>openVisionPick('stool', p);
  });
}

function openVisionPick(kind, p){
  const title=kind==='food'?'飼料營養標示':'便便型態';
  openSheet(`<div class="shead"><h2>${title}</h2><button class="x" data-close>✕</button></div>
    <div class="srcs">${kind==='food'?'請拍包裝上的營養成分／熱量表，光線充足、文字清晰效果較好。':'請拍清楚的排便照片。辨識結果只用來幫忙選打卡選項，請再自己確認。'}</div>
    <label class="big-btn teal" style="cursor:pointer">${(PC.UI&&PC.UI.ico)?PC.UI.ico('camera',22):''} <span>拍照<small>使用相機</small></span><input type="file" id="vCam" accept="image/*" capture="environment" hidden></label>
    <label class="big-btn teal" style="cursor:pointer">${(PC.UI&&PC.UI.ico)?PC.UI.ico('image',22):''} <span>從相簿選<small>選一張已拍好的照片</small></span><input type="file" id="vFile" accept="image/*" hidden></label>
    <button class="btn ghost full" id="vManual">${(PC.UI&&PC.UI.icolabel)?PC.UI.icolabel('pencil','不拍照，直接手動填',16):'不拍照，直接手動填'}</button>`, box=>{
    const go=file=>{ if(!file) return; withConsent(()=>runVision(kind,p,file), ()=>declinedManual(kind,p,file)); };
    box.querySelector('#vCam').onchange=e=>go(e.target.files[0]);
    box.querySelector('#vFile').onchange=e=>go(e.target.files[0]);
    box.querySelector('#vManual').onclick=()=>{ closeSheet(); if(kind==='food') openFoodForm(p,{},null); else openStoolForm(p,{stoolOption:''},null); };
  });
}

async function runVision(kind, p, file){
  if(await consentState()!=='granted') return declinedManual(kind,p,file);
  openSheet(`<div class="shead"><h2>${kind==='food'?'飼料營養標示':'便便型態'}</h2><button class="x" data-close>✕</button></div>${busyHtml('正在辨識照片…')}`);
  let img;
  try{ img=await fileToB64(file); }catch(e){ openSheet(`<div class="shead"><h2>無法讀取照片</h2><button class="x" data-close>✕</button></div><p class="note">請改選另一張，或改手動填寫。</p><button class="btn full" id="vMan">手動填寫</button>`, b=>b.querySelector('#vMan').onclick=()=>{ closeSheet(); kind==='food'?openFoodForm(p,{},null):openStoolForm(p,{stoolOption:''},null); }); return; }
  const module=kind==='food'?'vision_food':'vision_stool';
  const payload=kind==='food'?Client().buildVisionFoodPayload(p):Client().buildVisionStoolPayload(p);
  const run=beginUiRun();
  const r=await Client().analyze(module, payload, {mime:img.mime, data:img.data}, p.id);
  if(!isUiRun(run)||isAborted(r)) return;
  if(!r.ok){ openSheet(`<div class="shead"><h2>無法自動辨識</h2><button class="x" data-close>✕</button></div>
    ${Safety().disclaimerHtml()}
    <p class="note">目前沒有網路或辨識沒有成功，請改手動填寫。App 其他功能都還能用。</p>
    <button class="btn full" id="vMan">手動填寫</button>`, b=>b.querySelector('#vMan').onclick=()=>{ closeSheet(); kind==='food'?openFoodForm(p,{},img):openStoolForm(p,{stoolOption:''},img); }); return; }
  const result=r.result||{};
  if(kind==='food'){
    const w=Client().lastWeight(p);
    const ev=Local().energyFromWeight(p, w.weightValue, w.weightUnit, payload.pet.activity);
    let kcal=result.per100g&&result.per100g.kcal;
    let kcalSource=result.kcalSource||((kcal!==''&&kcal!=null)?'label':'unreadable');
    if(kcal!==''&&kcal!=null&&kcalSource==='unreadable') kcalSource='label';
    if((kcal===''||kcal==null)&&result.per100g){ const est=Local().estimateKcalPer100g(result.per100g); if(est){ kcal=est.kcal; kcalSource='estimated_from_macros'; } }
    ev.gramsPerDay=Local().gramsPerDay(ev.der, kcal);
    openFoodForm(p, Object.assign({}, result, {energy:Object.assign({}, ev, result.energy||{}), per100g:Object.assign({}, result.per100g||{}, {kcal}), kcalSource}), img, r.source);
  } else openStoolForm(p, result, img, r.source);
}

function openFoodForm(p, data, img, source){
  const en=data.energy||{};
  const kcal=(data.per100g&&data.per100g.kcal)||'';
  const grams=en.gramsPerDay||'';
  const name=(data.product&&data.product.name)||'';
  const preview=img&&img.data?`<img class="ai-preview" alt="" src="data:${img.mime};base64,${img.data}">`:'';
  openSheet(`<div class="shead"><h2>飼料參考份量</h2><button class="x" data-close>✕</button></div>
    ${Safety().disclaimerHtml()}
    ${preview}
    <form id="ff">
      <div class="f"><label>產品名稱</label><textarea name="title" class="food-title" rows="2" maxlength="80" placeholder="包裝上的名稱">${esc(name)}</textarea></div>
      <div class="f2"><div class="f"><label>熱量（kcal／100g）</label><input name="kcalPer100g" type="number" inputmode="decimal" step="1" value="${esc(kcal)}"></div>
      <div class="f"><label>DER 係數（可改）</label><input name="factor" type="number" inputmode="decimal" step="0.1" value="${esc(en.factor||'')}"></div></div>
      <div class="f2"><div class="f"><label>RER（kcal／日）</label><input name="rer" type="number" readonly value="${esc(en.rer||'')}"></div>
      <div class="f"><label>DER（kcal／日）</label><input name="der" type="number" readonly value="${esc(en.der||'')}"></div></div>
      <div class="f"><label>每日參考份量（公克）</label><input name="gramsPerDay" type="number" inputmode="decimal" step="1" value="${esc(grams)}"></div>
      <div class="f"><label>備註</label><textarea name="notes" rows="2" maxlength="300">${esc((data.notes||[]).join(' '))}</textarea></div>
      <div class="meta">熱量來源：${esc({label:'包裝標示',estimated_from_macros:'由成分估算',unreadable:'無法讀取'}[data.kcalSource]||data.kcalSource||'手動')}・${esc(sourceLabel(source||'local'))}。份量僅供參考，請依體態與獸醫建議調整。</div>
      <button class="btn full" type="submit">✓ 存成飲食／飼料紀錄</button>
    </form>`, box=>{
    const f=box.querySelector('#ff');
    const recalc=()=>{
      const w=Client().lastWeight(p); const ev=Local().energyFromWeight(p, w.weightValue, w.weightUnit);
      const factor=parseFloat(f.factor.value); ev.factor=isFinite(factor)&&factor>0?factor:ev.factor;
      ev.der=ev.rer?Local().round(ev.rer*ev.factor,0):'';
      ev.gramsPerDay=Local().gramsPerDay(ev.der, parseFloat(f.kcalPer100g.value));
      f.rer.value=ev.rer||''; f.der.value=ev.der||''; f.gramsPerDay.value=ev.gramsPerDay||'';
    };
    const titleEl=f.querySelector('[name="title"]');
    const fitTitle=()=>{ if(!titleEl) return; titleEl.style.height='auto'; titleEl.style.height=Math.max(48, titleEl.scrollHeight)+'px'; };
    if(titleEl){ fitTitle(); titleEl.addEventListener('input', fitTitle); }
    f.kcalPer100g.addEventListener('input', recalc);
    f.factor.addEventListener('input', recalc);
    f.onsubmit=async ev=>{ ev.preventDefault(); const fd=Object.fromEntries(new FormData(f));
      await save('records',{kind:'diet',petId:p.id,title:(fd.title||'').replace(/\s+/g,' ').trim()||'飼料',date:PC.today(),kcalPer100g:fd.kcalPer100g,gramsPerDay:fd.gramsPerDay,der:fd.der,factor:fd.factor,rer:fd.rer,notes:(fd.notes||'').trim(),source:'ai_vision',kcalSource:data.kcalSource||''});
      closeSheet(); PC.rerender(); toast('已存到「飲食／飼料」'); };
  });
}

function openStoolForm(p, data, img, source){
  const T=sp(p); const m=T.checkin.find(x=>x.k==='stool'||x.k==='droppings')||{k:'stool',n:'排便',t:'cat',opts:['正常','偏軟','腹瀉','偏硬','沒排便','有血']};
  const opts=m.opts.map(o=>Array.isArray(o)?o:o);
  const cur=data.stoolOption||'';
  const preview=img&&img.data?`<img class="ai-preview" alt="" src="data:${img.mime};base64,${img.data}">`:'';
  openSheet(`<div class="shead"><h2>便便型態紀錄</h2><button class="x" data-close>✕</button></div>
    ${Safety().disclaimerHtml()}
    ${preview}
    <p class="note">${esc(data.suggestNote||data.features&&data.features.join('、')||'請確認下面的選項後再存到今天的紀錄。')}</p>
    ${data.scoreRef?`<div class="meta">參考型態編號：${esc(data.scoreRef)}／7・信心：${esc({high:'高',medium:'中',low:'低'}[data.confidence]||data.confidence||'')}</div>`:''}
    <form id="sf"><div class="f"><label>${esc(m.n)}</label><div class="opt">${opts.map(o=>`<label><input type="radio" name="stool" value="${esc(o)}"${o===cur?' checked':''}><span>${esc(o)}</span></label>`).join('')}</div></div>
    <div class="f"><label>備註（選填）</label><textarea name="note" rows="2" maxlength="200">${esc(data.colorNote||'')}</textarea></div>
    <div class="meta">${esc(sourceLabel(source||'local'))}・這只是日常紀錄輔助，不是診斷。</div>
    <button class="btn full" type="submit">✓ 存到今天的紀錄</button></form>`, box=>{
    box.querySelector('#sf').onsubmit=async ev=>{ ev.preventDefault(); const fd=new FormData(ev.target); const stool=fd.get('stool'); if(!stool){ alert('請先選一個排便型態'); return; }
      const today=PC.today();
      const existing=PC.checkinsOf(p.id).filter(c=>c.at.slice(0,10)===today).pop();
      const metrics=Object.assign({}, existing&&existing.metrics||{}, {[m.k]:stool});
      await save('checkins', Object.assign({}, existing||{petId:p.id}, {petId:p.id, at:(existing&&existing.at)||new Date().toISOString(), metrics, note:(fd.get('note')||'').trim(), source:'ai_vision'}));
      closeSheet(); PC.rerender(); toast('已更新今天的排便紀錄'); };
  });
}

function renderBriefResult(r, p){
  const d=r.result||{};
  const basis='根據近 3 個月的體重、食慾、就診與疫苗紀錄。來源：'+sourceLabel(r.source, '', r.fallback);
  return `${Safety().disclaimerHtml()}
    ${fallbackBanner(r)}
    ${basisBlock(basis)}
    <div class="sec">重點變化</div><ul class="ai-list">${(d.keyChanges||[]).map(x=>`<li>${esc(x)}</li>`).join('')||'<li>尚未整理出額外重點</li>'}</ul>
    ${(d.timeline&&d.timeline.length)?`<div class="sec">異常觀察時間軸</div><ul class="timeline">${d.timeline.map(t=>`<li><b>${esc(t.d||'')}</b> ${esc(t.text||'')}</li>`).join('')}</ul>`:''}
    <div class="sec">建議詢問獸醫的問題</div><ol class="ai-list">${(d.questionsForVet||[]).map(q=>`<li>${esc(q)}</li>`).join('')}</ol>
    ${(d.bringToVisit&&d.bringToVisit.length)?`<div class="sec">看診可攜帶</div><ul class="ai-list">${d.bringToVisit.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
    <div class="meta">${esc(sourceLabel(r.source))}</div>`;
}

async function fillBrief(el, p, opts){
  if(!el||!p) return;
  const payload=Client().buildVetbriefPayload(p);
  const tr=await Client().getCached('trend', p.id);
  if(tr&&tr.result) payload.trend={level:tr.result.level,headline:tr.result.headline};
  const hash=Client().inputHash({module:'vetbrief',payload,hasImage:false});
  const cached=(!opts||!opts.skipCache)?await Client().readCache('vetbrief', p.id, hash):null;
  if(shouldUseCache(cached, opts)){ const r={ok:true,source:cached.source||'cache',result:cached.result,cached:true}; PC._aiBrief=r; paintBrief(el,p,r); return; }
  if(opts&&opts.cacheOnly) return;
  const run=beginUiRun();
  el.innerHTML=busyHtml('正在整理看診重點…');
  const r=await runModule('vetbrief', payload, null, p.id, opts);
  if(!isUiRun(run)||isAborted(r)) return;
  PC._aiBrief=r.ok?r:null;
  paintBrief(el,p,r);
}
function paintBrief(el,p,r){
  el.innerHTML=`<div class="card"><div class="sec-h"><h3>AI 重點整理</h3></div>${r.ok?renderBriefResult(r,p):failedHtml('目前無法連上雲端 AI，也暫時無法產生重點。下方事實摘要仍可使用。')}
    <div class="row" style="margin-top:8px"><button class="btn sm ghost" id="aiBriefRedo">重新整理</button></div></div>`;
  const redo=el.querySelector('#aiBriefRedo'); if(redo) redo.onclick=()=>withConsent(()=>fillBrief(el,p,{skipCache:true}));
}

function mountBrief(p, container){
  let host=container.querySelector('#aiBriefHost');
  if(!host){ host=document.createElement('div'); host.id='aiBriefHost'; container.insertBefore(host, container.firstChild); }
  host.innerHTML=`<div class="card"><div class="sec-h"><h3>AI 重點整理</h3></div>
    <div class="srcs">幫你抓出近 3 個月的變化，並列出看診時可以問獸醫的問題。下方仍是原本的事實摘要。</div>
    <label class="check" style="margin:8px 0"><input type="checkbox" id="aiFactsOnly"><span>僅匯出事實摘要（不含 AI 段落）</span></label>
    <button class="btn full" id="aiBriefGo">產生 AI 重點</button></div>`;
  const facts=host.querySelector('#aiFactsOnly');
  if(facts) facts.onchange=()=>{ PC._aiFactsOnly=facts.checked; };
  host.querySelector('#aiBriefGo').onclick=()=>withConsent(()=>fillBrief(host,p));
  fillBrief(host,p,{cacheOnly:true});
}

function briefForExport(){ return (!PC._aiFactsOnly && PC._aiBrief && PC._aiBrief.result) ? PC._aiBrief : null; }

function settingsButtonsHtml(){
  const loaded=PC.Demo&&PC.Demo.demoLoaded();
  const ic=(n)=> (PC.UI&&PC.UI.ico)?PC.UI.ico(n,22):'';
  return `${loaded
    ? `<button class="big-btn teal" id="demoClr">${ic('trash')} <span>清除範例毛孩<small>只刪除「範例・豆豆」，不影響你的真實資料</small></span></button>`
    : `<button class="big-btn teal" id="demoLoad">${ic('paw')} <span>體驗範例毛孩<small>載入虛構 12 歲貴賓犬，可一鍵清除</small></span></button>`}
   <button class="big-btn teal" id="aiRevoke">${ic('shield')} <span>AI 資料使用設定<small id="aiChoiceState">之後使用 AI 會再詢問一次</small></span></button>`;
}

async function bindSettings(box){
  const load=box.querySelector('#demoLoad');
  if(load) load.onclick=async()=>{ await PC.Demo.loadDemo(); closeSheet(); PC.rerender(); toast('已載入範例，可隨時在設定清除'); };
  const clr=box.querySelector('#demoClr');
  if(clr) clr.onclick=async()=>{ if(!confirm('清除範例毛孩「範例・豆豆」？你的真實資料不會被刪除。')) return; await PC.Demo.clearDemo(); closeSheet(); PC.rerender(); toast('已清除範例毛孩'); };
  const rev=box.querySelector('#aiRevoke');
  if(rev){
    consentState().then(st=>{ const el=rev.querySelector('#aiChoiceState'); if(!el) return;
      el.innerHTML=(st==='granted'?'目前：已同意使用 AI':st==='declined'?'目前：不使用 AI（只用手機上的規則）':'目前：尚未選擇')+'<br>點一下可重新選擇'; });
    rev.onclick=async()=>{ await Safety().revokeConsent(); closeSheet(); openConsent(null,null); };
  }
}

function emptyDemoBtn(){ return `<br><button class="btn ghost" id="demoEmpty">先看範例</button>`; }
async function bindEmptyDemo(btn){ if(!btn) return; btn.onclick=async()=>{ await PC.Demo.loadDemo(); PC.rerender(); toast('已載入範例，可隨時在設定清除'); }; }

PC.AIPrev={openCheckup,openFoodForm,openVision,mountTrendCard,mountPlanCard,mountBrief,fillTrend,fillPlan,fillBrief,renderTrendResult,renderPlanResult,renderBriefResult,briefForExport,settingsButtonsHtml,bindSettings,emptyDemoBtn,bindEmptyDemo,withConsent,consentState,openConsent,runModule,consentFieldsHtml,shouldUseCache,isCloudSource,sourceLabel,isLocalFallback};
})();
