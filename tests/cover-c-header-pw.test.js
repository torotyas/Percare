'use strict';
/**
 * 方案 C 頁首回歸：設定、置中標題、SOS 同一列；SOS 在標題右側。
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

test('首頁方案 C：SOS 在標題右側，且與設定鍵同一列垂直置中（390×844 與 360×780）', async (t) => {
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

  try{
    for(const [w,h] of [[390,844],[360,780]]){
      const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:2,locale:'zh-TW'});
      await ctx.addInitScript(()=>{ try{ localStorage.setItem('pcIntroSeen','1'); }catch(e){} });
      const page=await ctx.newPage();
      await page.goto(base,{waitUntil:'networkidle'});
      await page.waitForFunction(()=>window.PC&&PC.ready,{timeout:25000});
      await page.evaluate(async()=>{
        if(PC.Demo&&!PC.Demo.demoLoaded()) await PC.Demo.loadDemo();
        if(PC.rerender) await PC.rerender();
      });
      await page.waitForSelector('#v-home.on .cover-c .sos-stamp, #v-home.on .cover-c h1');
      const geo=await page.evaluate(()=>{
        const hdr=document.querySelector('#v-home.on .cover-c');
        const sos=document.querySelector('#v-home.on .cover-c .sos-stamp');
        const set=document.querySelector('#v-home.on .cover-c .icon-btn, #v-home.on #setBtn');
        const title=document.querySelector('#v-home.on .cover-c h1');
        const r=el=>el.getBoundingClientRect();
        const hs=r(hdr), ss=r(sos), st=r(set), tt=r(title);
        return {
          sos:{left:ss.left,right:ss.right,cy:(ss.top+ss.bottom)/2,cx:(ss.left+ss.right)/2},
          set:{left:st.left,right:st.right,cy:(st.top+st.bottom)/2},
          title:{left:tt.left,right:tt.right,cy:(tt.top+tt.bottom)/2},
          hdr:{top:hs.top,bottom:hs.bottom,height:hs.height},
          pos:getComputedStyle(sos).position
        };
      });
      assert.equal(geo.pos, 'absolute', w+'x'+h+' SOS should stay absolutely placed');
      assert.ok(geo.sos.left > geo.title.right,
        w+'x'+h+' SOS left '+geo.sos.left+' should be > title right '+geo.title.right);
      const dy=Math.abs(geo.sos.cy - geo.set.cy);
      assert.ok(dy < 4,
        w+'x'+h+' SOS/settings center y diff '+dy+' should be < 4px (sos='+geo.sos.cy+' set='+geo.set.cy+')');
      assert.ok(geo.set.right < geo.title.left, w+'x'+h+' settings should be left of the title');
      await ctx.close();
    }
  } finally {
    await browser.close();
    srv.close();
  }
});
