/* © 2026 凱波工作室 Kaibo Studio
   首頁「下一件要做的事」：從疫苗、提醒與當日紀錄挑出最急的一件。 */
(function(root){
function dstr(d){
  const x=d instanceof Date?d:new Date(d);
  const p=n=>String(n).padStart(2,'0');
  return x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate());
}
function daysTo(date, today){
  if(!date) return null;
  return Math.round((new Date(date+'T00:00:00')-new Date(today+'T00:00:00'))/864e5);
}
const TYPE_NAMES={vaccine:'疫苗',deworm:'驅蟲',heartworm:'心絲蟲預防',med:'用藥',checkup:'健康檢查',groom:'美容／剪指甲',habitat:'環境清潔／換水',custom:'提醒'};

function remName(r){ return (r&& (r.title||TYPE_NAMES[r.type]))||'提醒'; }

function hasWeightToday(checkins, today){
  return (checkins||[]).some(c=>c&&c.at&&String(c.at).slice(0,10)===today && c.metrics&&c.metrics.weight!=null&&c.metrics.weight!=='');
}

/** 依緊急程度挑出一件。分數愈高愈急。 */
function pickNextAction(input){
  const today=input&&input.today?input.today:dstr(new Date());
  const cands=[];
  (input&&input.records||[]).forEach(r=>{
    if(!r||r.kind!=='vaccine'||!r.nextDate) return;
    const d=daysTo(r.nextDate, today);
    const name=r.title||'疫苗';
    if(d==null) return;
    if(d<0) cands.push({kind:'vaccine',go:'care',days:d,score:10000-d,label:name+'已逾期 '+(-d)+' 天',title:name});
    else if(d===0) cands.push({kind:'vaccine',go:'care',days:0,score:9000,label:name+'就是今天',title:name});
    else if(d<=30) cands.push({kind:'vaccine',go:'care',days:d,score:5000-d,label:name+'還有 '+d+' 天',title:name});
  });
  (input&&input.reminders||[]).forEach(r=>{
    if(!r||!r.date) return;
    const d=daysTo(r.date, today);
    const name=remName(r);
    if(d==null) return;
    if(d<0) cands.push({kind:'reminder',go:'care',days:d,score:11000-d,label:name+'已逾期 '+(-d)+' 天',title:name});
    else if(d===0) cands.push({kind:'reminder',go:'care',days:0,score:9500,label:name+'就是今天',title:name});
    else if(d<=7) cands.push({kind:'reminder',go:'care',days:d,score:6000-d,label:name+'還有 '+d+' 天',title:name});
  });
  const trackWeight=input&&input.hasWeightMetric===false?false:true;
  if(trackWeight && !hasWeightToday(input&&input.checkins, today)){
    cands.push({kind:'weight',go:'track',days:0,score:8000,label:'今天還沒記錄體重',title:'記錄體重'});
  }
  if(!cands.length){
    return {kind:'log',go:'track',days:null,score:0,label:'今天也把日常紀錄寫一下',title:'日常紀錄'};
  }
  cands.sort((a,b)=>b.score-a.score || (a.days==null?0:a.days)-(b.days==null?0:b.days));
  return cands[0];
}

function actionHtml(a, ico){
  if(!a) return '';
  const ic=ico?ico((a.kind==='weight'||a.kind==='log')?'clipboard':'calendar',18):'';
  return '<button type="button" class="next-act" id="hNextAct" data-go="'+a.go+'">'
    +'<span class="na-k">下一件要做的事</span>'
    +'<span class="na-row">'+ic+'<span class="na-t"></span>'+(ico?ico('chevron',16,'chev'):'')+'</span>'
    +'</button>';
}

function contextFor(p, PC, today){
  const pid=p&&p.id;
  const recs=(PC.recs&&pid)?PC.recs(pid): (PC.S&&PC.S.records||[]).filter(r=>r.petId===pid);
  const rems=(PC.S&&PC.S.reminders||[]).filter(r=>r.petId===pid);
  const cks=PC.checkinsOf&&pid?PC.checkinsOf(pid):[];
  let hasWeight=true;
  try{ const T=PC.sp&&PC.sp(p); hasWeight=!(T&&T.checkin&&!T.checkin.some(m=>m.k==='weight')); }catch(e){}
  return {today:today||(PC.today?PC.today():dstr(new Date())), records:recs, reminders:rems, checkins:cks, hasWeightMetric:hasWeight};
}

function mount(root, p, PC){
  if(!root||!p) return null;
  const idp=root.querySelector('#hPets')||root.querySelector('.id-page');
  if(!idp) return null;
  let el=root.querySelector('#hNextAct');
  const a=pickNextAction(contextFor(p, PC));
  const ico=PC.UI&&PC.UI.ico;
  const html=actionHtml(a, ico);
  if(el) el.outerHTML=html; else idp.insertAdjacentHTML('afterend', html);
  el=root.querySelector('#hNextAct');
  if(!el) return a;
  const label=el.querySelector('.na-t');
  if(label) label.textContent=a.label;
  el.onclick=e=>{ e.stopPropagation(); if(PC.go) PC.go(a.go); };
  return a;
}

const API={pickNextAction, hasWeightToday, daysTo, dstr, remName, actionHtml, contextFor, mount};
if(typeof window!=='undefined'){ window.PC=window.PC||{}; window.PC.NextAction=API; }
if(typeof module!=='undefined'&&module.exports) module.exports=API;
})(typeof window!=='undefined'?window:typeof global!=='undefined'?global:{});
