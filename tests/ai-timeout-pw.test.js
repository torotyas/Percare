'use strict';
/**
 * 雲端不回應時須在逾時後改走本機規則；關掉重開不可沿用卡住的狀態。
 * 給獸醫掃描的關閉只關 QR，看診摘要仍在。
 */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CHROME = '/usr/bin/google-chrome';
const NODE_PW = process.env.NODE_PATH || '/usr/local/lib/pnpm/5/.pnpm/playwright@1.63.0-alpha-2026-08-31/node_modules';

function mime(p){
  const ext=path.extname(p).toLowerCase();
  return ({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.webmanifest':'application/manifest+json','.json':'application/json'})[ext]||'application/octet-stream';
}
function startServer(){
  return new Promise((resolve,reject)=>{
    const srv=http.createServer((req,res)=>{
      let u=decodeURIComponent((req.url||'/').split('?')[0]);
      if(u==='/') u='/index.html';
      const fp=path.normalize(path.join(ROOT, u.replace(/^\//,'')));
      if(!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()){
        res.statusCode=404; res.end('not found'); return;
      }
      res.setHeader('Content-Type', mime(fp));
      fs.createReadStream(fp).pipe(res);
    });
    srv.listen(0,'127.0.0.1',()=>resolve(srv));
    srv.on('error',reject);
  });
}

async function withBrowser(run){
  if(!fs.existsSync(CHROME)) return {skipped:true};
  let playwright;
  try{ playwright=require(path.join(NODE_PW,'playwright')); }
  catch(e){ try{ playwright=require('playwright'); }catch(e2){ return {skipped:true}; } }
  const srv=await startServer();
  const base='http://127.0.0.1:'+srv.address().port+'/';
  const browser=await playwright.chromium.launch({
    executablePath:CHROME, headless:true,
    args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']
  });
  try{ await run({browser,base}); }
  finally{ await browser.close(); srv.close(); }
  return {skipped:false};
}

async function openDemo(browser, base){
  const ctx=await browser.newContext({viewport:{width:390,height:844},locale:'zh-TW'});
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('pcIntroSeen','1'); }catch(e){} });
  const page=await ctx.newPage();
  await page.goto(base,{waitUntil:'networkidle'});
  await page.waitForFunction(()=>window.PC&&PC.ready,{timeout:25000});
  await page.evaluate(async()=>{
    if(PC.Demo&&!PC.Demo.demoLoaded()) await PC.Demo.loadDemo();
    if(PC.AISafety&&PC.AISafety.setConsent) await PC.AISafety.setConsent();
    PC.AI_TIMEOUT_MS=800;
    if(PC.rerender) await PC.rerender();
  });
  await page.waitForFunction(()=>/範例・豆豆/.test(document.body.innerText||''),{timeout:15000});
  return {ctx,page};
}

async function hangPlanRoute(page){
  await page.route('**/api/analyze', async route=>{
    let body={};
    try{ body=route.request().postDataJSON()||{}; }catch(e){}
    if(body.module==='plan') return; // never fulfill
    const ok = {
      trend:{level:'yellow',headline:'近 30 天需要多留意',changes:[{text:'體重有下降'}],observeAtHome:['持續記錄'],whenToContactVet:'建議與獸醫師討論',dataSufficiency:'ok',missing:[]},
      vetbrief:{keyChanges:['體重下降'],timeline:[],questionsForVet:['目前的飲食與份量需要調整嗎？','接下來的預防保健建議怎麼安排？','在家還有哪些日常觀察值得帶來討論？'],bringToVisit:[]}
    };
    const result=ok[body.module]||ok.trend;
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,source:'gemini',result})});
  });
}

