/* © 2026 凱波工作室 Kaibo Studio
   把模型鬆散輸出整理成前端約定的 JSON 形狀。 */
'use strict';

const RTYPES = ['vaccine','deworm','heartworm','med','checkup','groom','habitat','custom'];

function asArr(v){
  if(v==null) return [];
  if(Array.isArray(v)) return v;
  if(typeof v==='string' && v.trim()) return [v.trim()];
  return [];
}
function num(v){
  if(v==null||v==='') return '';
  const n=parseFloat(String(v).replace(/[^\d.\-]/g,''));
  return isFinite(n)?n:'';
}

function trend(raw){
  const d=raw&&typeof raw==='object'?Object.assign({},raw):{};
  const changes=asArr(d.changes).map(c=>{
    if(c&&typeof c==='object') return {metric:c.metric||'',direction:c.direction||'',text:c.text||c.summary||c.observation||'',since:c.since||null};
    return {metric:'',direction:'',text:String(c),since:null};
  });
  let observe=asArr(d.observeAtHome||d.recommendations).map(x=>typeof x==='string'?x:(x&&(x.text||x.note)||''));
  observe=observe.filter(Boolean);
  if(!observe.length){
    observe=['固定時間記錄體重、進食、飲水與精神狀態','若變化持續或加重，盡早與獸醫討論'];
  }
  let when=d.whenToContactVet||'';
  if(!when){
    const hit=observe.find(s=>/獸醫/.test(s));
    when=hit|| (d.level==='red'?'建議盡快聯絡獸醫師。':'若變化持續或精神變差，建議盡快聯絡獸醫師。');
  }
  if(!changes.length){
    const extra=asArr(d.summary||d.headline);
    extra.forEach(text=>{ if(text) changes.push({metric:'',direction:'',text,since:null}); });
  }
  let level=d.level;
  if(level!=='green'&&level!=='yellow'&&level!=='red') level='yellow';
  return {
    level,
    headline:d.headline||d.summary||'已整理近期紀錄',
    changes,
    observeAtHome:observe,
    whenToContactVet:when,
    dataSufficiency:d.dataSufficiency||'ok',
    missing:asArr(d.missing)
  };
}

function plan(raw){
  if(Array.isArray(raw)) raw={items:raw};
  const d=raw&&typeof raw==='object'?Object.assign({},raw):{};
  const list=asArr(d.items||d.recommendations);
  const items=list.map((it,i)=>{
    const o=it&&typeof it==='object'?it:{title:String(it||'')};
    let type=o.type||'custom';
    if(!RTYPES.includes(type)) type='custom';
    let priority=o.priority||o.urgency||'normal';
    if(priority==='urgent') priority='high';
    if(priority!=='high'&&priority!=='low') priority='normal';
    return {
      id:o.id||('item-'+i),
      type,
      title:o.title||'照護提醒',
      why:o.why||o.note||o.reason||o.description||'',
      suggestDate:o.suggestDate||o.suggestedDate||o.date||'',
      every:o.every||'',
      unit:o.unit||'month',
      priority,
      alreadyCovered:!!o.alreadyCovered
    };
  });
  return {summary:d.summary||d.headline||'本月預防保健建議如下。', items, seniorTips:asArr(d.seniorTips)};
}


function normTitle(s){
  return String(s||'').toLowerCase().replace(/（[^）]*）|\([^)]*\)/g,'').replace(/\s+/g,'').trim();
}
function itemCoveredBy(it, reminders){
  const list=(reminders||[]).filter(r=>r&&!r.deletedAt);
  const type=it&&it.type||'';
  const typExact=['deworm','heartworm','checkup','habitat'];
  if(typExact.includes(type) && list.some(r=>r.type===type)) return true;
  const t=normTitle(it&&it.title);
  return list.some(r=>{
    if(type && typExact.includes(type) && r.type===type) return true;
    const rt=normTitle(r.title);
    if(type && (type==='vaccine'||type==='med'||type==='groom') && r.type===type){
      return !!(t && rt && (rt===t || rt.includes(t) || t.includes(rt)));
    }
    return !!(t && rt && t.length>=2 && rt.length>=2 && (rt===t || rt.includes(t) || t.includes(rt)));
  });
}
function coverPlanItems(items, reminders){
  return (items||[]).map(it=>{
    const covered=itemCoveredBy(it, reminders);
    return Object.assign({}, it, {alreadyCovered:!!(it.alreadyCovered||covered)});
  });
}

