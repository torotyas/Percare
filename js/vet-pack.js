/* © 2026 凱波工作室 Kaibo Studio
   看診前一鍵整理：近 30 天必要資料一頁、可列印、QR 供獸醫掃描。資料最小化（條款 31–32）。 */
(function(root){
function dstr(d){
  const x=d instanceof Date?d:new Date(d);
  const p=n=>String(n).padStart(2,'0');
  return x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate());
}
function daysAgo(n, now){
  const d=now?new Date(now):new Date();
  d.setDate(d.getDate()-n);
  d.setHours(0,0,0,0);
  return d;
}
function speciesName(sp){
  return ({dog:'狗',cat:'貓',rabbit:'兔',bird:'鳥',other:'其他'}[sp]||sp||'');
}
function countDays(checkins, fromIso, pred){
  const days=new Set();
  (checkins||[]).forEach(c=>{
    if(!c||!c.at||c.at<fromIso) return;
    if(pred(c)) days.add(String(c.at).slice(0,10));
  });
  return days.size;
}

/** 只收畫面／QR／列印需要的欄位：不含晶片、主人電話、完整病歷、過敏與用藥全文。 */
function buildVetPack(input){
  const pet=input&&input.pet||{};
  const now=input&&input.now?new Date(input.now):new Date();
  const to=dstr(now);
  const from=dstr(daysAgo(30, now));
  const fromIso=new Date(from+'T00:00:00').toISOString();
  const Local=input.Local||(typeof window!=='undefined'&&window.PC&&window.PC.AILocal)||{};
  const st=Local.localStats?Local.localStats(input.checkins||[], 30, now, 0.1):{};
  const wPts=(input.checkins||[]).filter(c=>c&&c.at&&c.at>=fromIso&&c.metrics&&c.metrics.weight!=null&&c.metrics.weight!=='')
    .map(c=>({t:c.at,v:+c.metrics.weight})).sort((a,b)=>String(a.t).localeCompare(String(b.t)));
  const unit=input.weightUnit||pet.weightUnit||'kg';
  const first=wPts[0], last=wPts[wPts.length-1];
  let changePct=null;
  if(first&&last&&first.v){ changePct=Math.round(((last.v-first.v)/first.v)*1000)/10; }
  const vaccines=(input.records||[]).filter(r=>r&&r.kind==='vaccine').reduce((m,r)=>{
    const k=r.title||'疫苗';
    if(!m[k]||(r.date&&m[k].date<r.date)) m[k]={title:k,date:r.date||'',nextDate:r.nextDate||''};
    return m;
  },{});
  const rem=(input.reminders||[]).filter(r=>r&&r.date&&r.date>=from).slice().sort((a,b)=>a.date.localeCompare(b.date))
    .slice(0,6).map(r=>({title:r.title||r.type||'提醒',date:r.date,type:r.type||''}));
  const obs=[];
  (input.aiObservations||[]).forEach(x=>{ const t=String((x&&x.text)||x||'').trim(); if(t) obs.push(t); });
  (input.observeLines||[]).forEach(x=>{ const t=String((x&&x.text)||x||'').trim(); if(t && !obs.includes(t)) obs.push(t); });
  const disc=input.disclaimer||'';
  return {
    pet:{
      name:pet.name||'',
      species:pet.species||'',
      speciesLabel:speciesName(pet.species),
      breed:pet.breed||'',
      age:input.age||'',
      sex:(pet.sex&&pet.sex!=='未知')?pet.sex:''
    },
    period:{from,to},
    weight:{unit, first:first?{d:String(first.t).slice(0,10),v:first.v}:null, last:last?{d:String(last.t).slice(0,10),v:last.v}:null, changePct, points:wPts.map(p=>({d:String(p.t).slice(0,10),v:p.v}))},
    appetiteAbnormalDays: countDays(input.checkins, fromIso, c=>c.metrics&&c.metrics.appetite!=null&&+c.metrics.appetite<=1),
    stoolAbnormalDays: countDays(input.checkins, fromIso, c=>c.metrics&&c.metrics.stool&&c.metrics.stool!=='正常'),
    vaccines:Object.values(vaccines),
    reminders:rem,
    aiObservations:obs.slice(0,5),
    observeLines:(input.observeLines||[]).map(x=>String((x&&x.text)||x||'').trim()).filter(Boolean),
    ownerQuestions:(input.ownerQuestions||[]).map(q=>String(q||'').trim()).filter(Boolean).slice(0,8),
    observePhotos:(input.observePhotos||[]).map(ph=>({
      id:ph.id||ph.photoFileId||'',
      kind:ph.kind||'',
      at:ph.at||'',
      caption:ph.caption||'',
      url:ph.url||''
    })).filter(ph=>ph.id||ph.url).slice(0,8),
    disclaimer:disc,
    generatedAt:(now instanceof Date?now:new Date(now)).toISOString()
  };
}

function packKeys(pack){
  return pack?Object.keys(pack.pet||{}).concat(Object.keys(pack)).sort():[];
}

function assertMinimized(pack){
  const blob=JSON.stringify(pack);
  const forbidden=/phone|電話|email|地址|address|ownerName|chip|晶片|身分證|nationalId/i;
  return !forbidden.test(blob);
}

function qrText(pack){
  const p=pack.pet||{};
  const L=['【寵物健康護照・看診一頁摘要】',
    [p.name,p.speciesLabel,p.breed,p.age,p.sex].filter(Boolean).join('・'),
    '期間：'+pack.period.from+'～'+pack.period.to];
  const w=pack.weight||{};
  if(w.first&&w.last){
    const ch=w.changePct==null?'':('（約 '+(w.changePct>0?'+':'')+w.changePct+'%）');
    L.push('體重：'+w.first.v+' → '+w.last.v+' '+(w.unit||'kg')+ch);
  }else L.push('體重：近 30 天無紀錄');
  L.push('食慾偏低天數：'+pack.appetiteAbnormalDays+'；排便非正常天數：'+pack.stoolAbnormalDays);
  if(pack.vaccines&&pack.vaccines.length){
    L.push('疫苗：'+pack.vaccines.map(v=>v.title+(v.date?(' '+v.date):'')+(v.nextDate?(' 下次 '+v.nextDate):'')).join('；'));
  }else L.push('疫苗：無紀錄');
  if(pack.reminders&&pack.reminders.length){
    L.push('提醒：'+pack.reminders.map(r=>r.title+' '+r.date).join('；'));
  }
  if(pack.aiObservations&&pack.aiObservations.length){
    L.push('觀察：'+pack.aiObservations.join('；'));
  }
  if(pack.ownerQuestions&&pack.ownerQuestions.length){
    L.push('飼主想問：'+pack.ownerQuestions.join('；'));
  }
  L.push('僅含必要資料，非完整病歷。');
  // QR 容量有限：放第 35 條核心句；完整原文在畫面與列印頁。
  L.push('本作品提供之資訊僅供輔助參考，不能取代獸醫師之診斷、治療或專業建議。');
  return L.join('\n');
}

function spark(points, unit){
  if(!points||points.length<2) return '<div class="meta">體重點數不足，無法畫趨勢。</div>';
  const W=320,H=88,L=28,R=6,T=8,B=16;
  const ts=points.map(p=>+new Date(p.d||p.t));
  const vs=points.map(p=>p.v);
  const t0=Math.min(...ts), t1=Math.max(...ts);
  let lo=Math.min(...vs), hi=Math.max(...vs); const pd=(hi-lo)*0.2||0.5; lo-=pd; hi+=pd;
  const X=t=>L+(t-t0)/((t1-t0)||1)*(W-L-R), Y=v=>T+(hi-v)/(hi-lo)*(H-T-B);
  const path=points.map((p,i)=>(i?'L':'M')+X(+new Date(p.d||p.t))+' '+Y(p.v)).join(' ');
  return '<svg class="chart vp-chart" viewBox="0 0 '+W+' '+H+'" aria-label="近 30 天體重趨勢">'
    +'<path d="'+path+'" fill="none" stroke="#1d2a4a" stroke-width="2"/>'
    +points.map(p=>'<circle cx="'+X(+new Date(p.d||p.t))+'" cy="'+Y(p.v)+'" r="2.2" fill="#c9a24a"/>').join('')
    +'<text x="'+(L-3)+'" y="'+(Y(hi-pd)+3)+'" text-anchor="end">'+Math.round((hi-pd)*100)/100+'</text>'
    +'<text x="'+(L-3)+'" y="'+(Y(lo+pd)+3)+'" text-anchor="end">'+Math.round((lo+pd)*100)/100+'</text>'
    +'<text x="'+L+'" y="'+(H-3)+'">'+(points[0].d||'')+'</text>'
    +'<text x="'+(W-R)+'" y="'+(H-3)+'" text-anchor="end">'+(points[points.length-1].d||'')+' '+(unit||'')+'</text>'
    +'</svg>';
}


function ownerQ(pack, esc){
  const qs=pack.ownerQuestions||[];
  const list=qs.length?'<ul class="vp-list" id="vpOwnerQList">'+qs.map(q=>'<li>'+esc(q)+'</li>').join('')+'</ul>':'<div class="meta" id="vpOwnerQList">尚未填寫</div>';
  return '<section class="vp-sec" id="vpOwnerQSec"><h2>想問獸醫的問題</h2>'
    +list
    +'<div class="no-print vp-qedit"><label>飼主自己寫下想問的問題（一行一題，只存在這台裝置）</label>'
    +'<textarea id="vpOwnerQ" rows="3" maxlength="800" placeholder="例如：最近軟便要不要調整飼料？">'+esc(qs.join('\n'))+'</textarea>'
    +'<button type="button" class="btn sm" id="vpOwnerQSave">儲存到本頁與列印</button></div>'
    +'</section>';
}
function photoSec(pack, esc){
  const ph=pack.observePhotos||[];
  const figs=ph.length?ph.map(x=>{
    const src=x.url||'';
    const cap=esc(x.caption||((x.kind==='vomit'?'嘔吐觀察':'排便觀察')+(x.at?('・'+String(x.at).slice(0,10)):'')));
    return '<figure class="vp-photo">'+(src?('<img src="'+esc(src)+'" alt="'+cap+'">'):'<div class="meta">照片在本機，開啟摘要時載入</div>')+'<figcaption>'+cap+'</figcaption></figure>';
  }).join(''):'<div class="meta">沒有附上排便或嘔吐的觀察照片。照片只存在這台裝置，不會放進 QR。</div>';
  return '<section class="vp-sec" id="vpPhotoSec"><h2>排便／嘔吐觀察照片</h2><div class="vp-photos">'+figs+'</div><p class="srcs">照片只存在本機，列印時會印出，不會上傳或寫入 QR。</p></section>';
}

function renderHtml(pack, qrSvg, esc){
  esc=esc||(s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));
  const p=pack.pet, w=pack.weight;
  const wline=w.first&&w.last
    ? (w.first.v+' → '+w.last.v+' '+(w.unit||'kg')+(w.changePct!=null?('（約 '+(w.changePct>0?'+':'')+w.changePct+'%）'):''))
    : '近 30 天無體重紀錄';
  const vac=pack.vaccines.length
    ? '<ul class="vp-list">'+pack.vaccines.map(v=>'<li>'+esc(v.title)+(v.date?('・'+esc(v.date)):'')+(v.nextDate?('・下次 '+esc(v.nextDate)):'')+'</li>').join('')+'</ul>'
    : '<div class="meta">無紀錄</div>';
  const rem=pack.reminders.length
    ? '<ul class="vp-list">'+pack.reminders.map(r=>'<li>'+esc(r.title)+'・'+esc(r.date)+'</li>').join('')+'</ul>'
    : '<div class="meta">這段期間沒有到期提醒</div>';
  const obs=pack.aiObservations.length
    ? '<ul class="vp-list">'+pack.aiObservations.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>'
    : '<div class="meta">尚無 AI 觀察摘要</div>';
  const disc=pack.disclaimer
    ? '<div class="ai-disclaimer" role="note" data-ai-disclaimer="1"><p>'+esc(pack.disclaimer)+'</p></div>'
    : '';
  return '<article class="vet-pack-page" id="vetPackPage">'
    +'<header class="vp-head"><div class="vp-k">看診前一頁摘要</div>'
    +'<h1 id="vpTitle">'+esc(p.name||'毛孩')+'</h1>'
    +'<div class="vp-sub">'+esc([p.speciesLabel,p.breed,p.age,p.sex].filter(Boolean).join('・'))+'</div>'
    +'<div class="meta">期間 '+esc(pack.period.from)+' ～ '+esc(pack.period.to)+'</div></header>'
    +'<div class="vp-actions no-print"><button type="button" class="btn" id="vpShowQr">給獸醫掃描</button></div>'
    +disc
    +'<section class="vp-sec"><h2>體重趨勢</h2><p class="vp-lead">'+esc(wline)+'</p>'+spark(w.points,w.unit)+'</section>'
    +'<section class="vp-sec"><h2>食慾／排便</h2>'
    +'<div class="vp-stats"><div><b>'+pack.appetiteAbnormalDays+'</b><span>天食慾偏低</span></div>'
    +'<div><b>'+pack.stoolAbnormalDays+'</b><span>天排便非正常</span></div></div></section>'
    +'<section class="vp-sec"><h2>疫苗</h2>'+vac+'</section>'
    +'<section class="vp-sec"><h2>提醒</h2>'+rem+'</section>'
    +'<section class="vp-sec"><h2>AI 觀察摘要</h2>'+obs+'</section>'
    +ownerQ(pack, esc)
    +photoSec(pack, esc)
    +'<section class="vp-qr-print print-only"><h2>給獸醫掃描</h2>'
    +'<div class="vp-qrbox">'+(qrSvg||'')+'</div>'
    +'<p class="srcs">QR 只放這一頁的必要事實與條款 35 核心句，不含晶片、電話或完整病歷。完整第 35 條在本頁。</p></section>'
    +'</article>';
}

