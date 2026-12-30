/* © 2026 凱波工作室 Kaibo Studio
   Gemini 主力（多模型各有獨立免費額度）→ OpenRouter 免費模型 → Groq 免費模型
   →（若已設定）Cloudflare Workers AI → 讓前端改走本地規則。
   不把金鑰寫進回應或日誌。 */
'use strict';
const { SYSTEM, buildUser } = require('./prompts');

const GEMINI_MODELS = (process.env.GEMINI_MODEL||'gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-2.5-flash-lite').split(',').map(s=>s.trim()).filter(Boolean);
const OPENROUTER_TEXT_DEFAULT = 'z-ai/glm-5.3:free,google/gemma-4-31b-it:free,google/gemma-4-26b-a4b-it:free,nvidia/nemotron-3.5-super-vl:free,openrouter/free';
const OPENROUTER_VISION_DEFAULT = 'google/gemma-4-31b-it:free,google/gemma-4-26b-a4b-it:free,nvidia/nemotron-3.5-super-vl:free';
const OPENROUTER_TEXT_ONLY_DENY = new Set(['z-ai/glm-5.3:free', 'openrouter/free']);

function parseModelList(envVal, fallback){
  return (envVal || fallback).split(',').map(s=>s.trim()).filter(Boolean);
}
function isVisionRequest(module, image){
  return module==='vision_food' || module==='vision_stool' || !!(image && image.data);
}
function selectOpenRouterModels(module, image){
  if(isVisionRequest(module, image)){
    const list = parseModelList(process.env.OPENROUTER_VISION_MODEL, OPENROUTER_VISION_DEFAULT);
    return list.filter(m => !OPENROUTER_TEXT_ONLY_DENY.has(m) && /:free$/i.test(m));
  }
  const list = parseModelList(process.env.OPENROUTER_TEXT_MODEL || process.env.OPENROUTER_MODEL, OPENROUTER_TEXT_DEFAULT);
  return list.filter(m => /:free$/i.test(m) || m === 'openrouter/free');
}
const OPENROUTER_MODELS = parseModelList(process.env.OPENROUTER_MODEL, OPENROUTER_TEXT_DEFAULT);
const OPENROUTER_TEXT_MODELS = parseModelList(process.env.OPENROUTER_TEXT_MODEL, OPENROUTER_TEXT_DEFAULT);
const OPENROUTER_VISION_MODELS = parseModelList(process.env.OPENROUTER_VISION_MODEL, OPENROUTER_VISION_DEFAULT);
const GROQ_MODELS = (process.env.GROQ_MODEL||'qwen/qwen3.8-27b').split(',').map(s=>s.trim()).filter(Boolean);
const CLOUDFLARE_MODELS = (process.env.CLOUDFLARE_MODEL||'@cf/meta/llama-3.2-11b-vision-instruct').split(',').map(s=>s.trim()).filter(Boolean);

const FORCE_TIERS = ['gemini','gemini-secondary','openrouter','groq','cloudflare','none'];

function extractJson(text){
  if(!text) return null;
  let s=String(text).trim();
  const fence=s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if(fence) s=fence[1].trim();
  try{ return JSON.parse(s); }catch(e){}
  const iObj=s.indexOf('{'), jObj=s.lastIndexOf('}');
  const iArr=s.indexOf('['), jArr=s.lastIndexOf(']');
  if(iArr>=0 && (iObj<0 || iArr<iObj) && jArr>iArr){
    try{ return JSON.parse(s.slice(iArr,jArr+1)); }catch(e){}
  }
  if(iObj>=0&&jObj>iObj){
    try{ return JSON.parse(s.slice(iObj,jObj+1)); }catch(e){}
  }
  return null;
}

function isAbort(e){
  return !!(e && (e.name==='AbortError' || e.code===20 || e.code==='ABORT_ERR' || e.code==='TIMEOUT'));
}

function errCode(e, fallback){
  const fb = fallback||'upstream';
  if(!e) return fb;
  if(isAbort(e)) return 'timeout';
  if(typeof e.code==='string' && e.code) return e.code;
  return fb;
}

function inferBudgetMs(){ return Number(process.env.INFER_BUDGET_MS)||20000; }
function geminiBudgetMs(){ return Number(process.env.GEMINI_TIMEOUT_MS)||14000; }
function geminiModelMs(){ return Number(process.env.GEMINI_MODEL_TIMEOUT_MS)||7000; }
function openrouterBudgetMs(){ return Number(process.env.OPENROUTER_TIMEOUT_MS)||5000; }
function groqBudgetMs(){ return Number(process.env.GROQ_TIMEOUT_MS)||5000; }
function cloudflareBudgetMs(){ return Number(process.env.CLOUDFLARE_TIMEOUT_MS)||5000; }

