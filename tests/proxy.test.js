'use strict';
const {test, beforeEach} = require('node:test');
const assert = require('node:assert/strict');
const guard = require('../lib/guard');
const providers = require('../lib/providers');


function isolateKeys(map){
  const names = ['GEMINI_API_KEY','OPENROUTER_API_KEY','GROQ_API_KEY','CLOUDFLARE_ACCOUNT_ID','CLOUDFLARE_API_TOKEN','CLOUDFLARE_AUTH_TOKEN','PROXY_TEST_TOKEN','GEMINI_TIMEOUT_MS','GEMINI_MODEL_TIMEOUT_MS','OPENROUTER_TIMEOUT_MS','GROQ_TIMEOUT_MS','CLOUDFLARE_TIMEOUT_MS','INFER_BUDGET_MS','GEMINI_MODEL'];
  const prev = {};
  for(const n of names){ prev[n] = process.env[n]; delete process.env[n]; }
  for(const [k,v] of Object.entries(map||{})){
    if(v==null || v==='') delete process.env[k];
    else process.env[k]=v;
  }
  return ()=>{
    for(const n of names){
      if(prev[n]==null) delete process.env[n];
      else process.env[n]=prev[n];
    }
  };
}

beforeEach(() => { guard.hits.clear(); });

test('只接受白名單 module 與合理影像類型', () => {
  assert.equal(guard.validateRequest(null), 'invalid');
  assert.equal(guard.validateRequest({module:'chat', payload:{}}), 'invalid');
  assert.equal(guard.validateRequest({module:'trend', payload:{window:30}}), null);
  assert.equal(guard.validateRequest({module:'vision_food', payload:{}}), 'invalid');
  assert.equal(guard.validateRequest({module:'vision_stool', payload:{}}), 'invalid');
  assert.equal(guard.validateRequest({module:'vision_food', payload:{}, image:{mime:'application/pdf', data:'xx'}}), 'invalid');
  assert.equal(guard.validateRequest({module:'vision_food', payload:{}, image:{mime:'image/jpeg', data:'xx'}}), null);
});

test('CORS 允許 GitHub Pages、localhost、Vercel 預覽', () => {
  assert.equal(guard.originAllowed('https://torotyas.github.io'), true);
  assert.equal(guard.originAllowed('http://localhost:4173'), true);
  assert.equal(guard.originAllowed('https://petcare-ai-abc.vercel.app'), true);
  assert.equal(guard.originAllowed('capacitor://localhost'), true);
  assert.equal(guard.originAllowed('https://evil.example'), false);
});

test('CORS 允許 Cloudflare Pages 備用站，拒絕相似網域', () => {
  assert.equal(guard.originAllowed('https://percare.pages.dev'), true);
  assert.equal(guard.originAllowed('https://torotyas.github.io'), true);
  assert.equal(guard.originAllowed('https://percare.pages.dev.evil.com'), false);
  assert.equal(guard.originAllowed('https://x.percare.pages.dev'), false);
  assert.equal(guard.originAllowed('http://percare.pages.dev'), false);
  assert.equal(guard.originAllowed('https://percare.pages.dev:8443'), false);
  assert.equal(guard.originAllowed('https://evil.example'), false);
});

test('IP 速率限制', () => {
  process.env.PROXY_RATE_LIMIT_MAX = '3';
  assert.equal(guard.rateLimited('1.1.1.1'), false);
  assert.equal(guard.rateLimited('1.1.1.1'), false);
  assert.equal(guard.rateLimited('1.1.1.1'), false);
  assert.equal(guard.rateLimited('1.1.1.1'), true);
  assert.equal(guard.rateLimited('2.2.2.2'), false);
  delete process.env.PROXY_RATE_LIMIT_MAX;
});

test('extractJson 能從圍欄或前後文取出物件', () => {
  assert.deepEqual(providers.extractJson('```json\n{"a":1}\n```'), {a:1});
  assert.deepEqual(providers.extractJson('前言 {"level":"green"} 結尾'), {level:'green'});
  assert.equal(providers.extractJson('not json'), null);
});

test('sanitizeOut 會過濾禁語且不把金鑰放進結果', () => {
  const r = guard.sanitizeOut({headline:'這是診斷結果', token:'should-stay-if-not-forbidden'});
  assert.ok(!/診斷結果/.test(r.result.headline));
  const dumped = JSON.stringify(r);
  assert.ok(!/GEMINI_API_KEY|OPENROUTER_API_KEY|AIza/.test(dumped));
});