function makeQr(text){
  if(typeof qrcode==='undefined') return null;
  if(qrcode.stringToBytesFuncs&&qrcode.stringToBytesFuncs['UTF-8']) qrcode.stringToBytes=qrcode.stringToBytesFuncs['UTF-8'];
  const q=qrcode(0,'M'); q.addData(text,'Byte'); q.make();
  return q;
}
function makeQrSvg(text){
  try{
    const q=makeQr(text); if(!q) return '<div class="meta">無法產生 QR</div>';
    const n=q.getModuleCount(), quiet=4, s=n+quiet*2;
    let rects='';
    for(let r=0;r<n;r++) for(let c=0;c<n;c++) if(q.isDark(r,c)) rects+='<rect x="'+(c+quiet)+'" y="'+(r+quiet)+'" width="1" height="1"/>';
    return '<svg class="vp-qr-svg" viewBox="0 0 '+s+' '+s+'" aria-label="看診摘要 QR">'+rects+'</svg>';
  }catch(e){ return '<div class="meta">QR 內容過長，請改列印本頁。</div>'; }
}
/** 整數格點 canvas，避免 SVG 縮放造成手機掃不到。 */
function makeQrImgHtml(text, modulePx){
  try{
    const q=makeQr(text); if(!q || typeof document==='undefined') return makeQrSvg(text);
    const n=q.getModuleCount(), quiet=4, px=modulePx||8;
    const s=(n+quiet*2)*px;
    const c=document.createElement('canvas');
    c.width=c.height=s;
    const x=c.getContext('2d');
    x.fillStyle='#fff'; x.fillRect(0,0,s,s);
    x.fillStyle='#1d2a4a';
    for(let r=0;r<n;r++) for(let col=0;col<n;col++) if(q.isDark(r,col)) x.fillRect((col+quiet)*px,(r+quiet)*px,px,px);
    return '<img class="vp-qr-img" alt="看診摘要 QR" width="'+s+'" height="'+s+'" src="'+c.toDataURL('image/png')+'">';
  }catch(e){ return makeQrSvg(text); }
}