function vetbrief(raw){
  const d=raw&&typeof raw==='object'?Object.assign({},raw):{};
  let keyChanges=asArr(d.keyChanges).map(x=>typeof x==='string'?x:(x&&(x.text||x.summary)||'')).filter(Boolean);
  const timeline=asArr(d.timeline).map(t=>{
    if(typeof t==='string') return {d:'',text:t,tag:'observation'};
    return {d:t.d||t.date||'', text:t.text||t.event||t.note||'', tag:t.tag||'observation'};
  });
  if(!keyChanges.length) keyChanges=timeline.map(x=>x.text).filter(Boolean).slice(0,4);
  let qs=asArr(d.questionsForVet||d.questions).map(q=>typeof q==='string'?q:(q&&q.text||''));
  qs=qs.filter(Boolean);
  const pool=['目前的飲食與份量需要調整嗎？','接下來的預防保健（疫苗、驅蟲、健檢）建議怎麼安排？','在家還有哪些日常觀察是看診時值得帶來討論的？'];
  let i=0; while(qs.length<3&&i<pool.length){ if(!qs.includes(pool[i])) qs.push(pool[i]); i++; }
  qs=qs.slice(0,5);
  const bring=asArr(d.bringToVisit||d.itemsToBring).map(x=>typeof x==='string'?x:(x&&x.text||''));
  return {keyChanges:keyChanges.filter(Boolean), timeline, questionsForVet:qs, bringToVisit:bring.filter(Boolean)};
}

function visionFood(raw){
  const d=raw&&typeof raw==='object'?Object.assign({},raw):{};
  const p100=Object.assign({}, d.per100g||{});
  const printed=num(p100.kcal!=null&&p100.kcal!==''?p100.kcal:(d.caloriePer100g||d.kcalPer100g||d.kcal));
  if(p100.kcal==null||p100.kcal==='') p100.kcal=printed;
  let estimated=false;
  if(p100.kcal===''||p100.kcal==null){
    const p=num(p100.protein), f=num(p100.fat), fiber=num(p100.fiber), moist=num(p100.moisture);
    const hasEnergy=[p,f].some(v=>v!=='');
    if(hasEnergy){
      const pv=+p||0, fv=+f||0, fiberv=+fiber||0, moistv=+moist||0;
      const rest=100-pv-fv-fiberv-moistv;
      const carb=rest>0?rest:0;
      if(pv+fv+carb>0){ p100.kcal=Math.round(pv*3.5+fv*8.5+carb*3.5); estimated=true; }
    }
  }
  if(p100.protein==null) p100.protein=num(d.crudeProtein||d.protein);
  if(p100.fat==null) p100.fat=num(d.crudeFat||d.fat);
  if(p100.fiber==null) p100.fiber=num(d.fiber||d.crudeFiber);
  if(p100.moisture==null) p100.moisture=num(d.moisture||d.water);
  const product=Object.assign({}, d.product||{});
  if(!product.name) product.name=d.name||d.productName||'';
  let kcalSource;
  if(printed!==''&&printed!=null) kcalSource='label';
  else if(estimated||d.kcalSource==='estimated_from_macros') kcalSource='estimated_from_macros';
  else kcalSource='unreadable';
  return {
    product,
    per100g:p100,
    kcalSource,
    confidence:d.confidence||'medium',
    unreadable:asArr(d.unreadable),
    notes:asArr(d.notes)
  };
}

function visionStool(raw){
  const d=raw&&typeof raw==='object'?Object.assign({},raw):{};
  return {
    stoolOption:d.stoolOption||d.suggested||d.label||'',
    scoreRef:d.scoreRef||d.score||'',
    features:asArr(d.features),
    colorNote:d.colorNote||'',
    confidence:d.confidence||'medium',
    suggestNote:d.suggestNote||d.observation||'',
    photoQuality:d.photoQuality||'ok'
  };
}

function normalize(module, raw){
  if(module==='trend') return trend(raw);
  if(module==='plan') return plan(raw);
  if(module==='vetbrief') return vetbrief(raw);
  if(module==='vision_food') return visionFood(raw);
  if(module==='vision_stool') return visionStool(raw);
  return raw;
}

if(typeof module!=='undefined'&&module.exports) module.exports={normalize, trend, plan, vetbrief, visionFood, visionStool, RTYPES, coverPlanItems, itemCoveredBy};

if(typeof window!=='undefined'){
  window.PC=window.PC||{};
  window.PC.AINormalize={normalize, trend, plan, vetbrief, visionFood, visionStool, coverPlanItems, itemCoveredBy};
}
