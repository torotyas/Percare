/* © 2026 凱波工作室 Kaibo Studio
   1.1.0 合規：第 35 條原文、禁語過濾、AI 同意狀態。可在瀏覽器與 Node 測試中載入。 */
(function(root){
const DISCLAIMER='本作品提供之資訊僅供輔助參考，不能取代獸醫師之診斷、治療或專業建議。貓犬之健康與營養需求可能因個體狀況而異，如有健康疑慮或需要調整飲食與照護方式，請諮詢合格獸醫師。';
const ALLOWED=[
  DISCLAIMER,
  '不能取代獸醫師之診斷、治療或專業建議',
  '不能取代獸醫師之診斷、治療或專業建議。',
  '請諮詢合格獸醫師',
  '請諮詢合格獸醫師。',
  '僅供輔助參考',
  '建議盡快聯絡獸醫師',
  '建議盡快聯絡獸醫師。',
  '建議與獸醫師討論',
  '這部分建議與獸醫師討論。'
];
const FORBIDDEN=[
  /確診/,
  /治癒/,
  /根治/,
  /療效/,
  /處方/,
  /保證/,
  /一定會/,
  /不用看醫生/,
  /不需要就醫/,
  /取代獸醫/,
  /預防.{0,8}(疾病|病症|症候群|症狀|問題|感染|發炎|損傷|曬傷|傷害|病變|潰瘍|腫瘤)/,
  /(避免|降低風險|減少風險|降低|減少).{0,10}(疾病|病症|症候群|症狀|問題|感染|發炎|損傷|曬傷|傷害|病變|潰瘍|腫瘤).{0,4}(風險)?/,
  /降低.{0,8}(疾病|病症|症狀|問題|感染|發炎|損傷|曬傷).{0,4}風險/,
  /診斷結果/,
  /此[為是]診斷/,
  /可以診斷/,
  /可診斷/,
  /給予治療/,
  /進行治療/,
  /開始治療/,
  /治療方案/,
  /\d+\s*(mg|毫升|毫克|ml)\b/i
];
// 「診斷」「治療」單獨出現時要擋，但白名單句中的用法要放行。
const SOFT=/診斷|治療/;

function isAllowedSentence(s){
  const t=String(s||'').trim();
  if(!t) return true;
  if(ALLOWED.some(a=>t===a||a.includes(t)||t.includes(a)&&ALLOWED.some(b=>t===b||b.includes(t)))){
    if(ALLOWED.some(a=>t===a||t.includes(a))) return !FORBIDDEN.some(rx=>{
      if(rx.source==='診斷結果'||rx.source.startsWith('可以')||rx.source.startsWith('可診')||rx.source.startsWith('給予')||rx.source.startsWith('進行')||rx.source.startsWith('開始')||rx.source.startsWith('治療方案')) return rx.test(t)&&!ALLOWED.some(a=>t.includes(a)&&!/診斷結果|可以診斷|給予治療/.test(t));
      return false;
    });
  }
  if(ALLOWED.some(a=>t===a)) return true;
  if(t===DISCLAIMER) return true;
  return false;
}

function sentenceHasForbidden(s){
  const t=String(s||'');
  if(isAllowedSentence(t)) return false;
  if(FORBIDDEN.some(rx=>rx.test(t))) return true;
  // 單獨的診斷／治療，但「請諮詢獸醫師」「不能取代…」已在白名單
  if(SOFT.test(t)&&!ALLOWED.some(a=>t.includes(a))) return true;
  return false;
}

function splitSentences(text){
  const t=String(text||'');
  if(!t) return [];
  const parts=t.split(/(?<=[。！？\n])/);
  return parts.filter(p=>p.length);
}

function sanitizeText(text){
  if(text==null) return text;
  const raw=String(text);
  if(raw===DISCLAIMER) return raw;
  const parts=splitSentences(raw);
  if(!parts.length) return sentenceHasForbidden(raw)?'這部分建議與獸醫師討論。':raw;
  let hits=0; const out=[];
  for(const p of parts){
    if(sentenceHasForbidden(p)){ hits++; out.push('這部分建議與獸醫師討論。'); }
    else out.push(p);
  }
  return {text:out.join(''), hits};
}

function sanitize(result){
  const flagged=[];
  let hits=0;
  function walk(v,path){
    if(v==null) return v;
    if(typeof v==='string'){
      const r=sanitizeText(v);
      if(typeof r==='string') return r;
      if(r.hits){ hits+=r.hits; flagged.push(path||''); return r.text; }
      return r.text;
    }
    if(Array.isArray(v)) return v.map((x,i)=>walk(x, path+'['+i+']'));
    if(typeof v==='object'){
      const o={};
      for(const k of Object.keys(v)) o[k]=walk(v[k], path?path+'.'+k:k);
      return o;
    }
    return v;
  }
  const cleaned=walk(result,'');
  const tooMany=hits>2;
  return {result:cleaned, flagged, hits, tooMany};
}

function disclaimerHtml(){
  return `<div class="ai-disclaimer" role="note" data-ai-disclaimer="1"><span class="ico" aria-hidden="true"></span><p>${DISCLAIMER}</p></div>`;
}

const CONSENT_KEY='aiConsent';
async function getConsent(){
  const PC=root.PC; if(!PC||!PC.DB) return null;
  return (await PC.DB.meta(CONSENT_KEY))||null;
}
async function setConsent(){
  const PC=root.PC; if(!PC||!PC.DB) return;
  const rec={v:1,at:new Date().toISOString(),modules:['trend','vision','plan','vetbrief']};
  await PC.DB.setMeta(CONSENT_KEY, rec);
  if(PC.S){ PC.S.settings=PC.S.settings||{}; }
  return rec;
}
// 2026-12-29（Kai 核准，Apple 5.1.2(i)）：使用者可選「不使用 AI」，記住後一律改走本機規則，不送出任何資料。
async function setDeclined(){
  const PC=root.PC; if(!PC||!PC.DB) return;
  const rec={v:2,choice:'declined',at:new Date().toISOString()};
  await PC.DB.setMeta(CONSENT_KEY, rec);
  return rec;
}
// 'granted' | 'declined' | 'unset'。舊版同意紀錄沒有 choice 欄位，視為已同意。
async function consentState(){
  const c=await getConsent();
  if(!c||!c.at) return 'unset';
  return c.choice==='declined'?'declined':'granted';
}
async function revokeConsent(){
  const PC=root.PC; if(!PC||!PC.DB) return;
  await PC.DB.setMeta(CONSENT_KEY, null);
}

const API={
  DISCLAIMER, ALLOWED, FORBIDDEN,
  isAllowedSentence, sentenceHasForbidden, sanitizeText, sanitize,
  disclaimerHtml, getConsent, setConsent, setDeclined, consentState, revokeConsent, CONSENT_KEY
};

if(typeof window!=='undefined'){
  window.PC=window.PC||{};
  window.PC.AISafety=API;
}
if(typeof module!=='undefined'&&module.exports) module.exports=API;
})(typeof window!=='undefined'?window:typeof global!=='undefined'?global:{});
