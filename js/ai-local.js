/* © 2026 凱波工作室 Kaibo Studio
   1.1.0 本地降級：趨勢規則、RER/DER、時程樣板、看診問題樣板。不呼叫網路。 */
(function(root){
function round(n,d){ const p=Math.pow(10,d==null?1:d); return Math.round(n*p)/p; }
function ageMonths(birthday, now){
  if(!birthday) return null;
  const d=new Date(birthday.length<=10?birthday+'T00:00:00':birthday);
  const n=now?new Date(now):new Date();
  if(isNaN(+d)) return null;
  return (n.getFullYear()-d.getFullYear())*12+n.getMonth()-d.getMonth()-(n.getDate()<d.getDate()?1:0);
}
function lifeStage(pet, months){
  const m=months!=null?months:ageMonths(pet&&pet.birthday);
  if(m==null) return 'unknown';
  if(m<12) return 'young';
  const species=pet&&pet.species;
  const size=(pet&&pet.attributes&&pet.attributes.size)||'';
  if(species==='dog') return m>=(size==='大型'?72:96)?'senior':'adult';
  if(species==='cat') return m>=132?'senior':'adult';
  return m>=96?'senior':'adult';
}
function derFactor(pet, activity){
  const ls=lifeStage(pet);
  const neutered=pet&&pet.attributes&&pet.attributes.neutered==='已結紮';
  const sp=pet&&pet.species;
  if(sp==='cat'){
    if(ls==='young') return 2.5;
    if(ls==='senior') return 1.1;
    return neutered?1.2:1.4;
  }
  if(ls==='young') return 2.0;
  if(ls==='senior') return 1.4;
  if(activity==='low') return 1.2;
  return neutered?1.6:1.8;
}
function toKg(value, unit){
  if(value==null||value==='') return null;
  const v=+value; if(!isFinite(v)||v<=0) return null;
  const u=String(unit||'kg').toLowerCase();
  if(u==='g'||u==='公克') return v/1000;
  return v;
}
function rerKcal(weightKg){
  if(!weightKg||weightKg<=0) return null;
  return round(70*Math.pow(weightKg,0.75),0);
}
function energyFromWeight(pet, weightValue, unit, activity){
  const kg=toKg(weightValue, unit|| (pet&&pet.weightUnit));
  const rer=rerKcal(kg);
  if(rer==null) return {rer:null,factor:null,der:null,gramsPerDay:null,weightKg:kg};
  const factor=derFactor(pet, activity);
  const der=round(rer*factor,0);
  return {rer,factor,der,weightKg:kg};
}
function gramsPerDay(der, kcalPer100g){
  if(!der||!kcalPer100g||kcalPer100g<=0) return null;
  return round(der/(kcalPer100g/100),0);
}
function hasProvidedMacro(m, keys){
  return keys.some(k=>{ const v=m&&m[k]; return v!=null && v!=='' && isFinite(+v); });
}
function estimateKcalPer100g(macros){
  const m=macros||{};
  // 沒有實際寫出的熱量來源成分時，不可把空值當 0、把其餘 100g 全算成碳水（會得到假的 350）。
  if(!hasProvidedMacro(m, ['protein','fat','carb'])) return null;
  const p=+m.protein||0, f=+m.fat||0, fiber=+m.fiber||0, moist=+m.moisture||0;
  let carb=m.carb!=null&&m.carb!==''?+m.carb:NaN;
  if(!isFinite(carb)){
    const rest=100-p-f-fiber-moist;
    carb=rest>0?rest:0;
  }
  if(p+f+carb<=0) return null;
  return {kcal:round(p*3.5+f*8.5+carb*3.5,0), carb:round(carb,1), source:'estimated_from_macros'};
}

function dstr(d){ const x=d instanceof Date?d:new Date(d); const p=n=>String(n).padStart(2,'0'); return x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate()); }
function daysBetween(a,b){ return Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/864e5); }