function buildFromApp(p, PC){
  const Safety=PC.AISafety||{};
  const recs=PC.recs?PC.recs(p.id):(PC.S&&PC.S.records||[]).filter(r=>r.petId===p.id);
  const rems=(PC.S&&PC.S.reminders||[]).filter(r=>r.petId===p.id);
  const cks=PC.checkinsOf?PC.checkinsOf(p.id):[];
  const obs=[];
  const brief=PC.AIPrev&&PC.AIPrev.briefForExport&&PC.AIPrev.briefForExport();
  if(brief&&brief.result){
    (brief.result.keyChanges||[]).forEach(t=>obs.push(t));
  }
  const cached=PC._aiBrief&&PC._aiBrief.result;
  if(!obs.length&&cached){ (cached.keyChanges||[]).forEach(t=>obs.push(t)); }
  if(!obs.length && PC.AILocal && PC.AIClient && PC.AIClient.buildTrendPayload){
    try{
      const tr=PC.AILocal.trend(PC.AIClient.buildTrendPayload(p,30));
      const seen=[];
      const add=x=>{ const s=String(x||'').trim(); if(!s) return;
        if(seen.some(u=>u.includes(s)||s.includes(u))) return; seen.push(s); };
      if(tr&&tr.headline) add(tr.headline);
      (tr&&tr.changes||[]).forEach(c=>add((c&&c.text)||c));
      seen.slice(0,3).forEach(s=>obs.push(s));
    }catch(e){}
  }
  let ownerQuestions=[], observePhotos=[], observeLines=[];
  if(PC.Observe&&PC.Observe.vetPackExtras){
    const ex=PC.Observe.vetPackExtras((PC.S&&PC.S.carelogs)||[], p.id, 30, new Date(), {questions:p._vetQuestions||[]});
    ownerQuestions=ex.ownerQuestions; observePhotos=ex.observePhotos; observeLines=ex.observeLines;
  }
  return buildVetPack({
    pet:p,
    checkins:cks,
    records:recs,
    reminders:rems,
    weightUnit:(PC.sp&&PC.sp(p).wUnit)||'kg',
    age:PC.age&&p.birthday?PC.age(p.birthday):'',
    aiObservations:obs,
    observeLines,
    ownerQuestions,
    observePhotos,
    disclaimer:Safety.DISCLAIMER||'',
    now:new Date(),
    Local:PC.AILocal
  });
}

