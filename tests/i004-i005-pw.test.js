'use strict';
// I-004 & I-005 回歸測試：
// I-004：360 寬時飼料結果的產品名稱完整換行顯示，不被輸入框截斷。
// I-005：紀錄頁體重圖的趨勢標註（如「略為下降・建議觀察」）不與折線重疊。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');

const SITE = process.env.PETCARE_SITE_DIR || '/workspace/petcare-120-prep/Percare';
const SHOT_DIR = '/workspace/petcare-120-prep/screenshots';
const CHROME = '/usr/bin/google-chrome';
const NODE_PW = process.env.NODE_PATH || '/usr/local/lib/pnpm/5/.pnpm/playwright@1.63.0-alpha-2026-08-31/node_modules';

function mime(p){
  const ext = path.extname(p).toLowerCase();
  return ({'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.webmanifest':'application/manifest+json','.json':'application/json'})[ext]||'application/octet-stream';
}

function startServer(){
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const u = decodeURIComponent((req.url || '/').split('?')[0]);
      const fp = path.normalize(path.join(SITE, u === '/' ? 'index.html' : u.replace(/^\//, '')));
      if (!fp.startsWith(SITE) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.statusCode = 404; res.end(); return; }
      res.setHeader('Content-Type', mime(fp));
      res.setHeader('Cache-Control', 'no-cache');
      fs.createReadStream(fp).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

test('I-004 與 I-005：360 寬飼料產品名稱不截斷，體重圖標註不與折線重疊', async () => {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  let chromium; try { ({ chromium } = require('playwright')); } catch (_) { ({ chromium } = require(path.join(NODE_PW.split(':')[0], 'playwright'))); }
  const srv = await startServer();
  const base = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.addInitScript(() => { localStorage.setItem('pcIntroSeen', '1'); });
    await page.goto(base + '/', { waitUntil: 'networkidle' });

    // Load demo pet (Doudou has 30 days of declining weight -> 略為下降)
    await page.evaluate(async () => {
      if (window.PC && window.PC.Demo && !window.PC.Demo.demoLoaded()) await window.PC.Demo.loadDemo();
    });
    await page.click('#tabs [data-t="track"]');
    await page.waitForSelector('.chart-ann', { timeout: 10000 });

    // Check I-005: annotation strictly above SVG plot area (no overlap with polyline or points)
    const i005 = await page.evaluate(() => {
      const ann = document.querySelector('.chart-ann');
      const wrap = ann && ann.closest('.chart-wrap');
      const svg = wrap && wrap.querySelector('svg.chart');
      const line = svg && (svg.querySelector('path, polyline'));
      const annR = ann.getBoundingClientRect();
      const svgR = svg.getBoundingClientRect();
      const lineR = line ? line.getBoundingClientRect() : svgR;
      return {
        text: ann.textContent.trim(),
        annBottom: annR.bottom,
        svgTop: svgR.top,
        lineTop: lineR.top,
        overlapsSvg: annR.bottom > svgR.top + 1,
        overlapsLine: annR.bottom > lineR.top + 1,
        overflowX: document.documentElement.scrollWidth > window.innerWidth
      };
    });
    assert.ok(i005.text.includes('建議觀察'), '應顯示趨勢標註：' + i005.text);
    assert.equal(i005.overlapsSvg, false, '體重圖標註不可重疊 SVG 圖表：' + JSON.stringify(i005));
    assert.equal(i005.overlapsLine, false, '體重圖標註不可重疊折線：' + JSON.stringify(i005));
    assert.equal(i005.overflowX, false, '360 寬不可水平溢出');

    const card = page.locator('.card', { hasText: '體重' }).first();
    await card.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(SHOT_DIR, 'i005-weight-chart-360.png') });

    // Check I-004: open food result form with long product name at 360px
    const sampleName = 'PawMeal Adult Complete 成犬完整營養配方';
    await page.evaluate((name) => {
      const pet = window.PC.S.pets[0];
      window.PC.AIPrev.openFoodForm(pet, {
        product: { name },
        per100g: { kcal: 360 },
        energy: { factor: 1.4, rer: 253, der: 354, gramsPerDay: 98 },
        kcalSource: 'label',
        notes: []
      }, null, 'cloud');
    }, sampleName);
    await page.waitForSelector('#ff [name="title"]', { timeout: 5000 });

    const i004 = await page.evaluate(() => {
      const el = document.querySelector('#ff [name="title"]');
      const r = el.getBoundingClientRect();
      return {
        tag: el.tagName,
        value: el.value,
        clientWidth: el.clientWidth,
        scrollWidth: el.scrollWidth,
        clientHeight: el.clientHeight,
        scrollHeight: el.scrollHeight,
        height: r.height,
        overflowX: document.documentElement.scrollWidth > window.innerWidth
      };
    });
    assert.equal(i004.tag, 'TEXTAREA', '產品名稱應使用可換行 textarea');
    assert.equal(i004.value, sampleName);
    assert.ok(i004.scrollWidth <= i004.clientWidth + 1, '產品名稱不可水平截斷：' + JSON.stringify(i004));
    assert.ok(i004.scrollHeight <= i004.clientHeight + 2, '產品名稱不可垂直截斷：' + JSON.stringify(i004));
    assert.equal(i004.overflowX, false, '360 寬不可水平溢出');

    await page.screenshot({ path: path.join(SHOT_DIR, 'i004-food-title-360.png') });
  } finally {
    await browser.close();
    srv.close();
  }
});
