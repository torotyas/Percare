/* © 2026 凱波工作室 Kaibo Studio
   POST /api/diagnostics — NV-02 意見回饋與自動錯誤回報接收端點。
   只透過 Vercel 伺服器端 DATABASE_URL 寫入 Neon Postgres public.app_diagnostics；連線字串絕不暴露給前端。 */
'use strict';
const { neon } = require('@neondatabase/serverless');
const guard = require('../lib/guard');
const { sanitizeDiagnosticsRow } = require('../lib/diagnostics-scrub');

const MAX_BODY = 12000;
const WINDOW_MS = 10 * 60 * 1000;
const diagHits = new Map();

function diagRateLimited(ip){
  const max = Number(process.env.DIAG_RATE_LIMIT_MAX) || 30;
  const now = Date.now();
  const arr = (diagHits.get(ip) || []).filter(t => now - t < WINDOW_MS);
  arr.push(now);
  diagHits.set(ip, arr);
  if(diagHits.size > 2000){
    for(const [k, v] of diagHits){
      if(!v.length || now - v[v.length - 1] > WINDOW_MS) diagHits.delete(k);
    }
  }
  return arr.length > max;
}

function json(res, status, obj){
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(obj));
}

function readBody(req, max){
  return new Promise((resolve, reject) => {
    const chunks = [];
    let n = 0;
    req.on('data', c => {
      n += c.length;
      if(n > max){
        reject(Object.assign(new Error('too_large'), { code: 'too_large' }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if(Buffer.byteLength(raw, 'utf8') > max){
        reject(Object.assign(new Error('too_large'), { code: 'too_large' }));
        return;
      }
      try{ resolve(JSON.parse(raw || '{}')); }
      catch(e){ reject(Object.assign(new Error('invalid'), { code: 'invalid' })); }
    });
    req.on('error', reject);
  });
}

function getDatabaseUrl(){
  return (process.env.DATABASE_URL || process.env.POSTGRES_URL || '').trim();
}

function createNeonInserter(sqlClient){
  return async function insertIntoNeon(row){
    const replyEmail = row.kind === 'report' && row.reply_email ? row.reply_email : null;
    const metaJson = JSON.stringify(row.meta || {});
    try{
      await sqlClient`
        insert into public.app_diagnostics (
          kind, category, code, message, stack, description,
          reply_email, app_version, platform, locale, route, meta
        ) values (
          ${row.kind},
          ${row.category},
          ${row.code},
          ${row.message},
          ${row.stack},
          ${row.description},
          ${replyEmail},
          ${row.app_version},
          ${row.platform},
          ${row.locale},
          ${row.route},
          ${metaJson}::jsonb
        )
      `;
      return true;
    } catch(e){
      const err = new Error('storage_failed');
      err.code = 'storage_failed';
      throw err;
    }
  };
}

let cachedUrl = '';
let cachedInserter = null;

async function defaultInsertRow(row){
  const url = getDatabaseUrl();
  if(!url){
    const err = new Error('storage_not_configured');
    err.code = 'storage_not_configured';
    throw err;
  }
  if(!cachedInserter || cachedUrl !== url){
    cachedUrl = url;
    cachedInserter = createNeonInserter(neon(url));
  }
  return cachedInserter(row);
}

function createHandler(deps){
  const insertRow = (deps && deps.insertRow) || defaultInsertRow;
  return async function handler(req, res){
    const origin = req.headers && req.headers.origin;
    guard.setCors(res, origin);
    if(req.method === 'OPTIONS'){ res.statusCode = 204; res.end(); return; }
    if(req.method !== 'POST'){ json(res, 405, { ok: false, error: 'method_not_allowed' }); return; }
    if(origin && !guard.originAllowed(origin)){ json(res, 403, { ok: false, error: 'forbidden_origin' }); return; }

    const ip = guard.clientIp(req);
    if(diagRateLimited(ip)){ json(res, 429, { ok: false, error: 'rate_limited' }); return; }

    let body = req.body;
    if(typeof body === 'string'){
      if(Buffer.byteLength(body, 'utf8') > MAX_BODY){ json(res, 413, { ok: false, error: 'too_large' }); return; }
      try{ body = JSON.parse(body); }
      catch(e){ json(res, 400, { ok: false, error: 'invalid' }); return; }
    } else if(body != null && typeof body === 'object'){
      if(Buffer.byteLength(JSON.stringify(body), 'utf8') > MAX_BODY){ json(res, 413, { ok: false, error: 'too_large' }); return; }
    } else {
      try{ body = await readBody(req, MAX_BODY); }
      catch(e){ json(res, e.code === 'too_large' ? 413 : 400, { ok: false, error: e.code || 'invalid' }); return; }
    }

    const checked = sanitizeDiagnosticsRow(body);
    if(!checked.ok){ json(res, 400, { ok: false, error: checked.error }); return; }

    try{
      await insertRow(checked.row);
      json(res, 200, { ok: true, kind: checked.row.kind });
    } catch(e){
      const code = (e && e.code) || 'storage_failed';
      json(res, code === 'storage_not_configured' ? 503 : 502, { ok: false, error: code });
    }
  };
}

const handler = createHandler();
handler.createHandler = createHandler;
handler.createNeonInserter = createNeonInserter;
handler.diagRateLimited = diagRateLimited;
handler.diagHits = diagHits;
handler.MAX_BODY = MAX_BODY;
module.exports = handler;