test('handler：Gemini 429 時改走 OpenRouter；兩者失敗則 ok:false', async () => {
  const origFetch = global.fetch;
  const calls=[];
  global.fetch = async (url) => {
    calls.push(String(url));
    if(String(url).includes('generativelanguage.googleapis.com')) return {status:429, ok:false, json:async()=>({})};
    if(String(url).includes('openrouter.ai')) return {status:500, ok:false, json:async()=>({})};
    return {status:500, ok:false, json:async()=>({})};
  };
  const restore = isolateKeys({GEMINI_API_KEY:'test-gemini-not-real', OPENROUTER_API_KEY:'test-or-not-real'});
  try{
    await assert.rejects(()=>providers.infer('trend', {window:30}, null));
    assert.ok(calls.some(u=>u.includes('generativelanguage.googleapis.com')));
    assert.ok(calls.some(u=>u.includes('openrouter.ai')));
    assert.ok(!calls.some(u=>u.includes('api.groq.com')||u.includes('api.cloudflare.com')));
  }finally{
    global.fetch=origFetch;
    restore();
  }
});

test('handler 成功時回 200 且不回洩密鑰', async () => {
  const origFetch = global.fetch;
  const geminiText = JSON.stringify({
    level:'yellow',
    headline:'近 30 天體重下降約 5%',
    changes:[],
    observeAtHome:['持續記錄'],
    whenToContactVet:'若持續下降，建議盡快聯絡獸醫師。',
    dataSufficiency:'ok',
    missing:[]
  });
  global.fetch = async (url) => {
    if(String(url).includes('generativelanguage.googleapis.com')){
      return {status:200, ok:true, json:async()=>({candidates:[{content:{parts:[{text:geminiText}]}}]})};
    }
    throw new Error('unexpected '+url);
  };
  const restore = isolateKeys({GEMINI_API_KEY:'test-gemini-not-real'});
  const handler = require('../api/analyze.js');
  const req={method:'POST', headers:{origin:'http://localhost','x-forwarded-for':'9.9.9.9'}, body:{module:'trend', payload:{window:30, checkins:[]}}};
  let status=0, raw='';
  const res={ setHeader(){}, end(s){ raw=s; }, set statusCode(v){ status=v; }, get statusCode(){ return status; } };
  try{
    await handler(req,res);
    assert.equal(status, 200);
    const body=JSON.parse(raw);
    assert.equal(body.ok, true);
    assert.equal(body.source, 'gemini');
    assert.equal(body.result.level, 'yellow');
    assert.ok(!JSON.stringify(body).includes('test-gemini-not-real'));
    assert.ok(!JSON.stringify(body).includes('GEMINI_API_KEY'));
  }finally{
    global.fetch=origFetch;
    restore();
  }
});

test('errCode 會把 AbortError／代號 20 正規成 timeout', () => {
  const abort = new Error('aborted');
  abort.name = 'AbortError';
  abort.code = 20;
  assert.equal(providers.errCode(abort, 'upstream'), 'timeout');
  const named = new Error('aborted');
  named.code = 'ABORT_ERR';
  assert.equal(providers.errCode(named, 'upstream'), 'timeout');
  const missing = new Error('no_openrouter_key');
  missing.code = 'no_openrouter_key';
  assert.equal(providers.errCode(missing, 'upstream'), 'no_openrouter_key');
});

test('Gemini 逾時後會改走 OpenRouter，錯誤碼不是 20', async () => {
  const origFetch = global.fetch;
  const calls=[];
  const restore = isolateKeys({
    GEMINI_TIMEOUT_MS:'40', GEMINI_MODEL_TIMEOUT_MS:'20', OPENROUTER_TIMEOUT_MS:'80',
    GEMINI_API_KEY:'test-gemini-not-real', OPENROUTER_API_KEY:'test-or-not-real'
  });
  global.fetch = async (url, opts) => {
    calls.push(String(url));
    if(String(url).includes('generativelanguage.googleapis.com')){
      await new Promise((_, rej) => {
        const sig = opts && opts.signal;
        if(sig){
          if(sig.aborted){ const e=new Error('aborted'); e.name='AbortError'; e.code=20; rej(e); return; }
          sig.addEventListener('abort', ()=>{ const e=new Error('aborted'); e.name='AbortError'; e.code=20; rej(e); }, {once:true});
        }
      });
    }
    if(String(url).includes('openrouter.ai')){
      return {status:200, ok:true, json:async()=>({choices:[{message:{content:JSON.stringify({level:'green', headline:'本地備援測試', changes:[], observeAtHome:['記錄'], whenToContactVet:'若持續變化，建議盡快聯絡獸醫師。'})}}]})};
    }
    return {status:500, ok:false, json:async()=>({})};
  };
  try{
    const out = await providers.infer('trend', {window:30}, null);
    assert.equal(out.source, 'openrouter');
    assert.equal(out.result.level, 'green');
    assert.ok(calls.some(u=>u.includes('generativelanguage.googleapis.com')));
    assert.ok(calls.some(u=>u.includes('openrouter.ai')));
  }finally{
    global.fetch=origFetch;
    restore();
  }
});

