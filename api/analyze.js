/* © 2026 凱波工作室 Kaibo Studio
   POST /api/analyze — Gemini → OpenRouter → Groq →（可選）Workers AI → 前端本地規則。 */
'use strict';
const guard = require('../lib/guard');
const providers = require('../lib/providers');
const {normalize} = require('../lib/normalize');

module.exports = async function handler(req, res){
  const origin = req.headers.origin;
  guard.setCors(res, origin);
  if(req.method==='OPTIONS'){ res.statusCode=204; res.end(); return; }
  if(req.method!=='POST'){ json(res, 405, {ok:false, error:'invalid', retryable:false}); return; }
  if(!guard.originAllowed(origin) && origin){ json(res, 403, {ok:false, error:'invalid', retryable:false}); return; }

  const ip = guard.clientIp(req);
  if(guard.rateLimited(ip)){ json(res, 429, {ok:false, error:'rate_limited', retryable:true}); return; }

  const started = Date.now();
  let body = req.body;
  if(typeof body==='string'){ try{ body=JSON.parse(body); }catch(e){ json(res, 400, {ok:false, error:'invalid', retryable:false}); return; } }
  if(body==null){
    try{ body = await readBody(req, guard.MAX_BODY); }
    catch(e){ json(res, e.code==='too_large'?413:400, {ok:false, error:e.code||'invalid', retryable:false}); return; }
  }
  const bad = guard.validateRequest(body);
  if(bad){ json(res, bad==='too_large'?413:400, {ok:false, error:bad, retryable:false}); return; }

  const forceTier = guard.forceTierFromRequest(req);
  try{
    const out = await providers.infer(body.module, body.payload, body.image, {forceTier});
    const cleaned = guard.sanitizeOut(normalize(body.module, out.result));
    if(body.module==='plan' && cleaned.result && Array.isArray(cleaned.result.items)){
      const rem = body.payload && body.payload.existingReminders;
      cleaned.result.items = require('../lib/normalize').coverPlanItems(cleaned.result.items, rem);
    }
    if(cleaned.tooMany){
      guard.logSafe({module:body.module, source:out.source, ms:Date.now()-started, ok:false, error:'flagged'});
      json(res, 200, {ok:false, error:'invalid', retryable:true});
      return;
    }
    guard.logSafe({module:body.module, source:out.source, ms:Date.now()-started, ok:true});
    json(res, 200, {ok:true, source:out.source, model:out.model, result:cleaned.result, flagged:cleaned.flagged});
  }catch(e){
    const code = providers.errCode ? providers.errCode(e, 'upstream') : ((e&&e.code)||'upstream');
    guard.logSafe({module:body.module, source:null, ms:Date.now()-started, ok:false, error:code});
    json(res, 200, {ok:false, error:code, retryable:true});
  }
};

function json(res, status, obj){
  res.statusCode = status;
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.end(JSON.stringify(obj));
}

function readBody(req, max){
  return new Promise((resolve, reject)=>{
    const chunks=[]; let n=0;
    req.on('data', c=>{ n+=c.length; if(n>max){ reject(Object.assign(new Error('too_large'),{code:'too_large'})); req.destroy(); return; } chunks.push(c); });
    req.on('end', ()=>{
      try{ resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}')); }
      catch(e){ reject(Object.assign(new Error('invalid'),{code:'invalid'})); }
    });
    req.on('error', reject);
  });
}

module.exports.guard = guard;
module.exports.providers = providers;
