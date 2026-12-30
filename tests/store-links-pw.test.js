'use strict';
// 網站商店下載連結：設定頁底部「下載 App」只在網頁版顯示，原生 App（Capacitor）內不顯示。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CHROME = '/usr/bin/google-chrome';
const NODE_PW = process.env.NODE_PATH || '/usr/local/lib/pnpm/5/.pnpm/playwright@1.63.0-alpha-2026-08-31/node_modules';
const APPLE = 'https://apps.apple.com/tw/app/id6825632492';
const GOOGLE = 'https://play.google.com/store/apps/details?id=tw.petcare.app';

function mime(p){
  const ext = path.extname(p).toLowerCase();
  return ({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.webmanifest':'application/manifest+json','.json':'application/json'})[ext]||'application/octet-stream';
}

function startServer(){
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      let u = decodeURIComponent((req.url || '/').split('?')[0]);
      if(u === '/') u = '/index.html';
      const fp = path.normalize(path.join(ROOT, u.replace(/^\//, '')));
      if(!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()){
        res.statusCode = 404; res.end('not found'); return;
      }
      res.setHeader('Content-Type', mime(fp));
      fs.createReadStream(fp).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
    srv.on('error', reject);
  });
}

test('商店下載連結：原始碼含網頁版判斷，且只在設定頁底部插入', () => {
  const js = fs.readFileSync(path.join(ROOT, 'js', 'home.js'), 'utf8');
  assert.match(js, /function isNativeAppShell\(\)/);
  assert.match(js, /isNativePlatform/);
  const marker = '${storeDownloadHtml()}';
  assert.ok(js.includes(marker));
  const settings = js.slice(js.indexOf('function settingsSheet(){'));
  const block = settings.slice(0, settings.indexOf('box=>{'));
  assert.ok(block.indexOf(marker) > block.indexOf('意見回饋'), '下載 App 應放在設定頁既有項目之後');
  assert.ok(block.indexOf(marker) < block.indexOf('寵物健康護照 v${APP_VERSION}'), '下載 App 應在版本列之前');
});

test('商店下載連結：介紹頁、隱私權政策、使用條款都有兩個商店連結', () => {
  for(const f of ['about.html', 'privacy.html', 'terms.html']){
    const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(html.includes(APPLE), f + ' 缺 App Store 連結');
    assert.ok(html.includes(GOOGLE), f + ' 缺 Google Play 連結');
  }
  const about = fs.readFileSync(path.join(ROOT, 'about.html'), 'utf8');
  assert.ok(about.includes('img/seo/qr-appstore.png') && about.includes('img/seo/qr-googleplay.png'), 'about.html 缺商店 QR');
  for(const f of ['qr-appstore.png', 'qr-googleplay.png']) assert.ok(fs.existsSync(path.join(ROOT, 'img', 'seo', f)), f + ' 不存在');
  const css = fs.readFileSync(path.join(ROOT, 'css', 'about.css'), 'utf8');
  assert.match(css, /\.qr-desktop\{display:none\}/, 'QR 預設（手機）應隱藏');
  assert.match(css, /@media \(min-width:768px\)\{\s*\.qr-desktop\{display:block/, 'QR 應在 768px 以上顯示');
});

test('商店下載連結：網頁版設定頁顯示，模擬原生 App 時不顯示（390×844）', async (t) => {
  if(!fs.existsSync(CHROME)){ t.skip('沒有 Chrome'); return; }
  let playwright;
  try{ playwright = require(path.join(NODE_PW, 'playwright')); }
  catch(e){ try{ playwright = require('playwright'); }catch(e2){ t.skip('沒有 Playwright'); return; } }
  const srv = await startServer();
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await playwright.chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
  try{
    async function openSettings(native){
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-TW', serviceWorkers: 'block' });
      const page = await ctx.newPage();
      await page.addInitScript((native) => {
        localStorage.setItem('pcIntroSeen', '1');
        if(native) window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: {} };
      }, native);
      await page.goto(base, { waitUntil: 'load' });
      await page.waitForSelector('#setBtn');
      await page.click('#setBtn');
      await page.waitForSelector('#sheet.on');
      const info = await page.evaluate(() => {
        const el = document.querySelector('#storeDownload');
        return {
          present: !!el,
          text: el ? el.textContent.replace(/\s+/g, ' ').trim() : '',
          hrefs: el ? [...el.querySelectorAll('a')].map(a => a.getAttribute('href')) : [],
          settingsTitle: (document.querySelector('#sheetbox h2') || {}).textContent || ''
        };
      });
      await ctx.close();
      return info;
    }
    const web = await openSettings(false);
    assert.equal(web.settingsTitle, '設定');
    assert.equal(web.present, true, '網頁版設定頁應顯示「下載 App」');
    assert.match(web.text, /下載 App/);
    assert.deepEqual(web.hrefs, [APPLE, GOOGLE]);

    const native = await openSettings(true);
    assert.equal(native.settingsTitle, '設定');
    assert.equal(native.present, false, '原生 App 內不應顯示商店下載連結');
  } finally {
    await browser.close();
    srv.close();
  }
});
