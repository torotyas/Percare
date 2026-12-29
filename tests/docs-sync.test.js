'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

const INFRA = new Set([
  'css/style.css','css/theme-passport.css',
  'js/species.js','js/db.js','js/platform.js','js/core.js','js/ui-chrome.js',
  'js/pets.js','js/track.js','js/care.js','js/passport.js','js/summary.js',
  'js/sos.js','js/ai-safety.js','js/ai-normalize.js','js/ai-client.js','js/ai-local.js',
  'js/home.js','js/ai.js','js/demo-data.js','js/ai-preventive.js','js/next-action.js',
  'js/weekly.js','js/vet-pack.js','js/intro.js','js/boot.js'
]);

test('新接入的功能檔必須寫進 FEATURES、RULES 或 DESIGN', () => {
  const html = read('index.html');
  const wired = [
    ...[...html.matchAll(/\bsrc="(js\/[^"]+)"/g)].map(m=>m[1]),
    ...[...html.matchAll(/\bhref="(css\/[^"]+)"/g)].map(m=>m[1])
  ];
  const docs = ['docs/FEATURES.md','docs/RULES.md','docs/DESIGN-1.1.0.md']
    .map(f=>fs.existsSync(path.join(root,f))?read(f):'').join('\n');
  const missing = [];
  for(const f of wired){
    if(INFRA.has(f) || f.startsWith('vendor/')) continue;
    if(!docs.includes(f)) missing.push(f);
  }
  assert.deepEqual(missing, [], '這些檔已接入 index.html，但 FEATURES／RULES／DESIGN 沒有寫到路徑：'+missing.join(', '));
});
