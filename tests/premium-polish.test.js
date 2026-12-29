'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

function loadPreventive(){
  const sandbox = { console, Date, setTimeout, clearTimeout, window:{}, module:{}, exports:{} };
  sandbox.window = sandbox;
  sandbox.PC = {
    esc: s => String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
    fmtDT: s => s||'',
    AISafety: {
      disclaimerHtml(){ return '<div class="ai-disclaimer" data-ai-disclaimer="1"><p>本作品提供之資訊僅供輔助參考，不能取代獸醫師之診斷、治療或專業建議。貓犬之健康與營養需求可能因個體狀況而異，如有健康疑慮或需要調整飲食與照護方式，請諮詢合格獸醫師。</p></div>'; },
      sanitize(x){ return x; }
    },
    AILocal: require(path.join(root,'js/ai-local.js')),
    AIClient: {
      analyze: async ()=>({ok:false, error:'upstream', fallback:true}),
      readCache: async ()=>null, writeCache: async()=>{},
      inputHash: ()=>'h', buildTrendPayload:()=>({})
    }
  };
  sandbox.window.PC = sandbox.PC;
  const code = read('js/ai-preventive.js');
  vm.runInNewContext(code, sandbox, {filename:'ai-preventive.js'});
  return sandbox.PC.AIPrev;
}

test('紀錄／項目改成今日打卡、紀錄、項目分段切換，選中態清楚', () => {
  const home = read('js/home.js');
  const css = read('css/theme-premium.css');
  assert.match(home, /class="care-seg"/);
  assert.match(home, /data-care-seg="today"/);
  assert.match(home, /今日打卡/);
  assert.match(home, /data-care-seg="log"/);
  assert.match(home, /data-care-seg="items"/);
  assert.match(home, /role="tablist"/);
  assert.match(home, /bindCareSeg/);
  assert.doesNotMatch(home, /id="hHist"/);
  assert.doesNotMatch(home, /id="hItems"/);
  assert.doesNotMatch(home, /care-links/);
  assert.match(css, /\.care-seg-btn\.on/);
  assert.match(css, /\.care-seg\{/);
});

test('症狀觀察與飲水、排便同樣是主文字加展開，不是灰底停用樣式', () => {
  const js = read('js/quick-observe.js');
  const css = read('css/theme-premium.css');
  const m = js.match(/data-obs-quick="symptom"[^>]*>症狀觀察<\/button><button type="button" class="obs-more" data-obs-open="symptom"/);
  assert.ok(m, '症狀觀察須與飲水／排便一樣：主按鈕一點記錄，旁邊展開');
  assert.match(js, /data-obs-quick="water"/);
  assert.match(js, /data-obs-quick="stool"/);
  const item = js.match(/<div class="obs-item">[\s\S]*?症狀觀察[\s\S]*?<\/div>/);
  assert.ok(item);
  assert.match(item[0], /obs-more/);
  assert.match(item[0], /展開/);
  assert.doesNotMatch(css, /\.obs-btn\s*\{[^}]*background:\s*#?(ccc|ddd|eee|f0f0f0|gray)/i);
  assert.match(css, /\.obs-item \.obs-btn\{background:transparent\}/);
});

test('shouldUseCache：雲端結果可沿用，本機規則快取要再試雲端', () => {
  const API = loadPreventive();
  assert.equal(API.isCloudSource('gemini'), true);
  assert.equal(API.isCloudSource('openrouter'), true);
  assert.equal(API.isCloudSource('groq'), true);
  assert.equal(API.isCloudSource('local'), false);
  assert.equal(API.shouldUseCache({source:'gemini', result:{}}), true);
  assert.equal(API.shouldUseCache({source:'openrouter', result:{}}), true);
  assert.equal(API.shouldUseCache({source:'groq', result:{}}), true);
  assert.equal(API.shouldUseCache({source:'local', result:{}}), false);
  assert.equal(API.shouldUseCache({source:'gemini', fallback:true, result:{}}), false);
  assert.equal(API.shouldUseCache({source:'local', result:{}}, {skipCache:true}), false);
  assert.equal(API.shouldUseCache(null), false);
});

test('runModule 只在雲端失敗後才走本機規則；結果頁雲端來源不加本機字樣', async () => {
  const src = read('js/ai-preventive.js');
  const run = src.slice(src.indexOf('async function runModule'), src.indexOf('function renderTrendResult'));
  assert.match(run, /Client\(\)\.analyze/);
  assert.ok(run.indexOf('Client().analyze') < run.indexOf("source:'local'"));
  assert.match(run, /fallback:true/);
  const API = loadPreventive();
  const html = API.renderTrendResult({ok:true, source:'gemini', result:{level:'green', headline:'近 30 天體重大致持平'}}, 30, {id:'p'});
  assert.match(html, /雲端 AI/);
  assert.doesNotMatch(html, /目前使用本機規則分析/);
  assert.match(html, /不能取代獸醫師之診斷/);
  const local = API.renderTrendResult({ok:true, source:'local', fallback:true, result:{level:'green', headline:'觀察'}}, 30, {id:'p'});
  assert.match(local, /目前使用本機規則分析/);
  const groq = API.sourceLabel('groq');
  assert.match(groq, /雲端 AI/);
  const or = API.sourceLabel('openrouter');
  assert.match(or, /雲端 AI/);
});

test('雲端本月建議若 items 為空，會改走本機規則', () => {
  const src = read('js/ai-preventive.js');
  const run = src.slice(src.indexOf('function planHasItems'), src.indexOf('function renderTrendResult'));
  assert.match(run, /planHasItems/);
  assert.match(run, /module==='plan' && !planHasItems\(r\)/);
  assert.match(run, /Local\(\)\.plan/);
});

test('Proxy 備援順序為 Gemini → OpenRouter → Groq，本機規則不在 proxy 內', () => {
  const api = read('api/analyze.js');
  const g = api.search(/gemini/i);
  const o = api.search(/openrouter/i);
  const q = api.search(/groq/i);
  assert.ok(g>=0 && o>g && q>o, '原始碼須依序出現 Gemini、OpenRouter、Groq');
  assert.doesNotMatch(api, /AILocal|本機規則/);
});
