'use strict';
/**
 * 鎖定版面守門：390×844 與 360×780。正式 app 與精品草稿都必須全過。
 * 更動已定案版面前須經 Kai 同意。
 */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CHROME = '/usr/bin/google-chrome';
const NODE_PW = process.env.NODE_PATH || '/usr/local/lib/pnpm/5/.pnpm/playwright@1.63.0-alpha-2026-08-31/node_modules';
const DISCLAIMER = '本作品提供之資訊僅供輔助參考，不能取代獸醫師之診斷、治療或專業建議。貓犬之健康與營養需求可能因個體狀況而異，如有健康疑慮或需要調整飲食與照護方式，請諮詢合格獸醫師。';
const VIEWPORTS = [[390,844],[360,780]];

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

async function openHome(browser, base, w, h){
  const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:2,locale:'zh-TW'});
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('pcIntroSeen','1'); }catch(e){} });
  const page=await ctx.newPage();
  await page.goto(base,{waitUntil:'networkidle'});
  await page.waitForFunction(()=>window.PC&&PC.ready,{timeout:25000});
  await page.evaluate(async()=>{
    if(PC.Demo&&!PC.Demo.demoLoaded()) await PC.Demo.loadDemo();
    if(PC.rerender) await PC.rerender();
  });
  await page.waitForSelector('#v-home.on');
  return {ctx,page};
}

test('鎖定版面：首頁 header C 左設定、置中標題與英文副標、右 SOS 同列（390 與 360）', async (t) => {
  const r=await withBrowser(async ({browser,base})=>{
    for(const [w,h] of VIEWPORTS){
      const {ctx,page}=await openHome(browser,base,w,h);
      await page.waitForSelector('#v-home.on .cover-c h1, #v-home.on .cover-c .sos-stamp');
      const geo=await page.evaluate(()=>{
        const hdr=document.querySelector('#v-home.on .cover-c');
        const sos=document.querySelector('#v-home.on .cover-c .sos-stamp');
        const set=document.querySelector('#v-home.on .cover-c .icon-btn, #v-home.on #setBtn');
        const title=document.querySelector('#v-home.on .cover-c h1');
        const en=document.querySelector('#v-home.on .cover-c .ph-en');
        const box=el=>el.getBoundingClientRect();
        const textBox=el=>{
          if(!el) return {left:0,right:0,top:0,bottom:0,width:0};
          const r=document.createRange();
          r.selectNodeContents(el);
          const b=r.getBoundingClientRect();
          return b.width>0?b:box(el);
        };
        const hs=box(hdr), ss=box(sos), st=box(set);
        const tt=textBox(title), enBox=textBox(en);
        const titleRight=Math.max(tt.right, enBox.right||0);
        const titleLeft=Math.min(tt.left, enBox.width?enBox.left:tt.left);
        return {
          pos:getComputedStyle(sos).position,
          sosLeft:ss.left, titleRight,
          dy:Math.abs(((ss.top+ss.bottom)/2)-((st.top+st.bottom)/2)),
          titleCx:(titleLeft+titleRight)/2, vw:innerWidth,
          headerH:hs.height, titleText:title&&title.textContent,
          enText:en&&en.textContent,
          setRight:st.right, titleLeft
        };
      });
      assert.equal(geo.pos,'absolute', w+'x'+h+' SOS 須為 absolute');
      assert.match(geo.titleText||'', /寵物健康護照/);
      assert.match(geo.enText||'', /PET HEALTH PASSPORT/);
      assert.ok(geo.sosLeft > geo.titleRight, w+'x'+h+' SOS left '+geo.sosLeft+' > title right '+geo.titleRight);
      assert.ok(geo.dy < 4, w+'x'+h+' SOS/設定中心 y 差 '+geo.dy+' < 4');
      assert.ok(geo.setRight < geo.titleLeft, w+'x'+h+' 設定在標題左側');
      assert.ok(Math.abs(geo.titleCx - geo.vw/2) < 12, w+'x'+h+' 標題須置中');
      assert.ok(geo.headerH <= 96, w+'x'+h+' 頁首高度 '+geo.headerH+' ≤ 96');
      await ctx.close();
    }
  });
  if(r.skipped) t.skip('no chrome/playwright');
});