function localStats(checkins, windowDays, now, err){
  const end=now?new Date(now):new Date();
  const from=new Date(end); from.setDate(from.getDate()-(windowDays||30));
  const from7=new Date(end); from7.setDate(from7.getDate()-7);
  const list=(checkins||[]).filter(c=>c&&c.at&&new Date(c.at)>=from).sort((a,b)=>String(a.at).localeCompare(String(b.at)));
  const in7=list.filter(c=>new Date(c.at)>=from7);
  const wAll=list.filter(c=>c.metrics&&c.metrics.weight!=null&&c.metrics.weight!=='').map(c=>({at:c.at,v:+c.metrics.weight}));
  const w7=wAll.filter(x=>new Date(x.at)>=from7);
  const pct=(arr)=>{ if(arr.length<2) return null; const a=arr[0].v,b=arr[arr.length-1].v; if(!a) return null; const change=b-a; const e=err==null?0:err; if(Math.abs(change)<=e) return 0; return (change/a)*100; };
  const days=new Set(list.map(c=>dstr(c.at)));
  return {
    days:days.size,
    weightChangePct7:pct(w7),
    weightChangePct30:pct(wAll),
    weightFirst:wAll.length?wAll[0]:null,
    weightLast:wAll.length?wAll[wAll.length-1]:null,
    abnormalStoolDays7: new Set(in7.filter(c=>c.metrics&&c.metrics.stool&&c.metrics.stool!=='正常').map(c=>dstr(c.at))).size,
    bloodStool: in7.some(c=>c.metrics&&c.metrics.stool==='有血'),
    lowAppetiteDays7: new Set(in7.filter(c=>c.metrics&&c.metrics.appetite!=null&&+c.metrics.appetite<=1).map(c=>dstr(c.at))).size,
    noEatDays7: new Set(in7.filter(c=>c.metrics&&c.metrics.appetite!=null&&+c.metrics.appetite===0).map(c=>dstr(c.at))).size,
    lowActivityDays7: new Set(in7.filter(c=>c.metrics&&c.metrics.activity!=null&&+c.metrics.activity<=1).map(c=>dstr(c.at))).size,
    vomitTimes7: in7.filter(c=>c.metrics&&c.metrics.vomit).length,
    consecutiveLowAppetiteAndIssue: consecutiveLowWithIssue(in7)
  };
}
function consecutiveLowWithIssue(in7){
  const byDay={};
  in7.forEach(c=>{ const d=dstr(c.at); const cur=byDay[d]||{appetite:null,issue:false}; if(c.metrics&&c.metrics.appetite!=null) cur.appetite=Math.min(cur.appetite==null?99:+c.metrics.appetite,+c.metrics.appetite); if(c.metrics&&(c.metrics.vomit||(c.metrics.stool&&c.metrics.stool!=='正常'))) cur.issue=true; byDay[d]=cur; });
  const days=Object.keys(byDay).sort();
  let streak=0;
  for(const d of days){
    if(byDay[d].appetite!=null&&byDay[d].appetite<=1&&byDay[d].issue){ streak++; if(streak>=2) return true; }
    else streak=0;
  }
  return false;
}

function worse(a,b){ const o={green:0,yellow:1,red:2}; return (o[a]||0)>=(o[b]||0)?a:b; }