test('extractJson 能解析頂層陣列，不會被第一個物件截斷', () => {
  const raw = `[
  {"type":"vaccine","title":"年度疫苗施打"},
  {"type":"checkup","title":"高齡健檢"}
]`;
  const j = providers.extractJson('前言 '+raw+' 結尾');
  assert.ok(Array.isArray(j));
  assert.equal(j.length, 2);
  assert.equal(j[0].type, 'vaccine');
});


test('Gemini 第一個模型 429 時改走第二個 Gemini 模型（獨立額度）', async () => {
  const origFetch = global.fetch;
  const calls=[];
  const restore = isolateKeys({GEMINI_API_KEY:'test-gemini-not-real'});
  const ok = JSON.stringify({level:'green', headline:'第二模型', changes:[], observeAtHome:['記錄'], whenToContactVet:'若持續變化，建議盡快聯絡獸醫師。'});
  global.fetch = async (url) => {
    const u=String(url);
    calls.push(u);
    if(u.includes('gemini-3.5-flash-lite')) return {status:429, ok:false, json:async()=>({})};
    if(u.includes('generativelanguage.googleapis.com')){
      return {status:200, ok:true, json:async()=>({candidates:[{content:{parts:[{text:ok}]}}]})};
    }
    throw new Error('unexpected '+u);
  };
  try{
    const out = await providers.infer('trend', {window:30}, null);
    assert.equal(out.source, 'gemini');
    assert.equal(out.model, 'gemini-3.1-flash-lite');
    assert.ok(calls.some(u=>u.includes('gemini-3.5-flash-lite')));
    assert.ok(calls.some(u=>u.includes('gemini-3.1-flash-lite')));
  }finally{
    global.fetch=origFetch;
    restore();
  }
});

test('Gemini 與 OpenRouter 都失敗時改走 Groq', async () => {
  const origFetch = global.fetch;
  const calls=[];
  const restore = isolateKeys({
    GEMINI_API_KEY:'test-gemini-not-real',
    OPENROUTER_API_KEY:'test-or-not-real',
    GROQ_API_KEY:'test-groq-not-real',
    GEMINI_TIMEOUT_MS:'40', GEMINI_MODEL_TIMEOUT_MS:'15', OPENROUTER_TIMEOUT_MS:'40', GROQ_TIMEOUT_MS:'80'
  });
  const ok = JSON.stringify({level:'yellow', headline:'Groq 備援', changes:[], observeAtHome:['記錄'], whenToContactVet:'若持續變化，建議盡快聯絡獸醫師。'});
  global.fetch = async (url) => {
    const u=String(url);
    calls.push(u);
    if(u.includes('generativelanguage.googleapis.com') || u.includes('openrouter.ai')){
      return {status:429, ok:false, json:async()=>({})};
    }
    if(u.includes('api.groq.com')){
      return {status:200, ok:true, json:async()=>({choices:[{message:{content:ok}}]})};
    }
    throw new Error('unexpected '+u);
  };
  try{
    const out = await providers.infer('trend', {window:30}, null);
    assert.equal(out.source, 'groq');
    assert.equal(out.model, 'qwen/qwen3.8-27b');
    assert.ok(calls.some(u=>u.includes('generativelanguage.googleapis.com')));
    assert.ok(calls.some(u=>u.includes('openrouter.ai')));
    assert.ok(calls.some(u=>u.includes('api.groq.com')));
  }finally{
    global.fetch=origFetch;
    restore();
  }
});

