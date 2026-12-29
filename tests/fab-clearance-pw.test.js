'use strict';
/**
 * Playwright 回歸：360×780 與 390×844 捲到底時，最後內容必須在中央 FAB 上方。
 * 需要本機 Chrome（/usr/bin/google-chrome）與 playwright。
 */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');
const {spawn} = require('child_process');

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

test('短螢幕捲到底時，AI 結果、本週小結、紀錄、護照最後元素都在 FAB 上方', async (t) => {
  if(!fs.existsSync(CHROME)){ t.skip('no chrome'); return; }
  let playwright;
  try{
    playwright=require(path.join(NODE_PW,'playwright'));
  }catch(e){
    try{ playwright=require('playwright'); }catch(e2){ t.skip('no playwright'); return; }
  }
  const srv=await startServer();
  const port=srv.address().port;
  const base='http://127.0.0.1:'+port+'/';
  const browser=await playwright.chromium.launch({
    executablePath:CHROME, headless:true,
    args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']
  });

  async function check(w,h,kind){
    const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:2,locale:'zh-TW'});
    const page=await ctx.newPage();
    await ctx.addInitScript(()=>{ try{ localStorage.setItem('pcIntroSeen','1'); }catch(e){} });
    await page.goto(base,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>window.PC&&PC.ready,{timeout:25000});
    await page.evaluate(async()=>{
      if(PC.Demo&&!PC.Demo.demoLoaded()) await PC.Demo.loadDemo();
      if(PC.AISafety&&PC.AISafety.setConsent) await PC.AISafety.setConsent();
      if(PC.rerender) await PC.rerender();
    });
    await page.waitForTimeout(300);

    if(kind==='ai' || kind==='track'){
      await page.evaluate(()=>PC.go('track'));
      await page.waitForFunction(()=>document.getElementById('v-track')&&document.getElementById('v-track').classList.contains('on'));
      if(kind==='ai'){
        await page.evaluate(async()=>{
          const p=PC.pet();
          const host=document.querySelector('#aiTrendHost')||document.getElementById('tk');
          await PC.AIPrev.fillTrend(host,p,30,{skipCache:true,localOnly:true});
        });
        await page.waitForSelector('#aiTrendCard');
        await page.waitForTimeout(250);
      }
    }else if(kind==='home'){
      await page.evaluate(()=>PC.go('home'));
      await page.waitForSelector('.weekly-card, #hWeekly');
    }else if(kind==='passport'){
      await page.evaluate(()=>PC.go('passport'));
      await page.waitForFunction(()=>document.getElementById('v-passport')&&document.getElementById('v-passport').classList.contains('on'));
    }

    const info=await page.evaluate((kind)=>{
      const fab=document.querySelector('.fab-disc, #tabVision .fab-disc');
      const fabR=fab?fab.getBoundingClientRect():null;
      const fabTop=fabR?fabR.top-4:null; // include ring
      function lastIn(sel){
        const root=document.querySelector(sel);
        if(!root) return null;
        const nodes=[...root.querySelectorAll('*')].filter(el=>{
          const r=el.getBoundingClientRect();
          const cs=getComputedStyle(el);
          if(cs.display==='none'||cs.visibility==='hidden') return false;
          return r.width>0 && r.height>0;
        });
        if(!nodes.length) return null;
        nodes.sort((a,b)=>b.getBoundingClientRect().bottom-a.getBoundingClientRect().bottom);
        const el=nodes[0];
        const r=el.getBoundingClientRect();
        return {tag:el.tagName, cls:el.className&&String(el.className).slice(0,60), bottom:r.bottom, text:(el.innerText||'').replace(/\s+/g,' ').trim().slice(-60)};
      }
      if(kind==='ai'){
        const target=document.querySelector('#aiTrendCard .visa-foot')
          || document.querySelector('#aiTrendToVet')
          || document.querySelector('#aiTrendCard .row:last-of-type')
          || document.querySelector('#aiTrendCard');
        if(target) target.scrollIntoView({block:'end',inline:'nearest'});
      }else{
        window.scrollTo(0, document.documentElement.scrollHeight);
      }
      const sections={};
      if(kind==='ai'){
        const card=document.querySelector('#aiTrendCard');
        ['變化','居家觀察','何時聯絡獸醫'].forEach(label=>{
          const els=[...card.querySelectorAll('.sec, h3, div, p')].filter(e=>(e.childNodes[0]&&e.childNodes[0].textContent||e.textContent||'').trim()===label);
          const el=els[0];
          if(el){ const r=el.getBoundingClientRect(); sections[label]={top:r.top,bottom:r.bottom,h:r.height}; }
        });
        const btns=card.querySelector('#aiTrendRedo, #aiTrendToVet, .row:last-of-type');
        if(btns){ const r=btns.getBoundingClientRect(); sections.buttons={top:r.top,bottom:r.bottom,h:r.height,text:(btns.innerText||'').trim()}; }
        const last=lastIn('#aiTrendCard');
        return {kind, fabTop, last, sections, vh:innerHeight};
      }
      const last=lastIn('.view.on');
      return {kind, fabTop, last, vh:innerHeight};
    }, kind);

    assert.ok(info.fabTop, kind+' '+w+'x'+h+' 找不到 FAB');
    assert.ok(info.last, kind+' '+w+'x'+h+' 找不到最後元素');
    assert.ok(info.last.bottom < info.fabTop,
      kind+' '+w+'x'+h+' 最後元素 bottom='+Math.round(info.last.bottom)+' 未低於 FAB top='+Math.round(info.fabTop)+' ('+(info.last.text||'')+')');
    if(kind==='ai' && info.sections){
      for(const [k,s] of Object.entries(info.sections)){
        if(s.bottom>0 && s.top<info.vh){
          assert.ok(s.bottom < info.fabTop,
            kind+' '+w+'x'+h+' 「'+k+'」bottom='+Math.round(s.bottom)+' 被 FAB(top='+Math.round(info.fabTop)+') 擋住');
        }
      }
    }
    await ctx.close();
  }

  try{
    for(const [w,h] of [[360,780],[390,844]]){
      await check(w,h,'ai');
      await check(w,h,'track');
      await check(w,h,'home');
      await check(w,h,'passport');
    }
  }finally{
    await browser.close();
    srv.close();
  }
});
