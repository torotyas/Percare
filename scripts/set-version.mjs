#!/usr/bin/env node
// © 2027 凱波工作室 Kaibo Studio
// Single source of truth version sync script (Kai 2027-01-02 13:45).
// Usage:
//   node scripts/set-version.mjs <version> [--ios-build <n>] [--android-code <n>] [--date <YYYY-MM-DD>] [--native-dir <path>] [--dry-run]
// Accepts YYYY.M.D (e.g. 2027.1.5) or semver X.Y.Z (<= 3 non-negative integers, strictly > 1.1.0).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const out = { version: null, iosBuild: null, androidCode: null, date: null, nativeDir: path.resolve(WEB_DIR, '../petcare-native'), dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--ios-build') out.iosBuild = parseInt(argv[++i], 10);
    else if (a === '--android-code') out.androidCode = parseInt(argv[++i], 10);
    else if (a === '--date') out.date = argv[++i];
    else if (a === '--native-dir') out.nativeDir = path.resolve(argv[++i]);
    else if (a === '--dry-run') out.dryRun = true;
    else if (!a.startsWith('-') && !out.version) out.version = a;
    else throw new Error('Unknown argument: ' + a);
  }
  return out;
}

export function validateVersion(v) {
  if (typeof v !== 'string' || !/^\d+\.\d+(?:\.\d+)?$/.test(v)) {
    throw new Error(`Invalid version "${v}": must be YYYY.M.D or X.Y.Z (<=3 non-negative integers)`);
  }
  const parts = v.split('.').map(Number);
  if (parts.length > 3) throw new Error(`iOS MARKETING_VERSION must have <= 3 integers: "${v}"`);
  if (parts.some(n => !Number.isInteger(n) || n < 0)) throw new Error(`Negative/non-integer component in "${v}"`);
  // Check date validity if YYYY.M.D (year >= 2026)
  if (parts.length === 3 && parts[0] >= 2026) {
    const [y, m, d] = parts;
    if (m < 1 || m > 12 || d < 1 || d > 31) throw new Error(`Invalid date version "${v}"`);
    if (v !== `${y}.${m}.${d}`) throw new Error(`Date version must not have leading zeros: "${v}" (use ${y}.${m}.${d})`);
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
      throw new Error(`Non-existent calendar date in version "${v}"`);
    }
  }
  // Strictly greater than live 1.1.0
  const cmp = [parts[0] || 0, parts[1] || 0, parts[2] || 0];
  const base = [1, 1, 0];
  let gt = false;
  for (let i = 0; i < 3; i++) {
    if (cmp[i] > base[i]) { gt = true; break; }
    if (cmp[i] < base[i]) break;
  }
  if (!gt) throw new Error(`Version "${v}" must be strictly greater than 1.1.0`);
  return parts;
}

function deriveDate(version, explicitDate) {
  if (explicitDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(explicitDate)) throw new Error('Invalid --date, expected YYYY-MM-DD');
    return explicitDate;
  }
  const parts = version.split('.').map(Number);
  if (parts.length === 3 && parts[0] >= 2026) {
    return `${parts[0]}-${String(parts[1]).padStart(2, '0')}-${String(parts[2]).padStart(2, '0')}`;
  }
  return new Date().toISOString().slice(0, 10);
}