test('Proxy 不回應時，預防健檢的本月建議會在逾時後改走本機規則', async () => {
  const r=await withBrowser(async ({browser,base})=>{
    const {ctx,page}=await openDemo(browser,base);
    await hangPlanRoute(page);
    await page.evaluate(()=>PC.AIPrev.openCheckup());
    await page.waitForSelector('#ckPlan',{timeout:8000});
    await page.waitForFunction(()=>{
      const t=(document.querySelector('#ckPlan')||{}).innerText||'';
      return t && !/正在整理本月建議/.test(t);
    },{timeout:5000});
    const st=await page.evaluate(()=>{
      const plan=(document.querySelector('#ckPlan')||{}).innerText||'';
      const trend=(document.querySelector('#ckTrend')||{}).innerText||'';
      return {
        plan, trend,
        planBusy:/正在整理本月建議|波比正在看紀錄/.test(plan)&&!/本月預防保健建議|本月建議/.test(plan),
        planLocal:/目前使用本機規則分析/.test(plan),
        trendCloud:/雲端 AI/.test(trend),
        planItems:document.querySelectorAll('#ckPlan .plan-item').length,
        disc:/不能取代獸醫師之診斷、治療或專業建議/.test(plan)
      };
    });
    assert.equal(st.planBusy, false, st.plan.slice(0,400));
    assert.equal(st.planLocal, true, 'plan should fall back to local: '+st.plan.slice(0,400));
    assert.ok(st.planItems>=1, 'local plan should have items');
    assert.equal(st.disc, true);
    await ctx.close();
  });
  if(r.skipped) return;
});

test('預防健檢關掉再打開，不會沿用卡住的本月建議', async () => {
  const r=await withBrowser(async ({browser,base})=>{
    const {ctx,page}=await openDemo(browser,base);
    await hangPlanRoute(page);
    await page.evaluate(()=>PC.AIPrev.openCheckup());
    await page.waitForSelector('#ckPlan');
    await page.waitForTimeout(120);
    await page.evaluate(()=>PC.closeSheet());
    await page.waitForTimeout(80);
    await page.evaluate(()=>PC.AIPrev.openCheckup());
    await page.waitForSelector('#ckPlan');
    await page.waitForFunction(()=>{
      const t=(document.querySelector('#ckPlan')||{}).innerText||'';
      return t && !/正在整理本月建議/.test(t);
    },{timeout:5000});
    const st=await page.evaluate(()=>{
      const plan=(document.querySelector('#ckPlan')||{}).innerText||'';
      return {busy:/正在整理本月建議/.test(plan), local:/目前使用本機規則分析/.test(plan)};
    });
    assert.equal(st.busy, false);
    assert.equal(st.local, true);
    await ctx.close();
  });
  if(r.skipped) return;
});

test('給獸醫掃描關掉 QR 時，看診前摘要仍開著', async () => {
  const r=await withBrowser(async ({browser,base})=>{
    const {ctx,page}=await openDemo(browser,base);
    await page.evaluate(async()=>{ if(PC.VetPack&&PC.VetPack.open) await PC.VetPack.open(); });
    await page.waitForSelector('#vetPackOv.on #vetPackPage, #vetPackOv.on .vet-pack-page',{timeout:15000});
    await page.click('#vpShowQr');
    await page.waitForSelector('#vpQrModal.on, #vpQrModal:not([hidden])');
    const opened=await page.evaluate(()=>({
      qrOn:document.getElementById('vpQrModal') && !document.getElementById('vpQrModal').hidden,
      packOn:document.getElementById('vetPackOv').classList.contains('on'),
      bodyQr:document.body.classList.contains('vpqr-open'),
      bodyPack:document.body.classList.contains('vetpack-open')
    }));
    assert.equal(opened.qrOn, true);
    assert.equal(opened.packOn, true);
    assert.equal(opened.bodyQr, true);
    await page.click('#vpQrClose');
    await page.waitForFunction(()=>{
      const m=document.getElementById('vpQrModal');
      return m && m.hidden && !m.classList.contains('on');
    },{timeout:5000});
    const after=await page.evaluate(()=>({
      qrHidden:document.getElementById('vpQrModal').hidden,
      qrOn:document.getElementById('vpQrModal').classList.contains('on'),
      packOn:document.getElementById('vetPackOv').classList.contains('on'),
      pageOn:!!document.getElementById('vetPackPage'),
      bodyQr:document.body.classList.contains('vpqr-open'),
      bodyPack:document.body.classList.contains('vetpack-open')
    }));
    assert.equal(after.qrHidden, true);
    assert.equal(after.qrOn, false);
    assert.equal(after.packOn, true, 'summary overlay should stay open');
    assert.equal(after.pageOn, true);
    assert.equal(after.bodyQr, false);
    assert.equal(after.bodyPack, true);
    await ctx.close();
  });
  if(r.skipped) return;
});
