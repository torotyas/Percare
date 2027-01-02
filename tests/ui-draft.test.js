const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

test('底部導覽為方案 C：四個分頁加中央 AI 拍照，沒有毛孩／緊急分頁', () => {
  const html = read('index.html');
  assert.match(html, /id="tabVision"/);
  assert.match(html, /AI 拍照/);
  assert.match(html, /data-t="home"/);
  assert.match(html, /data-t="track"/);
  assert.match(html, /data-t="care"/);
  assert.match(html, /data-t="passport"/);
  assert.equal((html.match(/data-t="/g) || []).length, 4);
  assert.doesNotMatch(html, /data-t="pets"/);
  assert.doesNotMatch(html, /data-t="sos"/);
});

test('使用自托管源泉圓體 GenSenRounded2 TW，不再引用 Noto Serif TC', () => {
  const css = read('css/theme-passport.css');
  assert.match(css, /GenSenRounded2 TW/);
  assert.match(css, /GenSenRounded2TW-M\.woff2/);
  assert.match(css, /GenSenRounded2TW-R\.woff2/);
  assert.match(css, /font-size:16px/);
  assert.doesNotMatch(css, /Noto Serif TC/);
  assert.ok(fs.existsSync(path.join(root, 'fonts/GenSenRounded2TW-R.woff2')));
  assert.ok(fs.existsSync(path.join(root, 'fonts/GenSenRounded2TW-M.woff2')));
});

test('頁首有 SOS 印章，證件頁有切換／管理，波比為透明圖', () => {
  const chrome = read('js/ui-chrome.js');
  assert.match(chrome, /function sosStamp/);
  assert.match(chrome, /data-go-sos/);
  assert.match(chrome, /切換／管理/);
  assert.match(chrome, /img\/bobby\.webp/);
  assert.ok(fs.existsSync(path.join(root, 'img/bobby.webp')));
  const boot = read('js/boot.js');
  assert.match(boot, /tabVision/);
  assert.match(boot, /openVision/);
  assert.match(boot, /data-go-sos/);
});

test('提醒、護照、緊急頁面原始碼不再含 emoji', () => {
  for (const f of ['js/care.js', 'js/passport.js', 'js/sos.js']) {
    const src = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '');
    // typographic marks like ✓ ✕ ＋ are allowed; emoji pictographs are not
    const hits = [];
    for (const line of src.split(/\n/)) {
      if (line.includes("hdr('")) continue; // unused first arg in passport chrome
      const stripped = line.replace(/[\u2713\u2714\u2715\u2716\u2717\u2718\uff0b]/g, '');
      if (EMOJI.test(stripped)) hits.push(line.trim());
    }
    assert.equal(hits.length, 0, f + ' still has visible emoji: ' + hits.slice(0, 5).join(' | '));
  }
});

test('OCR、toast、設定範例鈕、物種預設照護項與相關畫面不再含 pictograph emoji', () => {
  const files = [
    'js/ai.js','js/ai-preventive.js','js/home.js','js/species.js','js/demo-data.js',
    'js/pets.js','js/track.js','js/boot.js','js/platform.js','js/ai-safety.js','js/summary.js'
  ];
  for (const f of files) {
    const src = read(f).replace(/\/\*[\s\S]*?\*\//g, '');
    const hits = [];
    for (const line of src.split(/\n/)) {
      const stripped = line.replace(/[\u2713\u2714\u2715\u2716\u2717\u2718\uff0b]/g, '');
      if (EMOJI.test(stripped)) hits.push(line.trim());
    }
    assert.equal(hits.length, 0, f + ' still has visible emoji: ' + hits.slice(0, 5).join(' | '));
  }
  assert.match(read('js/species.js'), /CARE_DEFAULTS=\{dog:\['刷牙'/);
  assert.match(read('js/ai-preventive.js'), /id="demoLoad"/);
  assert.doesNotMatch(read('js/ai-preventive.js'), /🧪|🧹|🔏/);
});

test('內頁頁首只有頁名與副標，不再疊品牌小字', () => {
  const src = read('js/core.js');
  const fn = src.slice(src.indexOf('function hdr('), src.indexOf('function empty('));
  assert.doesNotMatch(fn, /ph-brand/);
  assert.doesNotMatch(fn, /PET HEALTH PASSPORT/);
  assert.match(fn, /<h1>\${esc\(title\)}<\/h1>/);
  assert.match(fn, /sosStamp/);
  const css = read('css/theme-passport.css');
  assert.match(css, /\.pass-hdr \.sos-stamp/);
  assert.match(css, /--fab-over/);
  assert.match(css, /--fab-clear/);
  assert.match(css, /scroll-padding-bottom:\s*var\(--fab-clear\)/);
  assert.match(css, /\.view\{padding-bottom:var\(--fab-clear\)/);
});

test('首頁頂部為方案 C：置中標題、無大圓章、小設定與縮小 SOS', () => {
  const chrome = read('js/ui-chrome.js');
  const fn = chrome.slice(chrome.indexOf('function coverHeader'), chrome.indexOf('function largeTitle'));
  assert.match(fn, /cover-c/);
  assert.match(fn, /PET HEALTH PASSPORT/);
  assert.match(fn, /sosStamp/);
  assert.doesNotMatch(fn, /pc-seal/);
  const home = read('js/home.js');
  assert.match(home, /id="setBtn"/);
  assert.match(home, /coverHeader\(setBtn\)/);
  const css = read('css/theme-passport.css');
  assert.match(css, /\.cover-c \.pc-seal\{display:none\}/);
  assert.match(css, /\.cover-c \.sos-stamp/);
  assert.match(css, /\.pp-photo-wrap \.id-stamp/);
  assert.match(css, /right:-7px/);
  assert.match(css, /bottom:-7px/);
  assert.match(css, /width:42px/);
  assert.match(css, /\.id-page\{margin-bottom:18px\}/);
});


test('草稿已接入下一件事、每週小結、看診一頁與使用介紹腳本', () => {
  const html = read('index.html');
  const sw = read('sw.js');
  for (const f of ['js/diagnostics.js','js/next-action.js','js/weekly.js','js/vet-pack.js','js/intro.js']) {
    assert.match(html, new RegExp(f.replace('.','\\.')));
    assert.match(sw, new RegExp(f.replace('.','\\.')));
    assert.ok(require('fs').existsSync(require('path').join(root, f)));
  }
  assert.match(sw, new RegExp("const VER='petcare-v\\d+-" + JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'version.json'), 'utf8')).version.replace(/\./g, '\\.') + "'"));
  assert.match(sw, /img\/doudou\.webp/);
});

test('使用介紹最後一步會完整展示條款 35', () => {
  const intro = read('js/intro.js');
  assert.match(intro, /PC\.Intro/);
  assert.match(intro, /showDisclaimer:\s*true/);
  assert.match(intro, /disclaimerHtml/);
});

test('範例豆豆列表用插圖而非爪印佔位，QR 彈窗會遮住工具列', () => {
  const core = read('js/core.js');
  assert.match(core, /function ava\(/);
  assert.match(core, /img\/doudou\.webp/);
  assert.match(core, /p\.isDemo/);
  const css = read('css/theme-passport.css');
  assert.match(css, /body\.vpqr-open \.vp-toolbar/);
  assert.match(css, /visibility:\s*hidden/);
  assert.match(css, /\.vp-qr-modal\{[\s\S]*position:\s*fixed/);
  assert.match(css, /\.ai-basis/);
  assert.match(css, /\.ai-fallback/);
  assert.ok(require('fs').existsSync(require('path').join(root, 'img/doudou.webp')));
  assert.ok(require('fs').existsSync(require('path').join(root, 'img/doudou.svg')));
});
