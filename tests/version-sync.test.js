'use strict';
// 版本單一來源守門測試：web、version.json 與原生專案（iOS / Android）版本必須完全一致。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SITE = process.env.PETCARE_SITE_DIR || '/workspace/petcare-120-prep/Percare';
const NATIVE = process.env.PETCARE_NATIVE_DIR || '/workspace/petcare-120-prep/petcare-native';

test('version.json 格式正確（YYYY.M.D 或 semver，≤3 段整數且 > 1.1.0）', () => {
  const vjPath = path.join(SITE, 'version.json');
  assert.ok(fs.existsSync(vjPath), 'version.json 必須存在');
  const vj = JSON.parse(fs.readFileSync(vjPath, 'utf8'));
  assert.match(vj.version, /^\d+\.\d+(?:\.\d+)?$/, 'version 格式錯誤：' + vj.version);
  const parts = vj.version.split('.').map(Number);
  assert.ok(parts.length <= 3, 'iOS MARKETING_VERSION 最多 3 段整數');
  assert.ok(parts[0] > 1 || (parts[0] === 1 && parts[1] > 1), '版本必須大於 1.1.0');
  assert.ok(Number.isInteger(vj.build) && vj.build >= 7, 'iOS build 必須為 >= 7 整數');
  assert.ok(Number.isInteger(vj.androidVersionCode) && vj.androidVersionCode > 11, 'Android versionCode 必須 > 11');
  assert.match(vj.date, /^\d{4}-\d{2}-\d{2}$/, 'date 格式應為 YYYY-MM-DD');
});

test('網頁檔案與 version.json 版本一致', () => {
  const vj = JSON.parse(fs.readFileSync(path.join(SITE, 'version.json'), 'utf8'));
  const home = fs.readFileSync(path.join(SITE, 'js/home.js'), 'utf8');
  const diag = fs.readFileSync(path.join(SITE, 'js/diagnostics.js'), 'utf8');
  const about = fs.readFileSync(path.join(SITE, 'about.html'), 'utf8');
  const sw = fs.readFileSync(path.join(SITE, 'sw.js'), 'utf8');

  assert.equal((home.match(/APP_VERSION='([^']+)'/) || [])[1], vj.version, 'js/home.js APP_VERSION 不一致');
  assert.equal((diag.match(/APP_VERSION\)\s*\|\|\s*'([^']+)'/) || [])[1], vj.version, 'js/diagnostics.js fallback 版本不一致');
  assert.equal((about.match(/<span data-app-version>([^<]+)<\/span>/) || [])[1], vj.version, 'about.html 版本顯示不一致');
  assert.ok(sw.includes('-' + vj.version + "'"), 'sw.js 快取名稱應含版本號 ' + vj.version);
});

test('原生專案（iOS / Android / package.json）與 version.json 版本一致', (t) => {
  if (!fs.existsSync(NATIVE)) { t.skip('找不到原生目錄 ' + NATIVE); return; }
  const vj = JSON.parse(fs.readFileSync(path.join(SITE, 'version.json'), 'utf8'));
  const pkg = JSON.parse(fs.readFileSync(path.join(NATIVE, 'package.json'), 'utf8'));
  assert.equal(pkg.version, vj.version, 'native package.json 版本不一致');

  const gradle = fs.readFileSync(path.join(NATIVE, 'android/app/build.gradle'), 'utf8');
  const vn = (gradle.match(/versionName\s+"([^"]+)"/) || [])[1];
  const vc = parseInt((gradle.match(/versionCode\s+(\d+)/) || [])[1], 10);
  assert.equal(vn, vj.version, 'Android versionName 不一致');
  assert.equal(vc, vj.androidVersionCode, 'Android versionCode 不一致');
  assert.ok(vc > 11, 'Android versionCode 必須 > 11');

  const pbx = fs.readFileSync(path.join(NATIVE, 'ios/App/App.xcodeproj/project.pbxproj'), 'utf8');
  const mvs = [...new Set([...pbx.matchAll(/MARKETING_VERSION = ([^;]+);/g)].map(m => m[1]))];
  const cpvs = [...new Set([...pbx.matchAll(/CURRENT_PROJECT_VERSION = (\d+);/g)].map(m => parseInt(m[1], 10)))];
  assert.deepEqual(mvs, [vj.version], 'iOS MARKETING_VERSION 不一致：' + mvs.join(','));
  assert.deepEqual(cpvs, [vj.build], 'iOS CURRENT_PROJECT_VERSION 不一致：' + cpvs.join(','));
});
