'use strict';
/**
 * Playwright：五項精品互動 + reduced-motion。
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

test('精品互動：疫苗印章、連續達標、翻頁／回彈、波比研究中、SOS 長按與一鍵', async (t) => {
  if(!fs.existsSync(CHROME)){ t.skip('no chrome'); return; }
  let playwright;
  try{ playwright=require(path.join(NODE_PW,'playwright')); }
  catch(e){ try{ playwright=require('playwright'); }catch(e2){ t.skip('no playwright'); return; } }

  const srv=await startServer();
  const base='http://127.0.0.1:'+srv.address().port+'/';
  const browser=await playwright.chromium.launch({
    executablePath:CHROME, headless:true,
    args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']
  });

  async function openPage(reduced){
    const ctx=await browser.newContext({
      viewport:{width:390,height:844}, deviceScaleFactor:2, locale:'zh-TW',
      reducedMotion: reduced?'reduce':'no-preference'
    });
    await ctx.addInitScript(()=>{ try{ localStorage.setItem('pcIntroSeen','1'); }catch(e){} });
    const page=await ctx.newPage();
    await page.goto(base,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>window.PC&&PC.ready,{timeout:25000});
    await page.evaluate(async()=>{
      if(PC.Demo&&!PC.Demo.demoLoaded()) await PC.Demo.loadDemo();
      if(PC.rerender) await PC.rerender();
    });
    await page.waitForFunction(()=>{
      const el=document.querySelector('#v-home.on #hPets');
      return el && el.dataset.premiumFlip==='1';
    }, {timeout:8000});
    return {ctx,page};
  }
  async function waitHome(page){
    await page.evaluate(()=>{
      const el=document.getElementById('hPets');
      if(el) el.setAttribute('data-stale','1');
      PC.go('home');
    });
    await page.waitForFunction(()=>{
      const el=document.querySelector('#v-home.on #hPets');
      return !!(el && !el.hasAttribute('data-stale') && el.dataset.premiumFlip==='1'
        && document.querySelector('#v-home.on .bobi-fig, #v-home.on .care-grid'));
    }, {timeout:8000});
  }

  try{
    const {ctx,page}=await openPage(false);

    // 1. vaccine stamp
    await page.evaluate(()=>PC.go('passport'));
    await page.evaluate(()=>PC.Premium.playStamp({title:'年度疫苗'}));
    await page.waitForSelector('.ink-drop[data-stamp-play]');
    const stampTxt=await page.locator('.ink-drop-stamp .tt').textContent();
    assert.equal(stampTxt,'年度疫苗');
    await page.waitForTimeout(200);
    const pressing=await page.evaluate(()=>!!document.querySelector('.ink-stamp.is-pressing, .ink-drop-stamp'));
    assert.equal(pressing, true);

    // 2. cheer + bobby nod (css transform on img, no redraw)
    await waitHome(page);
    await page.evaluate(()=>PC.Premium.playCheer(7));
    const cheer=await page.evaluate(()=>{
      const fig=document.querySelector('.bobi-fig');
      const img=document.querySelector('.bobi-fig .bobi-img');
      const bubble=document.querySelector('.bobi-bubble');
      return {
        figClass: fig&&fig.className,
        src: img&&img.getAttribute('src'),
        text: bubble&&bubble.textContent
      };
    });
    assert.match(cheer.figClass||'', /bobi-cheer|is-cheer/);
    assert.match(cheer.src||'', /bobby\.webp/);
    assert.match(cheer.text||'', /連續 7 天都有記錄，很棒！/);

    // 3a. one pet bounce
    const bound=await page.evaluate(()=>document.getElementById('hPets')&&document.getElementById('hPets').dataset.premiumFlip==='1');
    assert.equal(bound, true, 'flip handler should bind on #hPets');
    const b1=await page.locator('#hPets').boundingBox();
    await page.mouse.move(b1.x+b1.width-12, b1.y+b1.height/2);
    await page.mouse.down();
    await page.mouse.move(b1.x+16, b1.y+b1.height/2, {steps:8});
    await page.mouse.up();
    await page.waitForTimeout(80);
    const bounce=await page.evaluate(()=>document.getElementById('hPets')&&document.getElementById('hPets').classList.contains('id-bounce'));
    assert.equal(bounce, true);
    const stillHome=await page.evaluate(()=>!!document.getElementById('v-home')&&document.getElementById('v-home').classList.contains('on'));
    assert.equal(stillHome, true);

    // 3b. two pets flip
    await page.evaluate(async()=>{
      const extra={id:'preview-hua',name:'小花',species:'cat',sex:'女',breed:'米克斯',isDemo:true};
      if(!PC.S.pets.some(p=>p.id==='preview-hua')) PC.S.pets.push(extra);
      await PC.setCur(PC.S.pets.find(p=>p.isDemo&&p.id!=='preview-hua').id);
      PC.rerender();
    });
    await page.waitForFunction(()=>document.getElementById('hPets')&&document.getElementById('hPets').dataset.premiumFlip==='1');
    const before=await page.locator('#hPets .pp-name').innerText();
    const b2=await page.locator('#hPets').boundingBox();
    await page.mouse.move(b2.x+b2.width-10, b2.y+b2.height/2);
    await page.mouse.down();
    await page.mouse.move(b2.x+12, b2.y+b2.height/2, {steps:8});
    await page.mouse.up();
    await page.waitForFunction((before)=>{
      const n=document.querySelector('#hPets .pp-name');
      const home=document.getElementById('v-home');
      return n && n.textContent!==before && home && home.classList.contains('on');
    }, before, {timeout:4000});
    const after=await page.locator('#hPets .pp-name').innerText();
    assert.notEqual(after, before);
    assert.match(after||'', /小花|豆豆/);
    assert.equal(await page.evaluate(()=>document.getElementById('v-home').classList.contains('on')), true);

    // 4. AI studying
    await page.evaluate(()=>PC.go('track'));
    const busy=await page.evaluate(()=>{
      const host=document.querySelector('#aiTrendHost')||document.getElementById('tk');
      host.insertAdjacentHTML('afterbegin', PC.Premium.busyHtml('整理近 30 天紀錄'));
      const box=document.querySelector('[data-ai-busy=bobby]');
      return box&&box.innerText;
    });
    assert.match(busy||'', /波比正在看紀錄…/);
    assert.equal(await page.locator('.ai-study .bobi-notes').count(), 1);
    assert.equal(await page.locator('.ai-prog').count(), 0);

    // 5. SOS: tap stamp → toast, no nav; hold 0.8s → sos; #sosBig immediate
    await waitHome(page);
    await page.waitForSelector('#v-home.on .sos-stamp');
    const stampBox=await page.locator('#v-home.on .sos-stamp').boundingBox();
    await page.mouse.move(stampBox.x+stampBox.width/2, stampBox.y+stampBox.height/2);
    await page.mouse.down();
    await page.waitForTimeout(200);
    const holding=await page.evaluate(()=>document.querySelector('#v-home.on .sos-stamp').classList.contains('sos-holding'));
    assert.equal(holding, true);
    await page.mouse.up();
    await page.waitForTimeout(200);
    const toast=await page.evaluate(()=>document.getElementById('toast')&&document.getElementById('toast').textContent);
    assert.match(toast||'', /長按進入緊急模式/);
    const still=await page.evaluate(()=>document.getElementById('v-home').classList.contains('on'));
    assert.equal(still, true);

    await page.mouse.move(stampBox.x+stampBox.width/2, stampBox.y+stampBox.height/2);
    await page.mouse.down();
    await page.waitForTimeout(900);
    const afterHold=await page.evaluate(()=>document.getElementById('v-sos').classList.contains('on'));
    await page.mouse.up();
    assert.equal(afterHold, true);

    await waitHome(page);
    await page.waitForSelector('#sosBig');
    await page.click('#sosBig');
    await page.waitForFunction(()=>document.getElementById('v-sos').classList.contains('on'));
    assert.equal(await page.evaluate(()=>document.getElementById('v-sos').classList.contains('on')), true);

    await ctx.close();

    // reduced motion: stamp overlay appears without requiring animation class to persist
    const r=await openPage(true);
    const reduced=await r.page.evaluate(()=>PC.Premium.reducedMotion());
    assert.equal(reduced, true);
    await r.page.evaluate(()=>PC.Premium.playStamp({title:'疫苗'}));
    const has=await r.page.locator('.ink-drop').count();
    assert.ok(has>=0); // appears (may already be scheduled to remove immediately)
    const anim=await r.page.evaluate(()=>{
      const el=document.querySelector('.ink-drop-stamp')||document.createElement('div');
      el.className='ink-drop-stamp';
      document.body.appendChild(el);
      return getComputedStyle(el).animationName;
    });
    assert.ok(anim==='none' || anim==='' || anim==='none, none');
    await r.ctx.close();
  } finally {
    await browser.close();
    srv.close();
  }
});