function logStep(info){
  try{ console.log(JSON.stringify(Object.assign({t:new Date().toISOString()}, info))); }
  catch(e){}
}

function linkTimeout(parent, ms){
  const ctrl = new AbortController();
  const t = setTimeout(()=>ctrl.abort(), ms);
  const onAbort = ()=>ctrl.abort();
  if(parent){
    if(parent.aborted) ctrl.abort();
    else parent.addEventListener('abort', onAbort, {once:true});
  }
  return {
    signal: ctrl.signal,
    clear(){
      clearTimeout(t);
      if(parent) parent.removeEventListener('abort', onAbort);
    }
  };
}

async function withTimeout(fn, ms){
  const link = linkTimeout(null, ms);
  let timer=null;
  const e=new Error('timeout'); e.code='TIMEOUT'; e.name='AbortError';
  try{
    return await Promise.race([
      fn(link.signal),
      new Promise((_,rej)=>{ timer=setTimeout(()=>rej(e), ms); })
    ]);
  } finally {
    if(timer) clearTimeout(timer);
    link.clear();
  }
}

function remainingMs(deadline, cap){
  return Math.max(1200, Math.min(cap, deadline - Date.now()));
}

function cfAccountId(){ return process.env.CLOUDFLARE_ACCOUNT_ID||''; }
function cfToken(){ return process.env.CLOUDFLARE_API_TOKEN||process.env.CLOUDFLARE_AUTH_TOKEN||''; }

async function callGemini(module, payload, image, signal, opts){
  const key = process.env.GEMINI_API_KEY;
  if(!key){ const err=new Error('no_gemini_key'); err.code='no_gemini_key'; throw err; }
  const user = buildUser(module, payload);
  const parts = [{text:user}];
  if(image&&image.data){
    parts.push({inlineData:{mimeType:image.mime||'image/jpeg', data:image.data}});
  }
  let lastErr = 'upstream';
  const per = geminiModelMs();
  const models = (opts&&opts.skipFirst) ? GEMINI_MODELS.slice(1) : GEMINI_MODELS.slice();
  if(!models.length){ const err=new Error('upstream'); err.code='upstream'; throw err; }
  for(const model of models){
    if(signal&&signal.aborted){ lastErr='timeout'; break; }
    const link = linkTimeout(signal, per);
    const t0 = Date.now();
    try{
      const url = 'https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent';
      const res = await fetch(url, {
        method:'POST',
        headers:{'Content-Type':'application/json','x-goog-api-key':key},
        signal: link.signal,
        body:JSON.stringify({
          systemInstruction:{parts:[{text:SYSTEM}]},
          contents:[{role:'user', parts}],
          generationConfig:{temperature:0.2, maxOutputTokens:2048, responseMimeType:'application/json'}
        })
      });
      if(res.status===429 || res.status>=500){ lastErr='quota'; logStep({step:'gemini', module, model, status:res.status, ms:Date.now()-t0, error:lastErr}); continue; }
      if(!res.ok){ lastErr='upstream'; logStep({step:'gemini', module, model, status:res.status, ms:Date.now()-t0, error:lastErr}); continue; }
      const data = await res.json();
      const cand = (data.candidates||[])[0]||{};
      const text = (cand.content&&cand.content.parts) ? cand.content.parts.map(p=>p.text||'').join('') : '';
      const json = extractJson(text);
      if(!json){ lastErr='upstream'; logStep({step:'gemini', module, model, status:res.status, ms:Date.now()-t0, error:'no_json', finish:cand.finishReason||null}); continue; }
      logStep({step:'gemini', module, model, status:res.status, ms:Date.now()-t0, ok:true});
      return {source:'gemini', model, result:json};
    }catch(e){
      lastErr = errCode(e, 'upstream');
      logStep({step:'gemini', module, model, ms:Date.now()-t0, error:lastErr});
      if(lastErr==='timeout') break;
      continue;
    }finally{
      link.clear();
    }
  }
  const err = new Error(lastErr);
  err.code = lastErr;
  throw err;
}