function openOverlay(html, PC){
  let ov=document.getElementById('vetPackOv');
  if(!ov){
    ov=document.createElement('div');
    ov.id='vetPackOv';
    ov.className='vet-pack-ov';
    document.body.appendChild(ov);
  }
  ov.innerHTML='<div class="vet-pack-box" role="dialog" aria-modal="true" aria-labelledby="vpTitle">'
    +'<div class="vp-toolbar no-print">'
    +'<button type="button" class="btn sm ghost" id="vpClose">關閉</button>'
    +'<div class="vp-tools"><button type="button" class="btn sm" id="vpPrint">列印</button></div>'
    +'</div>'+html+'</div>'
    +'<div id="vpQrModal" class="vp-qr-modal" hidden>'
    +'<div class="vp-qr-dialog" role="dialog" aria-modal="true" aria-labelledby="vpQrTitle">'
    +'<h2 id="vpQrTitle">給獸醫掃描</h2>'
    +'<div class="vp-qrbox vp-qr-lg">'+(ov._qrSvg||'')+'</div>'
    +'<p class="srcs">用手機相機掃描。只含這一頁的必要事實與條款 35 核心句，不含晶片、電話或完整病歷。</p>'
    +'<button type="button" class="btn full" id="vpQrClose">關閉</button>'
    +'</div></div>';
  ov.classList.add('on');
  document.body.classList.add('vetpack-open');
  const close=()=>{ closeQr(); ov.classList.remove('on'); document.body.classList.remove('vetpack-open','printing'); };
  ov.querySelector('#vpClose').onclick=close;
  ov.addEventListener('click',e=>{ if(e.target===ov) close(); });
  ov.querySelector('#vpPrint').onclick=()=>{
    closeQr();
    document.body.classList.add('printing');
    window.print();
    setTimeout(()=>document.body.classList.remove('printing'),500);
  };
  const show=ov.querySelector('#vpShowQr');
  if(show) show.onclick=e=>{ e.preventDefault(); openQr(); };
  const qclose=ov.querySelector('#vpQrClose');
  if(qclose) qclose.onclick=e=>{ e.stopPropagation(); closeQr(); };
  const modal=ov.querySelector('#vpQrModal');
  if(modal) modal.addEventListener('click',e=>{ if(e.target===modal) closeQr(); });
  return ov;
}

