/* © 2026 凱波工作室 Kaibo Studio
   CORS 白名單、請求大小、IP 速率、輸出禁語。不記錄 payload。 */
'use strict';
const safety = require('../js/ai-safety.js');

const MODULES = ['trend','vision_food','vision_stool','plan','vetbrief'];
const MAX_BODY = 1.5 * 1024 * 1024;
const WINDOW_MS = 10 * 60 * 1000;
const DEFAULT_MAX = 20;
const hits = new Map();

function defaultOrigins(){
  return [
    'https://torotyas.github.io',
    'https://percare.pages.dev', // Cloudflare Pages 備用站（Kai 2026-12-30 18:26 同意）
    'http://localhost',
    'https://localhost',
    'capacitor://localhost',
    'ionic://localhost'
  ];
}

function allowedOrigins(){
  const extra = (process.env.ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean);
  return defaultOrigins().concat(extra);
}

function originAllowed(origin){
  if(!origin) return true; // same-origin or non-browser
  const list = allowedOrigins();
  if(list.includes(origin)) return true;
  try{
    const u = new URL(origin);
    if(u.hostname.endsWith('.vercel.app')) return true;
    if(u.hostname==='localhost'||u.hostname==='127.0.0.1') return true;
  }catch(e){}
  return false;
}

function setCors(res, origin){
  const allow = originAllowed(origin) ? (origin||'*') : allowedOrigins()[0];
  res.setHeader('Access-Control-Allow-Origin', allow);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Max-Age', '86400');
}

function clientIp(req){
  const xf = req.headers['x-forwarded-for'];
  if(xf) return String(xf).split(',')[0].trim();
  return req.socket&&req.socket.remoteAddress || 'unknown';
}

function rateLimited(ip){
  const max = parseInt(process.env.PROXY_RATE_LIMIT_MAX||'', 10) || DEFAULT_MAX;
  const now = Date.now();
  const arr = (hits.get(ip)||[]).filter(t=>now-t<WINDOW_MS);
  if(arr.length>=max){ hits.set(ip, arr); return true; }
  arr.push(now); hits.set(ip, arr); return false;
}

function validateRequest(body){
  if(!body||typeof body!=='object') return 'invalid';
  if(!MODULES.includes(body.module)) return 'invalid';
  if(body.payload==null||typeof body.payload!=='object') return 'invalid';
  if(body.module==='vision_food'||body.module==='vision_stool'){
    if(!body.image||!body.image.data||typeof body.image.data!=='string') return 'invalid';
  }
  if(body.image){
    if(!body.image.data||typeof body.image.data!=='string') return 'invalid';
    if(body.image.data.length>Math.floor(MAX_BODY*0.9)) return 'too_large';
    const mime = body.image.mime||'image/jpeg';
    if(!/^image\/(jpeg|jpg|png|webp)$/i.test(mime)) return 'invalid';
  }
  return null;
}

function sanitizeOut(result){
  return safety.sanitize(result);
}

function safeEqual(a, b){
  const aa = Buffer.from(String(a||''), 'utf8');
  const bb = Buffer.from(String(b||''), 'utf8');
  if(aa.length!==bb.length) return false;
  try{ return require('crypto').timingSafeEqual(aa, bb); }
  catch(e){ return false; }
}

// 僅在設定 PROXY_TEST_TOKEN 且請求帶同一組測試權杖時，才接受強制層級標頭。
// 公開請求即使帶 X-Petcare-Force-Tier 也會被忽略，避免外人跳過主力、消耗備援額度。
function forceTierFromRequest(req){
  const expected = process.env.PROXY_TEST_TOKEN||'';
  if(!expected) return '';
  const headers = (req&&req.headers)||{};
  const got = headers['x-petcare-test-token'];
  if(!got || !safeEqual(got, expected)) return '';
  const providers = require('./providers');
  return providers.normalizeForceTier(headers['x-petcare-force-tier']);
}

function logSafe(info){
  const row = {
    t: new Date().toISOString(),
    module: info.module,
    source: info.source,
    ms: info.ms,
    ok: !!info.ok,
    error: info.error||undefined
  };
  console.log(JSON.stringify(row));
}

module.exports = {
  MODULES, MAX_BODY, originAllowed, setCors, clientIp, rateLimited,
  validateRequest, sanitizeOut, logSafe, allowedOrigins, hits,
  forceTierFromRequest, safeEqual
};