test('鎖定版面：Nav C 五格與中央金色 AI 拍照（390 與 360）', async (t) => {
  const r=await withBrowser(async ({browser,base})=>{
    for(const [w,h] of VIEWPORTS){
      const {ctx,page}=await openHome(browser,base,w,h);
      const nav=await page.evaluate(()=>{
        const tabs=[...document.querySelectorAll('#tabs button[data-t]')].map(b=>({t:b.dataset.t,label:b.innerText.trim()}));
        const fab=document.querySelector('#tabVision, .tab-fab');
        const disc=document.querySelector('.fab-disc');
        const fabText=fab?(fab.innerText||''):'';
        return {tabs, hasFab:!!fab, fabText, hasDisc:!!disc};
      });
      assert.deepEqual(nav.tabs.map(x=>x.t), ['home','track','care','passport'], w+'x'+h+' 四個分頁');
      assert.equal(nav.tabs.length, 4);
      assert.equal(nav.hasFab, true, w+'x'+h+' 須有中央 FAB');
      assert.match(nav.fabText, /AI 拍照/);
      assert.equal(nav.hasDisc, true);
      assert.ok(!nav.tabs.some(x=>x.t==='pets'||x.t==='sos'));
      await ctx.close();
    }
  });
  if(r.skipped) t.skip('no chrome/playwright');
});

test('鎖定版面：源泉圓體與內文 16px（390 與 360）', async (t) => {
  const r=await withBrowser(async ({browser,base})=>{
    for(const [w,h] of VIEWPORTS){
      const {ctx,page}=await openHome(browser,base,w,h);
      const typo=await page.evaluate(()=>{
        const s=getComputedStyle(document.body);
        return {size:s.fontSize, family:s.fontFamily};
      });
      assert.equal(typo.size,'16px', w+'x'+h+' body 須為 16px，實際 '+typo.size);
      assert.match(typo.family, /GenSenRounded2 TW/);
      await ctx.close();
    }
  });
  if(r.skipped) t.skip('no chrome/playwright');
});

test('鎖定版面：第 35 條聲明全文可見且不被 FAB 遮住（390 與 360）', async (t) => {
  const r=await withBrowser(async ({browser,base})=>{
    for(const [w,h] of VIEWPORTS){
      const {ctx,page}=await openHome(browser,base,w,h);
      await page.waitForSelector('.ai-disclaimer, [data-ai-disclaimer]',{timeout:15000});
      const info=await page.evaluate((full)=>{
        const nodes=[...document.querySelectorAll('.ai-disclaimer, [data-ai-disclaimer], .ai-disclaimer p')];
        const el=nodes.find(n=>(n.innerText||'').includes('不能取代獸醫師之診斷'))||nodes[0];
        if(!el) return {ok:false, reason:'missing'};
        el.scrollIntoView({block:'center'});
        const r=el.getBoundingClientRect();
        const fab=document.querySelector('.fab-disc, #tabVision .fab-disc');
        const fabTop=fab?fab.getBoundingClientRect().top:innerHeight;
        const hdr=document.querySelector('#v-home .cover-c, .hdr');
        const hdrBottom=hdr?hdr.getBoundingClientRect().bottom:0;
        const text=(el.innerText||'').replace(/\s+/g,'');
        const fullC=full.replace(/\s+/g,'');
        return {
          ok:true, hasFull:text.includes(fullC),
          top:r.top, bottom:r.bottom, fabTop, hdrBottom,
          clipped:el.scrollHeight>el.clientHeight+2,
          ellipsis:getComputedStyle(el).textOverflow==='ellipsis'
        };
      }, DISCLAIMER);
      assert.equal(info.ok, true, w+'x'+h+' 找不到條款 35');
      assert.equal(info.hasFull, true, w+'x'+h+' 免責原文須完整');
      assert.equal(info.ellipsis, false);
      assert.ok(info.top >= info.hdrBottom - 1, w+'x'+h+' 聲明不可被頁首遮住');
      assert.ok(info.bottom <= info.fabTop + 1, w+'x'+h+' 聲明不可被 FAB 遮住 '+info.bottom+' vs '+info.fabTop);
      await ctx.close();
    }
  });
  if(r.skipped) t.skip('no chrome/playwright');
});

