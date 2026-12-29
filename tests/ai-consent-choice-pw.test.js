'use strict';
/**
 * 2026-12-29 AI 使用前說明（Apple 5.1.2(i)）：
 * 第一次使用 AI 前先顯示說明，未按「同意並繼續」前不送出任何資料；
 * 「不使用 AI」記住選擇並改走本機規則／手動填寫；設定可重新選擇。
 * 390×844 與 360×780。
 */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CHROME = '/usr/bin/google-chrome';
const NODE_PW = process.env.NODE_PATH || '/usr/local/lib/pnpm/5/.pnpm/playwright@1.63.0-alpha-2026-08-31/node_modules';
const DISC = '本作品提供之資訊僅供輔助參考，不能取代獸醫師之診斷、治療或專業建議。貓犬之健康與營養需求可能因個體狀況而異，如有健康疑慮或需要調整飲食與照護方式，請諮詢合格獸醫師。';
const FOOD = '/workspace/petcare-photo-test/food-label.png';

function mime(p){ return ({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'})[path.extname(p).toLowerCase()]||'application/octet-stream'; }
function startServer(){
  return new Promise((resolve,reject)=>{
    const srv=http.createServer((req,res)=>{
      let u=decodeURIComponent((req.url||'/').split('?')[0]); if(u==='/') u='/index.html';
      const fp=path.normalize(path.join(ROOT,u));
      if(!fp.startsWith(ROOT)||!fs.existsSync(fp)||fs.statSync(fp).isDirectory()){ res.statusCode=404; res.end('nf'); return; }
      res.setHeader('Content-Type', mime(fp)); fs.createReadStream(fp).pipe(res);
    });
    srv.listen(0,'127.0.0.1',()=>resolve(srv)); srv.on('error',reject);
  });
}

async function setup(browser, base, w, h){
  const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,locale:'zh-TW',serviceWorkers:'block'});
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('pcIntroSeen','1'); }catch(e){} });
  const page=await ctx.newPage();
  const sent=[];
  // 攔截 AI 請求：測試不呼叫真實雲端，只記錄有沒有送出。
  await page.route(/\/api\/analyze/, async route=>{ sent.push(route.request().postData()||''); await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({ok:false,error:'unavailable',retryable:false})}); });
  await page.goto(base,{waitUntil:'networkidle'});
  await page.waitForFunction(()=>window.PC&&PC.ready,{timeout:25000});
  await page.evaluate(async()=>{ if(PC.Demo&&!PC.Demo.demoLoaded()) await PC.Demo.loadDemo(); if(PC.AISafety) await PC.AISafety.revokeConsent(); if(PC.rerender) await PC.rerender(); });
  await page.waitForFunction(()=>/範例・豆豆/.test(document.body.innerText||''),{timeout:20000});
  return {ctx,page,sent};
}
const sheetText = page => page.evaluate(()=> (document.querySelector('#sheetbox')||{}).innerText || '');

