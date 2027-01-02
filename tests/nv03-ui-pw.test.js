'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CHROME = '/usr/bin/google-chrome';
const NODE_PW = process.env.NODE_PATH || '/usr/local/lib/pnpm/5/.pnpm/playwright@1.63.0-alpha-2026-08-31/node_modules';
const SHOT_DIR = path.join(ROOT, 'screenshots', 'next-1.2.0');
const VET_URL = 'https://www.google.com/maps/search/?api=1&query=%E9%99%84%E8%BF%91%E5%8B%95%E7%89%A9%E9%86%AB%E9%99%A2';
const FRIENDLY_URL = 'https://www.google.com/maps/search/?api=1&query=%E5%AF%B5%E7%89%A9%E5%8F%8B%E5%96%84%E5%9C%B0%E9%BB%9E';
const SOS_24H_URL = 'https://www.google.com/maps/search/?api=1&query=24%E5%B0%8F%E6%99%82%E5%8B%95%E7%89%A9%E9%86%AB%E9%99%A2';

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

async function withBrowser(run){
  if(!fs.existsSync(CHROME)) return { skipped: true };
  let playwright;
  try{ playwright = require(path.join(NODE_PW, 'playwright')); }
  catch(e){ try{ playwright = require('playwright'); }catch(e2){ return { skipped: true }; } }
  const srv = await startServer();
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await playwright.chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  });
  try{ await run({ browser, base }); }
  finally{ await browser.close(); srv.close(); }
  return { skipped: false };
}

test('NV-02 + NV-03 Playwright 回歸（390×844 與 360×780，繁體中文）', async (t) => {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const r = await withBrowser(async ({ browser, base }) => {
    for(const [w, h] of [[390, 844], [360, 780]]){
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, locale: 'zh-TW' });
      const page = await ctx.newPage();
      let diagMode = 'ok';
      const diagPayloads = [];
      await page.route('**/api/diagnostics', async route => {
        const post = route.request().postDataJSON();
        diagPayloads.push(post);
        if(diagMode === 'ok'){
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, kind: post.kind }) });
        } else {
          await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'storage_not_configured' }) });
        }
      });

      await page.addInitScript(() => {
        localStorage.setItem('pcIntroSeen', '1');
        window.__geoCalled = false;
        if(navigator.geolocation){
          navigator.geolocation.getCurrentPosition = () => { window.__geoCalled = true; };
        }
      });

      await page.goto(base, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.PC && PC.ready, { timeout: 25000 });
      await page.evaluate(async () => {
        if(PC.Demo && !PC.Demo.demoLoaded()) await PC.Demo.loadDemo();
        if(PC.rerender) await PC.rerender();
      });
      await page.waitForSelector('#v-home.on [data-near="home"]');

      // Check NV-03 on Home
      const homeLinks = await page.$$eval('#v-home [data-near="home"] a.near-btn', els =>
        els.map(a => ({ href: a.getAttribute('href'), target: a.getAttribute('target'), rel: a.getAttribute('rel'), text: a.textContent.trim() }))
      );
      assert.equal(homeLinks.length, 2);
      assert.equal(homeLinks[0].href, VET_URL);
      assert.equal(homeLinks[1].href, FRIENDLY_URL);
      assert.equal(homeLinks[0].rel, 'noopener');
      assert.equal(homeLinks[1].rel, 'noopener');
      assert.equal(await page.evaluate(() => window.__geoCalled), false);

      // Check no horizontal overflow on Home
      const homeOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert.equal(homeOverflow, false, 'home horizontal overflow at ' + w);

      // Scroll to bottom and screenshot Home
      await page.screenshot({ path: path.join(SHOT_DIR, `01-home-${w}.png`), fullPage: true });

      // Go to SOS page
      await page.click('#sosBig');
      await page.waitForSelector('#v-sos.on [data-near="sos"]');
      const sosCheck = await page.evaluate((urls) => {
        const pad = document.querySelector('#v-sos .pad');
        const red = pad.querySelector('a.big-btn.red');
        const near = pad.querySelector('[data-near="sos"]');
        const links = [...near.querySelectorAll('a.near-btn')].map(a => a.getAttribute('href'));
        const vetCard = [...pad.querySelectorAll('.card h3')].find(h => h.textContent.includes('我的醫院電話'));
        return {
          redHref: red && red.getAttribute('href'),
          links,
          orderOk: !!(red && near && vetCard && (red.compareDocumentPosition(near) & 4) && (near.compareDocumentPosition(vetCard) & 4)),
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      }, { VET_URL, FRIENDLY_URL, SOS_24H_URL });
      assert.equal(sosCheck.redHref, SOS_24H_URL);
      assert.deepEqual(sosCheck.links, [VET_URL, FRIENDLY_URL]);
      assert.equal(sosCheck.orderOk, true);
      assert.equal(sosCheck.overflow, false, 'sos horizontal overflow at ' + w);
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(SHOT_DIR, `02-sos-${w}.png`), fullPage: true });

      // Go back home and open Settings
      await page.click('#tabs button[data-t="home"]');
      await page.waitForSelector('#v-home.on #setBtn');
      await page.click('#setBtn');
      await page.waitForSelector('#sheet.on #fb');
      const fbSub = await page.textContent('#fb small');
      assert.equal(fbSub.trim(), '在 App 內寫下想法或問題');
      await page.screenshot({ path: path.join(SHOT_DIR, `03-settings-${w}.png`) });

      // Open Feedback Sheet
      await page.click('#fb');
      await page.waitForSelector('#sheet.on #fbForm');
      await page.screenshot({ path: path.join(SHOT_DIR, `04-feedback-empty-${w}.png`) });

      // Short text validation (<5 chars)
      await page.fill('#fbText', '太短');
      await page.click('#fbSubmit');
      assert.equal(await page.isVisible('#fbErr'), true);

      // Invalid email validation keeps text
      await page.fill('#fbText', '提醒設定好之後，隔天打開 App 沒有看到通知。');
      await page.fill('#fbMail', 'bad-email');
      await page.click('#fbSubmit');
      assert.equal(await page.isVisible('#fbErr'), true);
      assert.equal(await page.inputValue('#fbText'), '提醒設定好之後，隔天打開 App 沒有看到通知。');

      // Failed submit keeps content and shows error + mailto button
      diagMode = 'fail';
      await page.fill('#fbMail', 'kai.test@example.com');
      await page.click('#fbSubmit');
      await page.waitForSelector('#fbErr:not([hidden])');
      assert.match(await page.textContent('#fbErr'), /目前無法送出/);
      assert.equal(await page.inputValue('#fbText'), '提醒設定好之後，隔天打開 App 沒有看到通知。');
      await page.screenshot({ path: path.join(SHOT_DIR, `06-feedback-failed-${w}.png`) });

      // Successful submit
      diagMode = 'ok';
      diagPayloads.length = 0;
      await page.click('#fbSubmit');
      await page.waitForSelector('.fb-done');
      assert.match(await page.textContent('.fb-done h3'), /已收到，謝謝你的回報/);
      assert.equal(diagPayloads.length, 1);
      const sent = diagPayloads[0];
      assert.equal(sent.kind, 'report');
      assert.equal(sent.reply_email, 'kai.test@example.com');
      const expectedVer = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8')).version;
    assert.equal(sent.app_version, expectedVer);
      assert.ok(!JSON.stringify(sent).includes('豆豆'), 'must not include pet name/data');
      await page.screenshot({ path: path.join(SHOT_DIR, `05-feedback-sent-${w}.png`) });

      await ctx.close();
    }
  });
  if(r.skipped) t.skip('no chrome/playwright');
});