test('鎖定版面：FAB 不遮內容，使用 --fab-clear（390 與 360）', async (t) => {
  const r=await withBrowser(async ({browser,base})=>{
    for(const [w,h] of VIEWPORTS){
      const {ctx,page}=await openHome(browser,base,w,h);
      const css=await page.evaluate(()=>{
        const cs=getComputedStyle(document.documentElement);
        const view=document.querySelector('.view.on')||document.querySelector('.view');
        const vs=view?getComputedStyle(view):null;
        return {clear:cs.getPropertyValue('--fab-clear').trim(), pad:vs&&vs.paddingBottom};
      });
      assert.ok(css.clear, w+'x'+h+' 須定義 --fab-clear');
      await page.evaluate(()=>PC.go('passport'));
      await page.waitForFunction(()=>document.getElementById('v-passport')&&document.getElementById('v-passport').classList.contains('on'));
      await page.waitForTimeout(200);
      const qa=await page.evaluate(()=>{
        const view=document.getElementById('v-passport');
        const fab=document.querySelector('.fab-disc');
        const fabTop=fab?fab.getBoundingClientRect().top:null;
        const nodes=[...view.querySelectorAll('h1,h2,p,li,button,.card,.list-item,.pad')];
        const last=nodes.filter(n=>{
          const r=n.getBoundingClientRect();
          return r.height>8&&r.width>8;
        }).sort((a,b)=>b.getBoundingClientRect().bottom-a.getBoundingClientRect().bottom)[0];
        if(last) last.scrollIntoView({block:'end'});
        const bottom=last?last.getBoundingClientRect().bottom:0;
        const fabTop2=fab?fab.getBoundingClientRect().top:0;
        return {bottom, fabTop:fabTop2, ok:bottom<=fabTop2+1};
      });
      assert.ok(qa.ok, w+'x'+h+' 護照末端 '+qa.bottom+' 須 < FAB '+qa.fabTop);
      await ctx.close();
    }
  });
  if(r.skipped) t.skip('no chrome/playwright');
});

test('鎖定版面：看診 QR 用按鈕開啟，不常駐頁首（390 與 360）', async (t) => {
  const r=await withBrowser(async ({browser,base})=>{
    for(const [w,h] of VIEWPORTS){
      const {ctx,page}=await openHome(browser,base,w,h);
      await page.evaluate(async()=>{ if(PC.VetPack&&PC.VetPack.open) await PC.VetPack.open(); });
      await page.waitForSelector('#vpShowQr',{timeout:10000});
      const before=await page.evaluate(()=>{
        const m=document.getElementById('vpQrModal');
        const headQr=document.querySelector('.vp-head .vp-qrbox, .vp-head canvas, .vp-head img');
        return {hasBtn:!!document.getElementById('vpShowQr'), hidden:!m||m.hidden||!m.classList.contains('on'), headQr:!!headQr};
      });
      assert.equal(before.hasBtn, true, w+'x'+h+' 須有給獸醫掃描按鈕');
      assert.equal(before.hidden, true, w+'x'+h+' 開啟前彈窗須關閉');
      assert.equal(before.headQr, false, w+'x'+h+' QR 不得常駐頁首');
      await page.click('#vpShowQr');
      await page.waitForFunction(()=>{
        const m=document.getElementById('vpQrModal');
        return m && !m.hidden && (m.classList.contains('on') || m.getBoundingClientRect().height>0);
      });
      await ctx.close();
    }
  });
  if(r.skipped) t.skip('no chrome/playwright');
});

test('鎖定版面：QR 不含晶片號或電話（390 與 360）', async (t) => {
  const r=await withBrowser(async ({browser,base})=>{
    for(const [w,h] of VIEWPORTS){
      const {ctx,page}=await openHome(browser,base,w,h);
      const text=await page.evaluate(()=>{
        const Safety=PC.AISafety||{};
        const pack=PC.VetPack.buildVetPack({
          pet:{name:'豆豆',species:'dog',breed:'貴賓',chip:'900123456',passport:{phone:'0911222333',ownerName:'阿凱'}},
          checkins:[], records:[], reminders:[],
          disclaimer:Safety.DISCLAIMER||'', now:new Date()
        });
        const qr=PC.VetPack.qrText(pack);
        let sos='';
        if(PC.SosCard&&PC.SosCard.qrText){
          const f=PC.SosCard.cardFields({name:'豆豆',chip:'900123456',passport:{phone:'0911222333'}}, {chip:true,phone:true,allergy:true}, PC, {vetPhone:'0222333444'});
          sos=PC.SosCard.qrText(f);
        }
        return {qr, sos};
      });
      assert.doesNotMatch(text.qr, /900123456|0911222333|晶片|電話/);
      if(text.sos) assert.doesNotMatch(text.sos, /900123456|0911222333|晶片|電話/);
      await ctx.close();
    }
  });
  if(r.skipped) t.skip('no chrome/playwright');
});