function trend(input){
  const windowDays=(input&&input.window)||30;
  const err=(input&&input.err)!=null?input.err:((input&&input.metricsDef||[]).find(m=>m.k==='weight')||{}).err;
  const st=input&&input.localStats?input.localStats:localStats(input&&input.checkins, windowDays, input&&input.now, err);
  const changes=[], observe=[], missing=st.days<3?['近 '+windowDays+' 天打卡少於 3 天']:[];
  let level='green';
  let sufficiency=st.days<3?'insufficient':st.days<7?'limited':'ok';

  const w30=st.weightChangePct30, w7=st.weightChangePct7;
  if(w30!=null&&Math.abs(w30)>=10){ level='red'; const dir=w30<0?'下降':'上升'; changes.push({metric:'weight',direction:w30<0?'down':'up',text:`近 30 天體重${dir}約 ${Math.abs(round(w30,1))}%`,since:st.weightFirst&&dstr(st.weightFirst.at)}); observe.push('固定時間量體重並記錄'); }
  else if((w30!=null&&Math.abs(w30)>=5)||(w7!=null&&Math.abs(w7)>=3)){ level=worse(level,'yellow'); const src=w30!=null&&Math.abs(w30)>=5?w30:w7; const days=w30!=null&&Math.abs(w30)>=5?30:7; const dir=src<0?'下降':'上升'; changes.push({metric:'weight',direction:src<0?'down':'up',text:`近 ${days} 天體重${dir}約 ${Math.abs(round(src,1))}%`,since:st.weightFirst&&dstr(st.weightFirst.at)}); observe.push('固定時間量體重並記錄'); }

  if(st.noEatDays7>=1){ level=worse(level,'yellow'); changes.push({metric:'appetite',direction:'down',text:'近 7 天有「沒吃」的紀錄',since:null}); observe.push('留意進食量是否持續偏少'); }
  else if(st.lowAppetiteDays7>=2){ level=worse(level,'yellow'); changes.push({metric:'appetite',direction:'down',text:`近 7 天有 ${st.lowAppetiteDays7} 天食慾偏低`,since:null}); observe.push('留意進食量是否持續偏少'); }

  if(st.lowActivityDays7>=2){ level=worse(level,'yellow'); changes.push({metric:'activity',direction:'down',text:`近 7 天有 ${st.lowActivityDays7} 天活動力偏低`,since:null}); observe.push('觀察精神與活動力變化'); }

  if(st.bloodStool){ level='red'; changes.push({metric:'stool',direction:'abnormal',text:'近 7 天有「有血」的排便紀錄',since:null}); }
  else if(st.abnormalStoolDays7>=3){ level=worse(level,'yellow'); changes.push({metric:'stool',direction:'abnormal',text:`近 7 天有 ${st.abnormalStoolDays7} 天排便不是「正常」`,since:null}); observe.push('持續記錄排便型態'); }

  if(st.vomitTimes7>=2){ level=worse(level,'yellow'); changes.push({metric:'vomit',direction:'abnormal',text:`近 7 天記錄到嘔吐 ${st.vomitTimes7} 次`,since:null}); }

  if(st.consecutiveLowAppetiteAndIssue){ level='red'; }

  if(sufficiency==='insufficient'){
    return {level:'green',headline:'紀錄還不夠，先多打卡幾天再看趨勢',changes:[],observeAtHome:['每天記錄體重、食慾、排便與活動力'],whenToContactVet:'若精神明顯變差或有急症跡象，請直接聯絡獸醫師或到「緊急」頁。',dataSufficiency:'insufficient',missing,source:'local'};
  }

  let headline='近 '+windowDays+' 天的紀錄看起來大致穩定';
  if(level==='red') headline=changes[0]?changes[0].text+'，建議盡快聯絡獸醫師': '近期有需要盡快與獸醫師討論的變化';
  else if(level==='yellow') headline=changes.map(c=>c.text).slice(0,2).join('；')||'近期有值得持續觀察的變化';

  if(!observe.length) observe.push('維持規律記錄，方便之後對照');
  const when=level==='red'?'建議盡快聯絡獸醫師。':level==='yellow'?'若變化持續或精神變差，建議盡快聯絡獸醫師。':'若之後出現明顯變化，再與獸醫師討論這段紀錄。';

  return {level,headline,changes,observeAtHome:observe,whenToContactVet:when,dataSufficiency:sufficiency,missing,source:'local'};
}