function replaceOrThrow(content, regex, replacement, label) {
  if (!regex.test(content)) throw new Error(`Pattern not found in ${label}`);
  return content.replace(regex, replacement);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  if (!args.version) {
    console.error('Usage: node scripts/set-version.mjs <version> [--ios-build <n>] [--android-code <n>] [--date <YYYY-MM-DD>] [--native-dir <path>] [--dry-run]');
    process.exit(1);
  }
  validateVersion(args.version);

  const verJsonPath = path.join(WEB_DIR, 'version.json');
  const prev = fs.existsSync(verJsonPath) ? JSON.parse(fs.readFileSync(verJsonPath, 'utf8')) : { build: 6, androidVersionCode: 11 };

  const iosBuild = Number.isInteger(args.iosBuild) ? args.iosBuild : (Number(prev.build) || 6) + 1;
  const androidCode = Number.isInteger(args.androidCode) ? args.androidCode : (Number(prev.androidVersionCode) || 11) + 1;
  if (!Number.isInteger(iosBuild) || iosBuild < 7) throw new Error(`iOS build must be integer >= 7, got ${iosBuild}`);
  if (!Number.isInteger(androidCode) || androidCode <= 11) throw new Error(`Android versionCode must be integer > 11, got ${androidCode}`);
  if (prev.androidVersionCode && androidCode < prev.androidVersionCode) {
    throw new Error(`Android versionCode must be monotonic (>= ${prev.androidVersionCode}), got ${androidCode}`);
  }

  const dateStr = deriveDate(args.version, args.date);
  const versionObj = {
    version: args.version,
    build: iosBuild,
    androidVersionCode: androidCode,
    date: dateStr,
  };

  const writes = [];
  const stage = (filePath, contents) => writes.push({ filePath, contents });

  // 1. Web: version.json
  stage(verJsonPath, JSON.stringify(versionObj, null, 2) + '\n');

  // 2. Web: js/home.js
  const homePath = path.join(WEB_DIR, 'js/home.js');
  const homeNext = replaceOrThrow(
    fs.readFileSync(homePath, 'utf8'),
    /(?:const|let) APP_VERSION='[^']+';/,
    `let APP_VERSION='${args.version}';`,
    'js/home.js'
  );
  stage(homePath, homeNext);

  // 3. Web: js/diagnostics.js
  const diagPath = path.join(WEB_DIR, 'js/diagnostics.js');
  const diagNext = replaceOrThrow(
    fs.readFileSync(diagPath, 'utf8'),
    /return \(root\.PC && root\.PC\.APP_VERSION\) \|\| '[^']+';/,
    `return (root.PC && root.PC.APP_VERSION) || '${args.version}';`,
    'js/diagnostics.js'
  );
  stage(diagPath, diagNext);

  // 4. Web: about.html
  const aboutPath = path.join(WEB_DIR, 'about.html');
  const aboutNext = replaceOrThrow(
    fs.readFileSync(aboutPath, 'utf8'),
    /<span data-app-version>[^<]*<\/span>/,
    `<span data-app-version>${args.version}</span>`,
    'about.html'
  );
  stage(aboutPath, aboutNext);

  // 5. Web: sw.js (preserve vN counter, update version suffix)
  const swPath = path.join(WEB_DIR, 'sw.js');
  const swRaw = fs.readFileSync(swPath, 'utf8');
  const swNext = replaceOrThrow(
    swRaw,
    /const VER='(petcare-v\d+)-[^']+';/,
    `const VER='$1-${args.version}';`,
    'sw.js'
  );
  stage(swPath, swNext);

  // 6. Native repo (if present)
  if (args.nativeDir && fs.existsSync(args.nativeDir)) {
    const pkgPath = path.join(args.nativeDir, 'package.json');
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      pkg.version = args.version;
      stage(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
    }
    const gradlePath = path.join(args.nativeDir, 'android/app/build.gradle');
    if (fs.existsSync(gradlePath)) {
      let gradle = fs.readFileSync(gradlePath, 'utf8');
      gradle = replaceOrThrow(gradle, /(\bversionCode\s+)\d+/, `$1${androidCode}`, 'android/app/build.gradle versionCode');
      gradle = replaceOrThrow(gradle, /(\bversionName\s+)"[^"]+"/, `$1"${args.version}"`, 'android/app/build.gradle versionName');
      stage(gradlePath, gradle);
    }
    const pbxPath = path.join(args.nativeDir, 'ios/App/App.xcodeproj/project.pbxproj');
    if (fs.existsSync(pbxPath)) {
      let pbx = fs.readFileSync(pbxPath, 'utf8');
      pbx = replaceOrThrow(pbx, /(MARKETING_VERSION = )[^;]+;/g, `$1${args.version};`, 'project.pbxproj MARKETING_VERSION');
      pbx = replaceOrThrow(pbx, /(CURRENT_PROJECT_VERSION = )\d+;/g, `$1${iosBuild};`, 'project.pbxproj CURRENT_PROJECT_VERSION');
      stage(pbxPath, pbx);
    }
  }

  for (const w of writes) {
    if (args.dryRun) {
      console.log('[dry-run] would write:', w.filePath);
    } else {
      fs.writeFileSync(w.filePath, w.contents, 'utf8');
      console.log('updated:', w.filePath);
    }
  }
  console.log('version.json:', JSON.stringify(versionObj));
}
