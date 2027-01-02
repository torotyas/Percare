'use strict';
// 聯絡信箱守門測試（Kai 2027-01-02 13:55）：
// 所有公開頁面與 App 內意見回饋改用電子郵件的聯絡信箱一律為 torotyas@gmail.com，
// 正式出貨的網頁檔案不可出現 kai.pobi666（排除既有的 Portaly 贊助網址 portaly.cc/kai.pobi666/support）。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SITE = process.env.PETCARE_SITE_DIR || '/workspace/petcare-120-prep/Percare';

function listShippedFiles(dir, rel = '') {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? rel + '/' + ent.name : ent.name;
    if (['.git', 'node_modules', 'docs', 'tests', 'screenshots', 'db', '.github', 'scripts'].includes(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...listShippedFiles(full, r));
    else if (/\.(html|js|css|json|xml|txt|webmanifest)$/i.test(ent.name)) out.push({ rel: r, full });
  }
  return out;
}

test('正式出貨網頁檔案不可出現 kai.pobi666@gmail.com 或非 Portaly 的 kai.pobi666', () => {
  for (const f of listShippedFiles(SITE)) {
    const txt = fs.readFileSync(f.full, 'utf8');
    assert.ok(!/kai\.pobi666@gmail\.com/i.test(txt), f.rel + ' 仍含舊信箱 kai.pobi666@gmail.com');
    const stripped = txt.replace(/https:\/\/portaly\.cc\/kai\.pobi666\/support/gi, '');
    assert.ok(!/kai\.pobi666/i.test(stripped), f.rel + ' 仍含 kai.pobi666（非 Portaly 贊助連結）');
  }
});

test('privacy.html、terms.html、delete-data.html 與 js/diagnostics.js 皆使用 torotyas@gmail.com', () => {
  for (const rel of ['privacy.html', 'terms.html', 'delete-data.html', 'js/diagnostics.js']) {
    const txt = fs.readFileSync(path.join(SITE, rel), 'utf8');
    assert.ok(txt.includes('torotyas@gmail.com'), rel + ' 應含聯絡信箱 torotyas@gmail.com');
  }
});