const RTYPES=['vaccine','deworm','heartworm','med','checkup','groom','habitat','custom'];
function monthsAgo(date, now){
  if(!date) return null;
  return daysBetween(date, dstr(now||new Date()))/30.4;
}
function plan(input){
  const pet=input&&input.pet||{};
  const now=input&&input.now?new Date(input.now):new Date();
  const month=input&&input.month|| (now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0'));
  const ls=lifeStage(pet, pet.ageMonths);
  const hist=input&&input.history||{};
  const existing=input&&input.existingReminders||[];
  const covered=t=>existing.some(r=>r.type===t||(r.title&&t&&r.title.includes(t)));
  const lastDate=(arr)=>arr&&arr.length?arr.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))[0]:null;
  const items=[];
  const add=(it)=>{ if(!RTYPES.includes(it.type)) it.type='custom'; items.push(it); };

  const checkupGap=ls==='senior'?180:365;
  const lastCk=lastDate(hist.checkup);
  const ckDays=lastCk&&lastCk.date?daysBetween(lastCk.date,dstr(now)):9999;
  if(ckDays>checkupGap && !existing.some(r=>r.type==='checkup'&&daysBetween(dstr(now),r.date)<=60)){
    add({id:'checkup-'+ls,type:'checkup',title:ls==='senior'?'高齡健康檢查（與獸醫討論頻率）':'定期健康檢查（與獸醫討論頻率）',why:lastCk?'距離上次健檢已超過建議的參考間隔，實際時程請依獸醫指示。':'尚無健檢紀錄，可與獸醫討論適合的檢查時程。',suggestDate:dstr(new Date(+now+14*864e5)),every:ls==='senior'?'6':'12',unit:'month',priority:'high',alreadyCovered:false});
  } else if(existing.some(r=>r.type==='checkup')){
    add({id:'checkup-covered',type:'checkup',title:'健康檢查',why:'已有相關提醒。',suggestDate:existing.find(r=>r.type==='checkup').date,every:'',unit:'month',priority:'normal',alreadyCovered:true});
  }

  const lastDew=lastDate(hist.deworm);
  const dewDays=lastDew&&lastDew.date?daysBetween(lastDew.date,dstr(now)):9999;
  if(dewDays>90 && !existing.some(r=>r.type==='deworm')){
    add({id:'deworm',type:'deworm',title:'體內外驅蟲（確認時程）',why:'上次驅蟲紀錄已超過約 3 個月，間隔請依獸醫指示確認。',suggestDate:dstr(now),every:'3',unit:'month',priority:'normal',alreadyCovered:false});
  } else if(existing.some(r=>r.type==='deworm')){
    add({id:'deworm-covered',type:'deworm',title:'驅蟲',why:'已有相關提醒。',suggestDate:existing.find(r=>r.type==='deworm').date,every:'',unit:'month',priority:'low',alreadyCovered:true});
  }

  const vacc=hist.vaccine||[];
  vacc.forEach((v,i)=>{
    if(v.nextDate && daysBetween(dstr(now), v.nextDate)<=60){
      const has=existing.some(r=>r.type==='vaccine'&&(r.title||'').includes(v.title||''));
      add({id:'vaccine-'+i,type:'vaccine',title:v.title||'疫苗',why:'紀錄上的下次日期將到，實際施打請依獸醫指示。',suggestDate:v.nextDate,every:'',unit:'year',priority:'high',alreadyCovered:has});
    }
  });

  if((pet.species==='dog'||pet.species==='cat') && !existing.some(r=>r.type==='heartworm') && ls!=='young'){
    const lastHw=lastDate(hist.heartworm);
    const hwDays=lastHw&&lastHw.date?daysBetween(lastHw.date,dstr(now)):9999;
    if(hwDays>40){
      add({id:'heartworm',type:'heartworm',title:'心絲蟲預防（確認是否需要）',why:'可與獸醫確認是否需要以及用藥間隔。',suggestDate:dstr(now),every:'1',unit:'month',priority:'normal',alreadyCovered:false});
    }
  } else if(existing.some(r=>r.type==='heartworm')){
    add({id:'heartworm-covered',type:'heartworm',title:'心絲蟲預防',why:'已有相關提醒。',suggestDate:existing.find(r=>r.type==='heartworm').date,every:'1',unit:'month',priority:'low',alreadyCovered:true});
  }

  if((pet.species==='dog'||pet.species==='cat') && (hist.dental&&hist.dental.brush30d||0)<8){
    add({id:'groom-teeth',type:'groom',title:'口腔清潔（居家照護）',why:'近 30 天刷牙紀錄較少，可與獸醫討論居家清潔方式。',suggestDate:dstr(now),every:'1',unit:'day',priority:'low',alreadyCovered:existing.some(r=>(r.title||'').includes('牙')||(r.title||'').includes('刷牙'))});
  }

  if(pet.species && pet.species!=='dog' && pet.species!=='cat'){
    add({id:'exotic-note',type:'custom',title:'諮詢熟悉該物種的獸醫',why:'本月建議以通用參考為主，時程請詢問熟悉此物種的獸醫。',suggestDate:dstr(new Date(+now+7*864e5)),every:'',unit:'month',priority:'normal',alreadyCovered:false});
  }

  const seniorTips=ls==='senior'?['家中地面防滑、留意活動量與食慾變化','定期記錄體重，方便看診時對照']:[]
  const summary=ls==='senior'?`高齡${pet.species==='cat'?'貓':'犬'}：本月重點是持續記錄與安排定期健康檢查。`:ls==='young'?`幼年階段：本月可與獸醫確認疫苗與驅蟲時程。`:`本月可核對既有疫苗、驅蟲與健檢時程。`;
  return {summary, items, seniorTips, month, source:'local'};
}