async function callOpenRouter(module, payload, image, signal){
  const key = process.env.OPENROUTER_API_KEY;
  if(!key){ const err=new Error('no_openrouter_key'); err.code='no_openrouter_key'; throw err; }
  const user = buildUser(module, payload);
  const content = [{type:'text', text:SYSTEM+'\n\n'+user}];
  if(image&&image.data){
    const mime=image.mime||'image/jpeg';
    content.push({type:'image_url', image_url:{url:'data:'+mime+';base64,'+image.data}});
  }
  let lastErr='upstream';
  const per = Math.max(2000, openrouterBudgetMs()-400);
  const orModels = selectOpenRouterModels(module, image);
  for(const model of orModels){
    if(signal&&signal.aborted){ lastErr='timeout'; break; }
    const link = linkTimeout(signal, per);
    const t0 = Date.now();
    try{
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method:'POST',
        headers:{
          'Content-Type':'application/json',
          'Authorization':'Bearer '+key,
          'HTTP-Referer':'https://petcare-ai-gold.vercel.app',
          'X-Title':'PetCare AI Preventive'
        },
        signal: link.signal,
        body:JSON.stringify({
          model,
          temperature:0.2,
          max_tokens:2048,
          messages:[{role:'user', content}]
        })
      });
      if(res.status===429 || res.status>=500){ lastErr='quota'; logStep({step:'openrouter', module, model, status:res.status, ms:Date.now()-t0, error:lastErr}); continue; }
      if(!res.ok){ lastErr='upstream'; logStep({step:'openrouter', module, model, status:res.status, ms:Date.now()-t0, error:lastErr}); continue; }
      const data = await res.json();
      const text = (((data.choices||[])[0]||{}).message||{}).content || '';
      const json = extractJson(typeof text==='string'?text:JSON.stringify(text));
      if(!json){ lastErr='upstream'; logStep({step:'openrouter', module, model, status:res.status, ms:Date.now()-t0, error:'no_json'}); continue; }
      logStep({step:'openrouter', module, model, status:res.status, ms:Date.now()-t0, ok:true});
      return {source:'openrouter', model, result:json};
    }catch(e){
      lastErr = errCode(e, 'upstream');
      logStep({step:'openrouter', module, model, ms:Date.now()-t0, error:lastErr});
      continue;
    }finally{
      link.clear();
    }
  }
  const err = new Error(lastErr);
  err.code = lastErr;
  throw err;
}

async function callGroq(module, payload, image, signal){
  const key = process.env.GROQ_API_KEY;
  if(!key){ const err=new Error('no_groq_key'); err.code='no_groq_key'; throw err; }
  const user = buildUser(module, payload);
  const content = [{type:'text', text:SYSTEM+'\n\n'+user}];
  if(image&&image.data){
    const mime=image.mime||'image/jpeg';
    content.push({type:'image_url', image_url:{url:'data:'+mime+';base64,'+image.data}});
  }
  let lastErr='upstream';
  const per = Math.max(2000, groqBudgetMs()-400);
  for(const model of GROQ_MODELS){
    if(signal&&signal.aborted){ lastErr='timeout'; break; }
    const link = linkTimeout(signal, per);
    const t0 = Date.now();
    try{
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method:'POST',
        headers:{
          'Content-Type':'application/json',
          'Authorization':'Bearer '+key
        },
        signal: link.signal,
        body:JSON.stringify({
          model,
          temperature:0.2,
          max_tokens:2048,
          messages:[{role:'user', content}]
        })
      });
      if(res.status===429 || res.status>=500){ lastErr='quota'; logStep({step:'groq', module, model, status:res.status, ms:Date.now()-t0, error:lastErr}); continue; }
      if(!res.ok){ lastErr='upstream'; logStep({step:'groq', module, model, status:res.status, ms:Date.now()-t0, error:lastErr}); continue; }
      const data = await res.json();
      const text = (((data.choices||[])[0]||{}).message||{}).content || '';
      const json = extractJson(typeof text==='string'?text:JSON.stringify(text));
      if(!json){ lastErr='upstream'; logStep({step:'groq', module, model, status:res.status, ms:Date.now()-t0, error:'no_json'}); continue; }
      logStep({step:'groq', module, model, status:res.status, ms:Date.now()-t0, ok:true});
      return {source:'groq', model, result:json};
    }catch(e){
      lastErr = errCode(e, 'upstream');
      logStep({step:'groq', module, model, ms:Date.now()-t0, error:lastErr});
      continue;
    }finally{
      link.clear();
    }
  }
  const err = new Error(lastErr);
  err.code = lastErr;
  throw err;
}

