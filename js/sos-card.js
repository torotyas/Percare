/* © 2026 凱波工作室 Kaibo Studio
   SOS 緊急卡：過敏、用藥、血型、慢性狀況由飼主決定要不要顯示。
   晶片與電話預設不顯示，也不放進 QR（條款 31–32）。 */
(function(root){
const DEFAULT_VIS={allergy:true,medication:true,blood:true,condition:true,chip:false,phone:false};
const KEYS=['allergy','medication','blood','condition','chip','phone'];
const LABELS={allergy:'過敏',medication:'用藥',blood:'血型',condition:'慢性狀況',chip:'晶片號碼',phone:'電話'};
const FORBIDDEN=/phone|電話|email|地址|address|ownerName|chip|晶片|身分證|nationalId/i;

function visibility(stored){
  const v={...DEFAULT_VIS};
  if(stored&&typeof stored==='object'){
    KEYS.forEach(k=>{ if(typeof stored[k]==='boolean') v[k]=stored[k]; });
  }
  return v;
}

function recsOf(p, kind, PC){
  const id=p&&p.id;
  if(PC&&PC.recs&&id) return PC.recs(id, kind)||[];
  const all=(PC&&PC.S&&PC.S.records)||[];
  return all.filter(r=>r&&r.petId===id&&r.kind===kind);
}

function fieldValue(key, p, vis, PC, settings){
  if(!vis[key]) return null;
  if(key==='allergy'){
    const rows=recsOf(p,'allergy',PC);
    const t=rows.map(r=>[r.title,r.reaction,r.severity].filter(Boolean).join('・')).filter(Boolean);
    return t.length?t.join('、'):'無紀錄（不代表沒有過敏）';
  }
  if(key==='medication'){
    const today=(PC&&PC.today)?PC.today():new Date().toISOString().slice(0,10);
    const rows=recsOf(p,'medication',PC).filter(r=>!r.endDate||r.endDate>=today);
    const t=rows.map(r=>[r.title,r.dose,r.freq].filter(Boolean).join('・')).filter(Boolean);
    return t.length?t.join('、'):'無進行中用藥紀錄';
  }
  if(key==='blood') return (p&&p.bloodType)||'未填寫';
  if(key==='condition'){
    const rows=recsOf(p,'condition',PC).filter(r=>r.status!=='已痊癒');
    const t=rows.map(r=>[r.title,r.status].filter(Boolean).join('・')).filter(Boolean);
    return t.length?t.join('、'):'無紀錄';
  }
  if(key==='chip') return (p&&p.chip)||'未登錄';
  if(key==='phone'){
    const pass=(p&&p.passport)||{};
    const st=settings||{};
    const bits=[pass.phone, st.vetPhone&&('醫院 '+st.vetPhone), st.erPhone&&('急診 '+st.erPhone)].filter(Boolean);
    return bits.length?bits.join('、'):'未填寫';
  }
  return null;
}

function cardFields(p, vis, PC, settings){
  const v=visibility(vis);
  const items=[];
  KEYS.forEach(key=>{
    const value=fieldValue(key,p,v,PC,settings);
    if(value==null) return;
    items.push({key,label:LABELS[key],value,sensitive:key==='chip'||key==='phone'});
  });
  return {name:(p&&p.name)||'毛孩', vis:v, items};
}

function qrText(fields){
  const f=fields||{items:[]};
  const L=['【寵物健康護照・緊急卡】', f.name||''];
  (f.items||[]).forEach(it=>{
    if(it.sensitive) return;
    if(it.key==='chip'||it.key==='phone') return;
    L.push(it.label+'：'+it.value);
  });
  L.push('僅含飼主選擇公開的資料。');
  L.push('本作品提供之資訊僅供輔助參考，不能取代獸醫師之診斷、治療或專業建議。');
  return L.join('\n');
}

function assertQrSafe(text){
  return !FORBIDDEN.test(String(text||''));
}

function pageHtml(p, vis, PC, settings){
  const esc=(PC&&PC.esc)?PC.esc:(s=>String(s==null?'':s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])));
  const f=cardFields(p, vis, PC, settings);
  const items=f.items.length
    ? f.items.map(it=>'<div class="sos-card-row"><div class="k">'+esc(it.label)+'</div><div class="v">'+esc(it.value)+'</div></div>').join('')
    : '<div class="meta">目前沒有選擇要顯示的項目。可在下方勾選。</div>';
  const toggles=KEYS.map(k=>{
    const on=f.vis[k];
    const warn=(k==='chip'||k==='phone')?' <span class="sub">預設關閉，不會放進 QR</span>':'';
    return '<label class="check"><input type="checkbox" data-sos-vis="'+k+'"'+(on?' checked':'')+'><span>'+esc(LABELS[k])+warn+'</span></label>';
  }).join('');
  return '<section class="sos-ecard" id="sosEcard" aria-label="緊急卡">'
    +'<div class="obs-h"><div><h3>緊急卡</h3><div class="ph-en">EMERGENCY CARD</div></div>'
    +'<p class="meta">給現場人員看的重點。晶片與電話預設不顯示，也不會放進 QR（條款 31–32）。</p></div>'
    +'<div class="sos-card-body">'+items+'</div>'
    +'<div class="f"><label>血型（選填，由飼主自行填寫）</label>'
    +'<form id="sosBloodF" class="sos-blood-f"><input name="bloodType" maxlength="20" value="'+esc((p&&p.bloodType)||'')+'" placeholder="例如 DEA 1.1＋"><button class="btn sm" type="submit">儲存</button></form></div>'
    +'<div class="sos-vis"><div class="meta">要顯示在緊急卡上的項目</div>'+toggles+'</div>'
    +'</section>';
}

async function loadVis(petId){
  const PC=root.PC;
  if(!PC||!PC.DB||!PC.DB.meta||!petId) return visibility();
  return visibility(await PC.DB.meta('sosCard:'+petId));
}
async function saveVis(petId, vis){
  const PC=root.PC;
  const v=visibility(vis);
  if(PC&&PC.DB&&PC.DB.setMeta) await PC.DB.setMeta('sosCard:'+petId, v);
  return v;
}

function bind(rootEl, p, rerender){
  const PC=root.PC; if(!rootEl||!p) return;
  rootEl.querySelectorAll('[data-sos-vis]').forEach(inp=>{
    inp.onchange=async()=>{
      const cur=await loadVis(p.id);
      cur[inp.dataset.sosVis]=!!inp.checked;
      await saveVis(p.id, cur);
      if(rerender) rerender();
    };
  });
  const f=rootEl.querySelector('#sosBloodF');
  if(f) f.onsubmit=async e=>{
    e.preventDefault();
    const val=(f.bloodType.value||'').trim();
    if(PC&&PC.save){ p.bloodType=val; await PC.save('pets', p); }
    if(rerender) rerender();
  };
}

const API={DEFAULT_VIS,KEYS,LABELS,visibility,fieldValue,cardFields,qrText,assertQrSafe,pageHtml,loadVis,saveVis,bind};
if(root.PC) root.PC.SosCard=API;
if(typeof module!=='undefined'&&module.exports) module.exports=API;
})(typeof window!=='undefined'?window:typeof global!=='undefined'?global:{});