function vetbrief(input){
  const keyChanges=[], timeline=[], questions=[], bring=[];
  const st=input&&input.localStats|| (input?localStats(input.checkins||[], 90, input.now, 0.1):localStats([],90));
  if(st.weightChangePct30!=null&&Math.abs(st.weightChangePct30)>=3){
    const dir=st.weightChangePct30<0?'下降':'上升';
    keyChanges.push(`近期體重${dir}約 ${Math.abs(round(st.weightChangePct30,1))}%`);
    questions.push(`體重這段期間${dir}約 ${Math.abs(round(st.weightChangePct30,1))}%，需要調整飲食或做進一步檢查嗎？`);
  }
  if(st.lowAppetiteDays7>=2){ keyChanges.push('近期食慾偏低的天數增加'); questions.push('最近食慾有變化，在家應該觀察哪些狀況再回診？'); }
  if(st.abnormalStoolDays7>=2||st.bloodStool){ keyChanges.push('近期排便紀錄有別於「正常」'); questions.push('排便型態有變化，需要調整飲食或做檢查嗎？'); }
  if(st.vomitTimes7>=1){ keyChanges.push(`近期有嘔吐紀錄（${st.vomitTimes7} 次）`); questions.push('最近偶爾嘔吐，在家應該觀察哪些狀況再回診？'); }
  const pet=input&&input.pet||{};
  if(lifeStage(pet, pet.ageMonths)==='senior') questions.push('以牠的年齡，健康檢查建議多久一次？');
  const obs=input&&input.observations||[];
  obs.slice(-8).forEach(o=>{ if(o&&o.text) timeline.push({d:o.d||o.date,text:o.text,tag:'observation'}); });
  if(!keyChanges.length) keyChanges.push('近 3 個月已整理的事實資料如下，未另外抓到明顯的數字變化。');
  while(questions.length<3){
    const pool=['目前的飲食與份量需要調整嗎？','接下來的預防保健（疫苗、驅蟲、健檢）建議怎麼安排？','在家還有哪些日常觀察是看診時值得帶來討論的？'];
    const q=pool[questions.length]||pool[0];
    if(!questions.includes(q)) questions.push(q); else break;
  }
  const qs=questions.slice(0,5);
  bring.push('近期體重與日常紀錄（本摘要可列印）');
  if(input&&input.hasDiet) bring.push('目前飼料包裝或照片');
  return {keyChanges, timeline, questionsForVet:qs, bringToVisit:bring, source:'local'};
}


