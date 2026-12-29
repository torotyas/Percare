/* © 2026 凱波工作室 Kaibo Studio
   快速觀察紀錄：一點先記、展開再寫細。措辭只用「觀察紀錄」，不含診斷語。
   資料只存在本機（IndexedDB carelogs / files）。 */
(function(root){
const WATER_LEVELS=[{id:'少',label:'偏少'},{id:'普通',label:'普通'},{id:'多',label:'偏多'}];
const STOOL_TYPES=[
  {id:'有排便',label:'有排便'},
  {id:'成形偏硬',label:'成形偏硬'},
  {id:'成形正常',label:'成形正常'},
  {id:'軟便',label:'軟便'},
  {id:'水便',label:'水便'},
  {id:'有黏液',label:'有黏液'},
  {id:'帶血絲',label:'帶血絲'}
];
const SYMPTOMS=[
  {id:'嘔吐',label:'嘔吐'},
  {id:'咳嗽',label:'咳嗽'},
  {id:'搔癢',label:'搔癢'},
  {id:'流鼻水',label:'流鼻水'},
  {id:'不太想動',label:'不太想動'},
  {id:'抓耳朵',label:'抓耳朵'},
  {id:'精神較差',label:'精神較差'}
];
const DIAG=/診斷|可能是|疾病|確診|治療建議|病徵|病灶/;
const QKEY=id=>'vetQ:'+id;

function ymd(d){
  const x=d instanceof Date?d:new Date(d);
  if(isNaN(+x)) return '';
  const p=n=>String(n).padStart(2,'0');
  return x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate());
}
function isObserve(l){ return !!(l&&(l.kind==='observe'||l.observeType)); }
function logsOf(list, petId, days, now){
  const n=now?new Date(now):new Date();
  const from=new Date(n.getFullYear(),n.getMonth(),n.getDate()-(Math.max(1,days||7)-1));
  const fk=ymd(from), tk=ymd(n);
  return (list||[]).filter(l=>isObserve(l)&&l.petId===petId&&ymd(l.at)>=fk&&ymd(l.at)<=tk)
    .sort((a,b)=>String(b.at).localeCompare(String(a.at)));
}
function todays(list, petId, type, now){
  const k=ymd(now||new Date());
  return (list||[]).filter(l=>isObserve(l)&&l.petId===petId&&l.observeType===type&&ymd(l.at)===k);
}
function sanitizeLine(s){
  return String(s||'').replace(DIAG,'觀察').trim();
}
function countBy(list, pred){ return list.filter(pred).length; }

function weeklyLine(list, petId, days, now){
  const L=logsOf(list, petId, days||7, now);
  if(!L.length) return '';
  const water=countBy(L,l=>l.observeType==='water');
  const stool=L.filter(l=>l.observeType==='stool');
  const typed=stool.filter(l=>l.stoolType&&l.stoolType!=='有排便');
  const typeBits=[];
  typed.forEach(l=>{ const k=l.stoolType; if(!typeBits.includes(k)) typeBits.push(k); });
  const sym={};
  L.forEach(l=>(l.symptoms||[]).forEach(s=>{ if(s&&s!=='沒有特別狀況') sym[s]=(sym[s]||0)+1; }));
  const none=countBy(L,l=>l.observeType==='symptom'&&(l.symptoms||[]).includes('沒有特別狀況')&&(l.symptoms||[]).length===1);
  const parts=[];
  if(water) parts.push('飲水 '+water+' 筆');
  if(stool.length){
    let s='排便 '+stool.length+' 筆';
    if(typeBits.length) s+='（其中有 '+typeBits.join('、')+'）';
    parts.push(s);
  }
  const sk=Object.keys(sym);
  if(sk.length) parts.push(sk.map(k=>k+' '+sym[k]+' 筆').join('、'));
  else if(none) parts.push('有 '+none+' 天記下「沒有特別狀況」');
  if(!parts.length) parts.push(L.length+' 筆');
  return sanitizeLine('近 '+(days||7)+' 天觀察紀錄：'+parts.join('、')+'。');
}

function evidencePhrase(list, petId, days, now){
  const n=logsOf(list, petId, days||7, now).length;
  if(!n) return '';
  return '觀察紀錄 '+n+' 筆';
}

function vetLines(list, petId, days, now){
  const line=weeklyLine(list, petId, days||30, now);
  const L=logsOf(list, petId, days||30, now);
  const out=[];
  if(line) out.push(line);
  const notes=L.filter(l=>l.note).slice(0,3).map(l=>{
    const when=String(l.at||'').slice(0,10);
    const what=l.observeType==='stool'?(l.stoolType||'排便'):l.observeType==='water'?('飲水'+(l.level?('・'+l.level):'')):(l.symptoms||[]).join('、')||'觀察';
    return sanitizeLine(when+'　'+what+'：'+l.note);
  });
  notes.forEach(n=>out.push(n));
  return out;
}

function observePhotos(list, petId, days, now){
  return logsOf(list, petId, days||30, now)
    .filter(l=>l.photoFileId&&(l.observeType==='stool'||(l.symptoms||[]).includes('嘔吐')||l.photoKind==='stool'||l.photoKind==='vomit'))
    .map(l=>({
      id:l.photoFileId,
      kind:l.photoKind||((l.symptoms||[]).includes('嘔吐')?'vomit':'stool'),
      at:l.at,
      caption:sanitizeLine((l.photoKind==='vomit'||(l.symptoms||[]).includes('嘔吐')?'嘔吐觀察':'排便觀察')+'・'+(String(l.at||'').slice(0,10))+(l.stoolType&&l.stoolType!=='有排便'?('・'+l.stoolType):''))
    }));
}

function defaultQuick(type){
  if(type==='water') return {observeType:'water', level:'普通', name:'觀察紀錄・飲水'};
  if(type==='stool') return {observeType:'stool', stoolType:'有排便', name:'觀察紀錄・排便'};
  if(type==='symptom') return {observeType:'symptom', symptoms:['沒有特別狀況'], name:'觀察紀錄・症狀'};
  return {observeType:type, name:'觀察紀錄'};
}

function buildLog(petId, data, at){
  const d=data||{};
  return {
    petId,
    kind:'observe',
    name:d.name||'觀察紀錄',
    observeType:d.observeType,
    level:d.level||'',
    ml:d.ml||'',
    stoolType:d.stoolType||'',
    symptoms:Array.isArray(d.symptoms)?d.symptoms.slice():[],
    photoFileId:d.photoFileId||'',
    photoKind:d.photoKind||'',
    note:sanitizeLine(d.note||''),
    at:(at instanceof Date?at:new Date(at||Date.now())).toISOString()
  };
}

function appendWeeklyText(text, line){
  if(!line) return text||'';
  const t=String(text||'').replace(/。+\s*$/,'');
  const s=sanitizeLine(String(line).replace(/。+\s*$/,''));
  if(!s) return t?t+'。':'';
  if(t&&t.indexOf(s)!==-1) return t+'。';
  return (t?t+'。':'')+s+'。';
}

function questionsOf(row){
  if(!row) return [];
  if(Array.isArray(row.questions)) return row.questions.map(q=>sanitizeLine(q)).filter(Boolean);
  if(typeof row.text==='string') return row.text.split(/\n+/).map(q=>sanitizeLine(q)).filter(Boolean);
  return [];
}

function getQuestionsFromMeta(meta){ return questionsOf(meta); }

function vetPackExtras(list, petId, days, now, questionRow){
  return {
    ownerQuestions:getQuestionsFromMeta(questionRow),
    observePhotos:observePhotos(list, petId, days, now),
    observeLines:vetLines(list, petId, days, now)
  };
}

/* ---- live app helpers ---- */
function list(){ return (root.PC&&root.PC.S&&root.PC.S.carelogs)||[]; }
function esc(s){ return (root.PC&&root.PC.esc)?root.PC.esc(s):String(s==null?'':s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }
function toast(msg){ if(root.PC&&root.PC.AI&&false){} const t=typeof document!=='undefined'&&document.getElementById('toast');
  if(root.PC&&typeof root.PC.go==='function'){ /* use existing toast in home if present */ }
  if(!t){ if(typeof document==='undefined') return; const n=document.createElement('div'); n.id='toast'; n.className='toast on'; n.textContent=msg; document.body.appendChild(n); setTimeout(()=>n.classList.remove('on'),2800); return; }
  t.textContent=msg; t.classList.add('on'); clearTimeout(t._pt); t._pt=setTimeout(()=>t.classList.remove('on'),2800);
}
// Prefer home toast if defined on window
function say(msg){
  if(typeof document==='undefined') return;
  const ev=root.PC;
  const fn=ev&&ev._toast;
  if(typeof fn==='function') return fn(msg);
  toast(msg);
}

async function saveLog(p, data){
  const PC=root.PC;
  const row=buildLog(p.id, data);
  if(!PC||!PC.save) return row;
  return PC.save('carelogs', row);
}

async function quickLog(p, type){
  const row=await saveLog(p, defaultQuick(type));
  const label=type==='water'?'飲水（普通）':type==='stool'?'排便': '沒有特別狀況';
  say('已記下今日'+label+'。想寫細可點展開。');
  return row;
}

async function getQuestions(petId){
  const PC=root.PC;
  if(!PC||!PC.DB||!PC.DB.meta) return [];
  return getQuestionsFromMeta(await PC.DB.meta(QKEY(petId)));
}
async function setQuestions(petId, questions){
  const PC=root.PC;
  const row={questions:(questions||[]).map(sanitizeLine).filter(Boolean), at:new Date().toISOString()};
  if(PC&&PC.DB&&PC.DB.setMeta) await PC.DB.setMeta(QKEY(petId), row);
  return row;
}

function weeklyLineFromState(p, days, now){
  if(!p) return '';
  return weeklyLine(list(), p.id, days, now);
}

function cardHtml(p){
  const PC=root.PC;
  const L=list();
  const done=t=>todays(L,p.id,t).length?' done':'';
  return '<section class="obs-card" id="hObserve" aria-label="觀察紀錄">'
    +'<div class="obs-h"><div><h3>觀察紀錄</h3><div class="ph-en">QUICK LOG</div></div>'
    +'<p class="meta">點一下先記下來，想寫細再展開。這裡是觀察，不是診斷。</p></div>'
    +'<div class="obs-quick">'
    +'<div class="obs-item"><button type="button" class="obs-btn'+done('water')+'" data-obs-quick="water">飲水</button><button type="button" class="obs-more" data-obs-open="water" aria-label="展開飲水細節">展開</button></div>'
    +'<div class="obs-item"><button type="button" class="obs-btn'+done('stool')+'" data-obs-quick="stool">排便</button><button type="button" class="obs-more" data-obs-open="stool" aria-label="展開排便分型與照片">展開</button></div>'
    +'<div class="obs-item"><button type="button" class="obs-btn'+done('symptom')+'" data-obs-quick="symptom">症狀觀察</button><button type="button" class="obs-more" data-obs-open="symptom" aria-label="展開症狀觀察細節">展開</button></div>'
    +'</div></section>';
}

function radioRow(name, opts, cur){
  return '<div class="opt">'+opts.map(o=>'<label><input type="radio" name="'+name+'" value="'+esc(o.id)+'"'+(cur===o.id?' checked':'')+'><span>'+esc(o.label)+'</span></label>').join('')+'</div>';
}

function openSheet(type, p){
  const PC=root.PC; if(!PC||!PC.openSheet) return;
  const today=todays(list(),p.id,type)[0]||{};
  let title='觀察紀錄', body='';
  if(type==='water'){
    title='觀察紀錄・飲水';
    body='<div class="f"><label>喝水量（觀察）</label>'+radioRow('level',WATER_LEVELS,today.level||'普通')+'</div>'
      +'<div class="f"><label>毫升（選填）</label><input name="ml" type="number" min="0" step="10" inputmode="numeric" value="'+esc(today.ml||'')+'" placeholder="例如 200"></div>';
  }else if(type==='stool'){
    title='觀察紀錄・排便分型';
    body='<div class="f"><label>今天的排便（觀察，不是診斷）</label>'+radioRow('stoolType',STOOL_TYPES,today.stoolType||'有排便')+'</div>'
      +'<div class="f"><label>照片（選填，只存在這台裝置）</label><input name="photo" type="file" accept="image/*"></div>'
      +'<div class="obs-prev meta" id="obsPrev"></div>';
  }else{
    title='觀察紀錄・症狀';
    const has=new Set(today.symptoms||[]);
    body='<p class="meta">勾選今天觀察到的狀況。這是飼主記錄，不是診斷。</p>'
      +'<div class="opt">'+SYMPTOMS.map(s=>'<label><input type="checkbox" name="sym" value="'+esc(s.id)+'"'+(has.has(s.id)?' checked':'')+'><span>'+esc(s.label)+'</span></label>').join('')+'</div>'
      +'<div class="f"><label><input type="checkbox" name="none" value="1"'+(has.has('沒有特別狀況')?' checked':'')+'> 今天看起來沒有特別狀況</label></div>'
      +'<div class="f"><label>若有嘔吐，可附上照片（只存在這台裝置）</label><input name="photo" type="file" accept="image/*"></div>';
  }
  body+='<div class="f"><label>備註（選填）</label><textarea name="note" rows="2" maxlength="300" placeholder="例如：早上吐了一次，已擦乾淨">'+esc(today.note||'')+'</textarea></div>';
  PC.openSheet('<div class="shead"><h2>'+esc(title)+'</h2><button class="x" data-close>✕</button></div><form id="obsf">'+body+'<button class="btn full" type="submit">儲存觀察紀錄</button></form>', box=>{
    const f=box.querySelector('#obsf');
    f.onsubmit=async e=>{
      e.preventDefault();
      const fd=new FormData(f);
      const data=defaultQuick(type);
      if(type==='water'){ data.level=fd.get('level')||'普通'; data.ml=(fd.get('ml')||'').trim(); }
      if(type==='stool'){ data.stoolType=fd.get('stoolType')||'有排便'; data.photoKind='stool'; }
      if(type==='symptom'){
        const none=!!fd.get('none');
        const ss=[...f.querySelectorAll('[name=sym]:checked')].map(i=>i.value);
        data.symptoms=ss.length?ss:(none?['沒有特別狀況']:[]);
        if(none&&!ss.length) data.symptoms=['沒有特別狀況'];
        if((data.symptoms||[]).includes('嘔吐')) data.photoKind='vomit';
      }
      data.note=fd.get('note')||'';
      const file=f.querySelector('[name=photo]')&&f.querySelector('[name=photo]').files[0];
      if(file&&PC.storeUpload){
        try{ data.photoFileId=await PC.storeUpload(file,p.id); }catch(err){ say('照片沒有存成：'+(err&&err.message||err)); }
      }
      await saveLog(p, data);
      PC.closeSheet();
      say('已儲存觀察紀錄。');
      if(PC.rerender) PC.rerender();
    };
  });
}

function mount(host, p){
  if(!host||!p) return;
  if(host.querySelector('#hObserve')) return;
  host.insertAdjacentHTML('afterbegin', cardHtml(p));
  const box=host.querySelector('#hObserve');
  if(!box) return;
  box.querySelectorAll('[data-obs-quick]').forEach(b=>b.onclick=async()=>{
    b.disabled=true;
    try{ await quickLog(p, b.dataset.obsQuick); if(root.PC&&root.PC.rerender) root.PC.rerender(); }
    finally{ b.disabled=false; }
  });
  box.querySelectorAll('[data-obs-open]').forEach(b=>b.onclick=()=>openSheet(b.dataset.obsOpen,p));
}

async function attachVetPack(pack, p){
  if(!pack||!p) return pack;
  const extras=vetPackExtras(list(), p.id, 30, new Date(), {questions:await getQuestions(p.id)});
  pack.ownerQuestions=extras.ownerQuestions;
  pack.observeLines=extras.observeLines;
  pack.observePhotos=extras.observePhotos;
  const PC=root.PC;
  if(PC&&PC.photoUrl){
    for(const ph of pack.observePhotos){
      try{ ph.url=await PC.photoUrl(ph.id); }catch(e){}
    }
  }
  return pack;
}

function bindVetEditor(ov, p, pack){
  if(!ov||!p) return;
  const ta=ov.querySelector('#vpOwnerQ');
  const saveBtn=ov.querySelector('#vpOwnerQSave');
  if(ta&&saveBtn){
    saveBtn.onclick=async()=>{
      const qs=ta.value.split(/\n+/).map(s=>s.trim()).filter(Boolean);
      await setQuestions(p.id, qs);
      pack.ownerQuestions=qs;
      const ul=ov.querySelector('#vpOwnerQList');
      if(ul) ul.innerHTML=qs.length?qs.map(q=>'<li>'+esc(q)+'</li>').join(''):'<div class="meta">尚未填寫</div>';
      say('已儲存想問獸醫的問題。列印時會一併印出。');
    };
  }
}

const API={
  WATER_LEVELS,STOOL_TYPES,SYMPTOMS,DIAG,QKEY,
  ymd,isObserve,logsOf,todays,sanitizeLine,weeklyLine,evidencePhrase,vetLines,
  observePhotos,defaultQuick,buildLog,appendWeeklyText,questionsOf,getQuestionsFromMeta,
  vetPackExtras,weeklyLineFromState,cardHtml,mount,quickLog,saveLog,openSheet,
  getQuestions,setQuestions,attachVetPack,bindVetEditor
};
if(root.PC) root.PC.Observe=API;
if(typeof module!=='undefined'&&module.exports) module.exports=API;
})(typeof window!=='undefined'?window:typeof global!=='undefined'?global:{});