test('force=openrouter 會跳過 Gemini；未帶測試權杖則忽略強制層級', async () => {
  const origFetch = global.fetch;
  const calls=[];
  const ok = JSON.stringify({level:'green', headline:'強制備援', changes:[], observeAtHome:['記錄'], whenToContactVet:'若持續變化，建議盡快聯絡獸醫師。'});
  const restore = isolateKeys({
    GEMINI_API_KEY:'test-gemini-not-real',
    OPENROUTER_API_KEY:'test-or-not-real',
    PROXY_TEST_TOKEN:'unit-test-token-not-real'
  });
  global.fetch = async (url) => {
    const u=String(url);
    calls.push(u);
    if(u.includes('openrouter.ai')) return {status:200, ok:true, json:async()=>({choices:[{message:{content:ok}}]})};
    if(u.includes('generativelanguage.googleapis.com')) return {status:200, ok:true, json:async()=>({candidates:[{content:{parts:[{text:ok}]}}]})};
    return {status:500, ok:false, json:async()=>({})};
  };
  const handler = require('../api/analyze.js');
  async function run(headers){
    calls.length=0;
    const req={method:'POST', headers:Object.assign({origin:'http://localhost','x-forwarded-for':'8.8.8.8'}, headers), body:{module:'trend', payload:{window:30}}};
    let status=0, raw='';
    const res={ setHeader(){}, end(s){ raw=s; }, set statusCode(v){ status=v; }, get statusCode(){ return status; } };
    await handler(req,res);
    return {status, body:JSON.parse(raw), calls:calls.slice()};
  }
  try{
    const forced = await run({'x-petcare-test-token':'unit-test-token-not-real','x-petcare-force-tier':'openrouter'});
    assert.equal(forced.status, 200);
    assert.equal(forced.body.ok, true);
    assert.equal(forced.body.source, 'openrouter');
    assert.ok(forced.calls.every(u=>!u.includes('generativelanguage.googleapis.com')));
    assert.ok(forced.calls.some(u=>u.includes('openrouter.ai')));

    const ignored = await run({'x-petcare-force-tier':'openrouter'}); // no token
    assert.equal(ignored.body.ok, true);
    assert.equal(ignored.body.source, 'gemini');
    assert.ok(ignored.calls.some(u=>u.includes('generativelanguage.googleapis.com')));

    const wrong = await run({'x-petcare-test-token':'wrong-token','x-petcare-force-tier':'openrouter'});
    assert.equal(wrong.body.source, 'gemini');

    const dumped = JSON.stringify(forced.body)+JSON.stringify(ignored.body);
    assert.ok(!/unit-test-token-not-real|GEMINI_API_KEY|GROQ_API_KEY/.test(dumped));
  }finally{
    global.fetch=origFetch;
    restore();
  }
});

test('force=none 回 ok:false；Cloudflare 在設定帳號與權杖時可被走到', async () => {
  const origFetch = global.fetch;
  const calls=[];
  const ok = JSON.stringify({level:'green', headline:'Workers AI 備援', changes:[], observeAtHome:['記錄'], whenToContactVet:'若持續變化，建議盡快聯絡獸醫師。'});
  const restore = isolateKeys({
    GEMINI_API_KEY:'test-gemini-not-real',
    OPENROUTER_API_KEY:'test-or-not-real',
    GROQ_API_KEY:'test-groq-not-real',
    CLOUDFLARE_ACCOUNT_ID:'acct-not-real',
    CLOUDFLARE_API_TOKEN:'cf-token-not-real',
    PROXY_TEST_TOKEN:'unit-test-token-not-real'
  });
  global.fetch = async (url) => {
    const u=String(url);
    calls.push(u);
    if(u.includes('api.cloudflare.com')) return {status:200, ok:true, json:async()=>({result:{response:ok}})};
    return {status:429, ok:false, json:async()=>({})};
  };
  const handler = require('../api/analyze.js');
  async function run(headers){
    const req={method:'POST', headers:Object.assign({origin:'http://localhost','x-forwarded-for':'7.7.7.7'}, headers), body:{module:'trend', payload:{window:30}}};
    let status=0, raw='';
    const res={ setHeader(){}, end(s){ raw=s; }, set statusCode(v){ status=v; }, get statusCode(){ return status; } };
    await handler(req,res);
    return {status, body:JSON.parse(raw), calls:calls.slice()};
  }
  try{
    const none = await run({'x-petcare-test-token':'unit-test-token-not-real','x-petcare-force-tier':'none'});
    assert.equal(none.status, 200);
    assert.equal(none.body.ok, false);
    assert.equal(none.calls.length, 0);

    calls.length=0;
    const cf = await run({'x-petcare-test-token':'unit-test-token-not-real','x-petcare-force-tier':'cloudflare'});
    assert.equal(cf.body.ok, true);
    assert.equal(cf.body.source, 'cloudflare');
    assert.ok(cf.calls.every(u=>u.includes('api.cloudflare.com')));
    assert.ok(cf.calls.some(u=>u.includes('/accounts/acct-not-real/ai/run/')));
    assert.ok(!JSON.stringify(cf.body).includes('cf-token-not-real'));
  }finally{
    global.fetch=origFetch;
    restore();
  }
});