function weekId(now){
  const d=now instanceof Date?new Date(now):new Date(now||Date.now());
  const x=new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow=(x.getDay()+6)%7;
  const thu=new Date(x); thu.setDate(x.getDate()-dow+3);
  const year=thu.getFullYear();
  const jan4=new Date(year,0,4);
  const jan4dow=(jan4.getDay()+6)%7;
  const week1=new Date(jan4); week1.setDate(jan4.getDate()-jan4dow);
  const week=1+Math.round((x-week1)/864e5/7);
  return year+'-W'+String(week).padStart(2,'0');
}
function isMonday(now){
  return (now instanceof Date?now:new Date(now||Date.now())).getDay()===1;
}
function twoSentences(s){
  const parts=String(s||'').replace(/\s+/g,' ').split(/。+/).map(x=>x.trim()).filter(Boolean).slice(0,2);
  if(!parts.length) return '';
  return parts.join('。')+'。';
}
function weightArm(pct, days){
  if(pct==null) return null;
  if(Math.abs(pct)<1) return '近 '+days+' 天約持平';
  return '近 '+days+' 天'+(pct<0?'下降':'上升')+'約 '+Math.abs(round(pct,1))+'%';
}
/** 同時說明近 7 天與近 30 天，避免只寫「大致維持」卻與較長區間變化矛盾。 */
function weightPhrase(st, unit){
  const a=weightArm(st&&st.weightChangePct7, 7);
  const b=weightArm(st&&st.weightChangePct30, 30);
  if(a&&b) return a.replace(/^近 7 天/, '近 7 天體重')+'，'+b;
  if(a) return a.replace(/^近 7 天/, '近 7 天體重');
  if(b) return b.replace(/^近 30 天/, '近 30 天體重');
  if(st&&st.weightLast) return '近 7 天有記錄體重，最近一筆是 '+st.weightLast.v+' '+(unit||'kg');
  return '近 7 天還沒有體重紀錄';
}
function normalizeCheckins(list){
  return (list||[]).map(c=>{
    if(!c) return c;
    if(c.at&&c.metrics) return c;
    if(c.d) return {at:(c.d.length<=10?c.d+'T12:00:00':c.d), metrics:c.m||c.metrics||{}};
    return c;
  });
}
function weekly(input){
  const err=(input&&input.err)!=null?input.err:0.1;
  const raw=normalizeCheckins(input&&input.checkins);
  const st=raw.length?localStats(raw, 30, input&&input.now, err)
    :(input&&input.localStats?input.localStats:localStats([], 30, input&&input.now, err));
  const unit=(input&&input.pet&&input.pet.weightUnit)||(input&&input.weightUnit)||'kg';
  const bits=[weightPhrase(st, unit)];
  const eat=[];
  if(st.noEatDays7>=1) eat.push('有 '+st.noEatDays7+' 天記錄為「沒吃」');
  else if(st.lowAppetiteDays7>=1) eat.push('有 '+st.lowAppetiteDays7+' 天食慾偏低');
  else eat.push('有記錄的日子裡食慾多數看起來正常');
  if(st.bloodStool) eat.push('排便紀錄出現「有血」');
  else if(st.abnormalStoolDays7>=1) eat.push('有 '+st.abnormalStoolDays7+' 天排便不是「正常」');
  else eat.push('排便多數記錄為正常');
  if(st.lowActivityDays7>=2) eat.push('有 '+st.lowActivityDays7+' 天活動力偏低');
  else eat.push('活動力看起來大致如常');
  const text=twoSentences(bits[0]+'。'+eat.join('，')+'。');
  let level='green';
  const w7=st.weightChangePct7, w30=st.weightChangePct30;
  if(st.bloodStool||st.noEatDays7>=2||(w7!=null&&Math.abs(w7)>=10)||(w30!=null&&Math.abs(w30)>=10)) level='red';
  else if(st.lowAppetiteDays7>=2||st.abnormalStoolDays7>=2||st.lowActivityDays7>=2||(w7!=null&&Math.abs(w7)>=3)||(w30!=null&&Math.abs(w30)>=3)||st.noEatDays7>=1) level='yellow';
  return {text, level, source:'local', windowDays:7};
}
function formatWeekly(result, input){
  const loc=weekly(input||{});
  if(!result) return loc;
  if(input&&(input.checkins||input.localStats)){
    const w=(loc.text.split('。')[0]||'').trim();
    const extra=[];
    (result.changes||[]).forEach(c=>{
      const t=String((c&&c.text)||c||'').replace(/。+$/,'');
      if(!t||/體重/.test(t)) return;
      extra.push(t);
    });
    const second=extra[0]||(loc.text.split('。').filter(Boolean)[1]||'');
    const text=twoSentences([w,second].filter(Boolean).join('。'));
    return {text, level:worse(loc.level, result.level||'green'), source:result.source||loc.source, windowDays:7};
  }
  const parts=[];
  if(result.headline) parts.push(String(result.headline).replace(/。+$/,''));
  (result.changes||[]).slice(0,2).forEach(c=>{
    const t=String((c&&c.text)||c||'').replace(/。+$/,'');
    if(t && !parts.some(p=>p.includes(t.slice(0,8))||t.includes(p.slice(0,8)))) parts.push(t);
  });
  let text=twoSentences(parts.join('。'));
  if(!text) return loc;
  return {text, level:result.level||'green', source:result.source||'trend', windowDays:7};
}


