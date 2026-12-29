/* © 2026 凱波工作室 Kaibo Studio
   AI 每週健康小結：每週一更新過去 7 天，備援鏈最後一層用本機規則。 */
(function(){
const PC=window.PC;
function Safety(){ return PC.AISafety; }
function Local(){ return PC.AILocal; }
function Client(){ return PC.AIClient; }
function cleanText(s){
  if(!Safety()||!Safety().sanitizeText) return s;
  const r=Safety().sanitizeText(s);
  return r&&typeof r==='object'?r.text:r;
}
function metaKey(petId, wid){ return 'weekly:'+petId+':'+wid; }

async function readWeek(petId, wid){
  if(!PC.DB||!PC.DB.meta) return null;
  return (await PC.DB.meta(metaKey(petId,wid)))||null;
}
async function writeWeek(petId, wid, row){
  if(!PC.DB||!PC.DB.setMeta) return;
  await PC.DB.setMeta(metaKey(petId,wid), row);
}

function basisOf(row, p){
  let ev='';
  if(Local()&&Local().evidenceText&&p){
    const cks=PC.checkinsOf?PC.checkinsOf(p.id):[];
    ev=Local().evidenceText({checkins:cks, window:7, alsoWindow:30, source:row&&row.source, fallback:(row&&row.fallback)||(row&&row.source==='local'&&!row.localOnly)});
  }
  if(PC.Observe&&PC.Observe.evidencePhrase&&p){
    const extra=PC.Observe.evidencePhrase((PC.S&&PC.S.carelogs)||[], p.id, 7);
    if(extra) ev=ev?ev+'、'+extra:extra;
  }
  return ev;
}
function cardHtml(row, p){
  const text=(row&&row.text)||'這一週的紀錄還不多，先多打卡幾天再來看小結。';
  const src=(Local()&&Local().sourcePhrase)?Local().sourcePhrase(row&&row.source, row&&row.fallback):(row&&row.source?({gemini:'雲端 AI',openrouter:'雲端 AI（備援）',groq:'雲端 AI（備援）',cloudflare:'雲端 AI（備援）',local:'目前使用本機規則分析',cache:'稍早的整理',trend:'AI 整理'}[row.source]||'整理'):'');
  const mascot=(PC.UI&&PC.UI.mascotSvg)?PC.UI.mascotSvg():'';
  const disc=Safety()&&Safety().disclaimerHtml?Safety().disclaimerHtml():'';
  const basis=basisOf(row,p);
  const showFail=row&&(row.fallback)&&!row.localOnly;
  const banner=showFail?'<div class="ai-fallback" role="status">目前使用本機規則分析。雲端 AI 暫時無法使用，整理結果仍可供參考，不是診斷。</div>':'';
  return '<section class="weekly-card" id="hWeekly" aria-label="本週健康小結">'
    +'<div class="wk-h"><div class="wk-mascot">'+mascot+'</div><div class="wk-k">波比的本週小結</div></div>'
    +'<p class="wk-t"></p>'
    +disc
    +banner
    +(basis?'<p class="ai-basis" data-ai-basis="1">這次參考了哪些資料：'+PC.esc(basis)+'</p>':'')
    +'<div class="meta">'+PC.esc((src?src:'')+(row&&row.at?('・'+(PC.fmtDT?PC.fmtDT(row.at):row.at)):'')+'・近 7 天與 30 天')+'</div>'
    +'</section>';
}

async function generate(p, opts){
  opts=opts||{};
  const now=opts.now?new Date(opts.now):new Date();
  const wid=Local().weekId(now);
  if(!opts.skipCache){
    const cached=await readWeek(p.id, wid);
    if(cached&&cached.text) return cached;
  }
  const rawCks=PC.checkinsOf?PC.checkinsOf(p.id):[];
  const localInput={checkins:rawCks, now:now.toISOString(), weightUnit:(PC.sp&&PC.sp(p).wUnit)||'kg', err:((PC.sp&&PC.sp(p).checkin||[]).find(m=>m.k==='weight')||{}).err};
  const payload=Client()&&Client().buildTrendPayload?Client().buildTrendPayload(p,30):localInput;
  payload.now=payload.now||now.toISOString();
  payload.weightUnit=payload.weightUnit||localInput.weightUnit;
  let out=Local().weekly(localInput);
  out.text=cleanText(out.text);
  // 有同意時走既有備援鏈（trend 模組、7 天），失敗則保留本機規則。
  try{
    const consented=Safety()&&Safety().getConsent?await Safety().getConsent():null;
    if(consented && consented.choice!=='declined' && PC.AIPrev&&PC.AIPrev.runModule && !opts.localOnly){
      const r=await PC.AIPrev.runModule('trend', payload, null, p.id, opts);
      if(r&&r.ok&&r.result){
        const f=Local().formatWeekly(r.result, localInput);
        if(f&&f.text){
          out={text:cleanText(f.text), level:f.level, source:r.source||f.source, windowDays:7};
        }
      }
    }
  }catch(e){}
  if(PC.Observe&&PC.Observe.weeklyLineFromState){
    const line=PC.Observe.weeklyLineFromState(p,7,now);
    if(line) out.text=(PC.Observe.appendWeeklyText?PC.Observe.appendWeeklyText(out.text,line): (out.text||'')+line);
    out.text=cleanText(out.text);
  }
  const row={text:out.text, level:out.level||'green', source:out.source||'local', weekId:wid, at:new Date().toISOString(), localOnly:!!opts.localOnly, fallback:!!(out.source==='local'&&!opts.localOnly)};
  await writeWeek(p.id, wid, row);
  return row;
}

function paint(host, row, p){
  if(!host) return;
  host.innerHTML=cardHtml(row,p);
  const t=host.querySelector('.wk-t');
  if(t) t.textContent=(row&&row.text)||'';
}

async function mount(root, p, opts){
  if(!root||!p||!Local()) return;
  let host=root.querySelector('#hWeekly');
  if(!host){
    host=document.createElement('div');
    host.id='hWeeklyHost';
    const tip=root.querySelector('.bobi-tip')||root.querySelector('#hGlance')||root.querySelector('.stamp-sec');
    if(tip&&tip.parentNode) tip.parentNode.insertBefore(host, tip.nextSibling);
    else {
      const pad=root.querySelector('.pad')||root;
      pad.appendChild(host);
    }
  }
  host.innerHTML='<section class="weekly-card" id="hWeekly"><div class="wk-k">波比的本週小結</div><div class="meta">整理近 7 天的紀錄…</div></section>';
  const row=await generate(p, opts);
  paint(host, row, p);
  return row;
}

PC.Weekly={generate, mount, paint, cardHtml, readWeek, weekKey:metaKey};
})();