async function callCloudflare(module, payload, image, signal){
  const account = cfAccountId();
  const key = cfToken();
  if(!account||!key){ const err=new Error('no_cloudflare_key'); err.code='no_cloudflare_key'; throw err; }
  const user = buildUser(module, payload);
  let lastErr='upstream';
  const per = Math.max(2000, cloudflareBudgetMs()-400);
  for(const model of CLOUDFLARE_MODELS){
    if(signal&&signal.aborted){ lastErr='timeout'; break; }
    const link = linkTimeout(signal, per);
    const t0 = Date.now();
    try{
      const url = 'https://api.cloudflare.com/client/v4/accounts/'+encodeURIComponent(account)+'/ai/run/'+model;
      const body = {
        messages:[
          {role:'system', content:SYSTEM},
          {role:'user', content:user}
        ],
        max_tokens:2048
      };
      if(image&&image.data) body.image = image.data;
      const res = await fetch(url, {
        method:'POST',
        headers:{
          'Content-Type':'application/json',
          'Authorization':'Bearer '+key
        },
        signal: link.signal,
        body:JSON.stringify(body)
      });
      if(res.status===429 || res.status>=500){ lastErr='quota'; logStep({step:'cloudflare', module, model, status:res.status, ms:Date.now()-t0, error:lastErr}); continue; }
      if(!res.ok){ lastErr='upstream'; logStep({step:'cloudflare', module, model, status:res.status, ms:Date.now()-t0, error:lastErr}); continue; }
      const data = await res.json();
      const text = (data&&data.result&&(data.result.response||data.result.text))
        || (typeof data.response==='string'?data.response:'')
        || (typeof data.result==='string'?data.result:'')
        || JSON.stringify(data.result||data);
      const json = extractJson(typeof text==='string'?text:JSON.stringify(text));
      if(!json){ lastErr='upstream'; logStep({step:'cloudflare', module, model, status:res.status, ms:Date.now()-t0, error:'no_json'}); continue; }
      logStep({step:'cloudflare', module, model, status:res.status, ms:Date.now()-t0, ok:true});
      return {source:'cloudflare', model, result:json};
    }catch(e){
      lastErr = errCode(e, 'upstream');
      logStep({step:'cloudflare', module, model, ms:Date.now()-t0, error:lastErr});
      continue;
    }finally{
      link.clear();
    }
  }
  const err = new Error(lastErr);
  err.code = lastErr;
  throw err;
}

function hasProvider(name){
  if(name==='gemini') return !!process.env.GEMINI_API_KEY;
  if(name==='openrouter') return !!process.env.OPENROUTER_API_KEY;
  if(name==='groq') return !!process.env.GROQ_API_KEY;
  if(name==='cloudflare') return !!(cfAccountId()&&cfToken());
  return false;
}

// force 表示「從這一層開始」，模擬前面層級已失敗；後面的層級仍會接力。
// gemini-secondary：略過清單中第一個 Gemini 模型（用來測不同模型的獨立額度）。
// none：全部略過，讓前端改走本地規則。
function shouldStartAt(force, name){
  if(!force) return true;
  if(force==='none') return false;
  if(force==='gemini-secondary') {
    const order = ['gemini','openrouter','groq','cloudflare'];
    return order.indexOf(name) >= 0;
  }
  const order = ['gemini','openrouter','groq','cloudflare'];
  const fi = order.indexOf(force);
  const ni = order.indexOf(name);
  if(fi<0||ni<0) return false;
  return ni>=fi;
}

async function infer(module, payload, image, opts){
  const force = (opts && opts.forceTier) || '';
  const deadline = Date.now() + inferBudgetMs();
  let lastErr = 'upstream';
  const skipFirstGemini = force==='gemini-secondary';

  async function tryProv(name, fn, capMs){
    if(!shouldStartAt(force, name)) return null;
    if(!hasProvider(name)){
      logStep({step:name+'_skip', module, error:'no_key'});
      return null;
    }
    const ms = remainingMs(deadline, capMs);
    try{
      return await withTimeout(signal=>fn(signal), ms);
    }catch(e){
      lastErr = errCode(e, lastErr);
      logStep({step:name+'_done', module, error:lastErr});
      return null;
    }
  }

  if(force==='none'){
    const err = new Error('upstream');
    err.code = 'upstream';
    throw err;
  }

  const geminiOut = await tryProv('gemini', signal=>callGemini(module,payload,image,signal,{skipFirst:skipFirstGemini}), geminiBudgetMs());
  if(geminiOut) return geminiOut;

  const orOut = await tryProv('openrouter', signal=>callOpenRouter(module,payload,image,signal), openrouterBudgetMs());
  if(orOut) return orOut;

  const groqOut = await tryProv('groq', signal=>callGroq(module,payload,image,signal), groqBudgetMs());
  if(groqOut) return groqOut;

  const cfOut = await tryProv('cloudflare', signal=>callCloudflare(module,payload,image,signal), cloudflareBudgetMs());
  if(cfOut) return cfOut;

  const err = new Error(lastErr);
  err.code = lastErr;
  throw err;
}

function normalizeForceTier(v){
  const s = String(v||'').trim().toLowerCase();
  return FORCE_TIERS.includes(s) ? s : '';
}

module.exports = {
  infer, extractJson, callGemini, callOpenRouter, callGroq, callCloudflare,
  errCode, isAbort, normalizeForceTier, hasProvider,
  isVisionRequest, selectOpenRouterModels,
  GEMINI_MODELS, OPENROUTER_MODELS, OPENROUTER_TEXT_MODELS, OPENROUTER_VISION_MODELS,
  GROQ_MODELS, CLOUDFLARE_MODELS, FORCE_TIERS
};