function openQr(){
  const modal=document.getElementById('vpQrModal');
  if(!modal) return false;
  modal.hidden=false;
  modal.classList.add('on');
  document.body.classList.add('vpqr-open');
  return true;
}
function closeQr(){
  const modal=document.getElementById('vpQrModal');
  if(!modal) return;
  modal.hidden=true;
  modal.classList.remove('on');
  document.body.classList.remove('vpqr-open');
}

async function open(){
  const PC=window.PC;
  const p=PC.pet&&PC.pet();
  if(!p){ if(PC.go) PC.go('pets'); return; }
  if(PC.Observe&&PC.Observe.getQuestions) p._vetQuestions=await PC.Observe.getQuestions(p.id);
  const pack=buildFromApp(p, PC);
  if(PC.Observe&&PC.Observe.attachVetPack) await PC.Observe.attachVetPack(pack, p);
  const text=qrText(pack);
  const qrHtml=makeQrImgHtml(text, 8);
  const html=renderHtml(pack, qrHtml, PC.esc);
  let ov=document.getElementById('vetPackOv');
  if(!ov){ ov=document.createElement('div'); ov.id='vetPackOv'; ov.className='vet-pack-ov'; document.body.appendChild(ov); }
  ov._qrSvg=qrHtml;
  ov._qrText=text;
  const node=openOverlay(html, PC);
  if(PC.Observe&&PC.Observe.bindVetEditor) PC.Observe.bindVetEditor(node, p, pack);
  return node;
}

const API={buildVetPack, qrText, renderHtml, assertMinimized, packKeys, makeQrSvg, makeQrImgHtml, spark, open, openQr, closeQr, buildFromApp, daysAgo, countDays};
if(typeof window!=='undefined'){ window.PC=window.PC||{}; window.PC.VetPack=API; }
if(typeof module!=='undefined'&&module.exports) module.exports=API;
})(typeof window!=='undefined'?window:typeof global!=='undefined'?global:{});