function sourcePhrase(src, fallback){
  if(fallback || src==='local') return '目前使用本機規則分析';
  if(src==='gemini') return '雲端 AI';
  if(src==='openrouter'||src==='groq'||src==='cloudflare') return '雲端 AI（備援）';
  if(src==='cache') return '稍早的分析';
  if(src==='trend') return 'AI 整理';
  return '分析';
}
function ymd(d){
  const x=d instanceof Date?d:new Date(d);
  const p=n=>String(n).padStart(2,'0');
  return x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate());
}
function metricCounts(checkins, days, now){
  const checks=normalizeCheckins(checkins||[]);
  const n=now?new Date(now):new Date();
  const from=new Date(n.getFullYear(), n.getMonth(), n.getDate()-(Math.max(1,days)-1));
  const fromKey=ymd(from), toKey=ymd(n);
  const labels=[['weight','體重'],['appetite','食慾'],['stool','排便'],['activity','活動']];
  return labels.map(([key,lab])=>{
    const c=checks.filter(x=>{
      const k=ymd(x.at);
      return k>=fromKey && k<=toKey && x.metrics && x.metrics[key]!=null && x.metrics[key]!=='';
    }).length;
    return c?{key,label:lab,count:c}:null;
  }).filter(Boolean);
}
function evidenceText(opts){
  opts=opts||{};
  const win=opts.window||30;
  const parts=metricCounts(opts.checkins, win, opts.now);
  const src=sourcePhrase(opts.source, opts.fallback);
  let body;
  if(parts.length) body='根據近 '+win+' 天 '+parts.map(p=>p.count+' 筆'+p.label).join('、')+'紀錄';
  else body='根據近 '+win+' 天的紀錄，可分析的筆數還不多';
  if(opts.alsoWindow){
    const w=(metricCounts(opts.checkins, opts.alsoWindow, opts.now).find(p=>p.key==='weight'));
    if(w) body+='，並對照近 '+opts.alsoWindow+' 天 '+w.count+' 筆體重';
  }
  return body+'。來源：'+src;
}

const API={
  ageMonths, lifeStage, derFactor, toKg, rerKcal, energyFromWeight, gramsPerDay,
  estimateKcalPer100g, localStats, trend, plan, vetbrief, weekly, formatWeekly, weightPhrase, weightArm, normalizeCheckins, weekId, isMonday, twoSentences, RTYPES, dstr, daysBetween, round, sourcePhrase, metricCounts, evidenceText
};
if(typeof window!=='undefined'){ window.PC=window.PC||{}; window.PC.AILocal=API; }
if(typeof module!=='undefined'&&module.exports) module.exports=API;
})(typeof window!=='undefined'?window:typeof global!=='undefined'?global:{});