for (const [w,h] of [[390,844],[360,780]]) {
  test(`AI 說明：未同意前不送資料；同意後才送；記住選擇（${w}）`, async t => {
    if(!fs.existsSync(CHROME)) return t.skip('no chrome');
    let pw; try{ pw=require(path.join(NODE_PW,'playwright')); }catch(e){ try{ pw=require('playwright'); }catch(e2){ return t.skip('no playwright'); } }
    const srv=await startServer();
    const browser=await pw.chromium.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
    try{
      const {ctx,page,sent}=await setup(browser, 'http://127.0.0.1:'+srv.address().port+'/', w, h);
      await page.evaluate(()=>PC.AIPrev.openCheckup());
      await page.waitForSelector('#aiAgree',{timeout:8000});
      const txt=await sheetText(page);
      for (const s of ['第三方 AI 服務','Google Gemini','OpenRouter','Groq','照片','不會保存','只留在這支手機',DISC]) assert.ok(txt.replace(/\s+/g,'').includes(s.replace(/\s+/g,'')), '說明缺少：'+s);
      assert.match(txt, /同意並繼續/); assert.match(txt, /不使用 AI/);
      assert.ok(!/診斷、治療、治癒或預防/.test(txt.replace(DISC,'')));
      assert.equal(await page.locator('#sheetbox a[href="https://torotyas.github.io/Percare/privacy.html"]').count(), 1);
      // 按鈕完整可見、沒有被切掉
      for (const id of ['#aiAgree','#aiDecline']) {
        const b=await page.locator(id).boundingBox();
        assert.ok(b && b.x>=0 && b.x+b.width<=w+0.5, id+' 超出畫面');
      }
      await page.waitForTimeout(800);
      assert.equal(sent.length, 0, '顯示說明時不可送出資料');
      // 關閉（✕）不記住、不送出
      await page.click('#sheetbox [data-close]');
      await page.waitForTimeout(300);
      assert.equal(await page.evaluate(()=>PC.AIPrev.consentState()), 'unset');
      assert.equal(sent.length, 0);
      // 同意並繼續 → 送出，並記住
      await page.evaluate(()=>PC.AIPrev.openCheckup());
      await page.click('#aiAgree');
      await page.waitForFunction(()=>true);
      for(let i=0;i<40 && sent.length===0;i++) await page.waitForTimeout(250);
      assert.ok(sent.length>0, '同意後應送出分析請求');
      assert.equal(await page.evaluate(()=>PC.AIPrev.consentState()), 'granted');
      await page.reload({waitUntil:'networkidle'});
      await page.waitForFunction(()=>window.PC&&PC.ready,{timeout:25000});
      assert.equal(await page.evaluate(()=>PC.AIPrev.consentState()), 'granted', '重新載入後仍記住同意');
      await ctx.close();
    } finally { await browser.close(); srv.close(); }
  });

  test(`AI 說明：選「不使用 AI」後不送資料，改本機規則；拍照改手動；設定可重新選擇（${w}）`, async t => {
    if(!fs.existsSync(CHROME)) return t.skip('no chrome');
    let pw; try{ pw=require(path.join(NODE_PW,'playwright')); }catch(e){ try{ pw=require('playwright'); }catch(e2){ return t.skip('no playwright'); } }
    const srv=await startServer();
    const browser=await pw.chromium.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
    try{
      const {ctx,page,sent}=await setup(browser, 'http://127.0.0.1:'+srv.address().port+'/', w, h);
      await page.evaluate(()=>PC.AIPrev.openCheckup());
      await page.waitForSelector('#aiDecline',{timeout:8000});
      await page.click('#aiDecline');
      await page.waitForSelector('#ckTrend',{timeout:8000});
      await page.waitForFunction(()=>{ const tr=(document.querySelector('#ckTrend')||{}).innerText||''; const pl=(document.querySelector('#ckPlan')||{}).innerText||''; return tr.length>60 && pl.length>60 && !/正在分析照護關注/.test(tr) && !/正在整理本月建議/.test(pl); },{timeout:20000});
      const res=await sheetText(page);
      assert.match(res, /你選擇不使用 AI/);
      assert.ok(res.replace(/\s+/g,'').includes(DISC.replace(/\s+/g,'')), '本機結果仍要顯示第 35 條');
      assert.equal(await page.evaluate(()=>PC.AIPrev.consentState()), 'declined');
      await page.evaluate(()=>{ const x=document.querySelector('#sheetbox [data-close]'); if(x) x.click(); });
      // 拍照：不送照片，改手動表單
      await page.click('#tabVision'); await page.click('#vFood');
      await page.setInputFiles('#vFile', FOOD);
      await page.waitForSelector('#ff',{timeout:10000});
      await page.waitForTimeout(800);
      assert.equal(sent.length, 0, '不使用 AI 時不可送出任何資料');
      await page.evaluate(()=>{ const x=document.querySelector('#sheetbox [data-close]'); if(x) x.click(); });
      // 重新載入仍記住
      await page.reload({waitUntil:'networkidle'});
      await page.waitForFunction(()=>window.PC&&PC.ready,{timeout:25000});
      assert.equal(await page.evaluate(()=>PC.AIPrev.consentState()), 'declined');
      await page.evaluate(()=>PC.AIPrev.openCheckup());
      await page.waitForSelector('#ckTrend',{timeout:8000});
      assert.equal(await page.locator('#aiAgree').count(), 0, '已選擇後不再重複詢問');
      await page.evaluate(()=>{ const x=document.querySelector('#sheetbox [data-close]'); if(x) x.click(); });
      // 設定 → 重新選擇
      await page.evaluate(()=>PC.go('home'));
      await page.click('#setBtn');
      await page.waitForSelector('#aiRevoke');
      await page.waitForFunction(()=>/不使用 AI/.test((document.querySelector('#aiChoiceState')||{}).textContent||''),{timeout:5000});
      await page.click('#aiRevoke');
      await page.waitForSelector('#aiAgree',{timeout:5000});
      assert.equal(await page.evaluate(()=>PC.AIPrev.consentState()), 'unset');
      await page.click('#aiAgree');
      await page.waitForTimeout(300);
      assert.equal(await page.evaluate(()=>PC.AIPrev.consentState()), 'granted');
      assert.equal(sent.length, 0);
      await ctx.close();
    } finally { await browser.close(); srv.close(); }
  });
}

test('隱私權政策寫出第三方 AI 服務名稱與選擇方式', () => {
  const s=fs.readFileSync(path.join(ROOT,'privacy.html'),'utf8');
  for (const k of ['Google Gemini','OpenRouter','Groq','同意並繼續','不使用 AI','AI 資料使用設定']) assert.ok(s.includes(k), 'privacy.html 缺少 '+k);
});
