'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const P = require('../js/premium-ux.js');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

function el({id='', cls='', closestSel=null}={}){
  const node={
    id,
    classList:{contains:c=>(' '+cls+' ').includes(' '+c+' ')},
    closest(sel){
      if(closestSel===sel || (typeof sel==='string' && sel.split(',').map(s=>s.trim()).some(s=>s===closestSel||(s.startsWith('.')&&cls.split(/\s+/).includes(s.slice(1)))||(s.startsWith('#')&&id===s.slice(1))))) return node;
      return null;
    }
  };
  return node;
}

test('Premium API constants and motion helper', () => {
  assert.equal(P.HOLD, 800);
  assert.equal(P.STREAK, 7);
  assert.equal(typeof P.reducedMotion, 'function');
  assert.equal(P.reducedMotion(), false);
});

test('SOS：只有頁首印章要長按，首頁大按鈕保持點一下', () => {
  const stamp=el({cls:'sos-stamp', closestSel:'.sos-stamp'});
  const big=el({id:'sosBig', cls:'sos-big'});
  const inner={id:'', classList:{contains:()=>false}, closest:sel=>sel.includes('sos-big')||sel.includes('#sosBig')?big:null};
  assert.equal(P.shouldHoldSos(stamp), true);
  assert.equal(P.shouldHoldSos(big), false);
  assert.equal(P.shouldHoldSos(inner), false);
  assert.equal(P.shouldHoldSos(null), false);
});

test('證件卡 nextPet：多隻循環，一隻回彈', () => {
  const pets=[{id:'a'},{id:'b'},{id:'c'}];
  assert.equal(P.nextPet(pets,'a',1).id,'b');
  assert.equal(P.nextPet(pets,'c',1).id,'a');
  assert.equal(P.nextPet(pets,'a',-1).id,'c');
  assert.equal(P.nextPet(pets,'b',-1).id,'a');
  const one=P.nextPet([{id:'a'}],'a',1);
  assert.equal(one.bounce, true);
  assert.equal(one.id, 'a');
  const empty=P.nextPet([], null, 1);
  assert.equal(empty.bounce, true);
});

test('連續打卡達標才鼓勵，文案不含診斷用語', () => {
  assert.equal(P.shouldCheer(0), false);
  assert.equal(P.shouldCheer(6), false);
  assert.equal(P.shouldCheer(7), true);
  assert.equal(P.shouldCheer(8), false);
  assert.equal(P.shouldCheer(14), true);
  assert.equal(P.shouldCheer(21), true);
  const t=P.cheerText(7);
  assert.match(t, /連續 7 天都有記錄，很棒！/);
  assert.doesNotMatch(t, /診斷|可能是|疾病|病徵|確診|治療建議/);
  assert.match(t, /獸醫/);
});

test('完成疫苗提醒才蓋印章', () => {
  assert.equal(P.isVaccineReminder({type:'vaccine', title:'年度疫苗'}), true);
  assert.equal(P.isVaccineReminder({type:'remind', title:'施打疫苗'}), true);
  assert.equal(P.isVaccineReminder({type:'vet', title:'回診'}), false);
  assert.equal(P.isVaccineReminder(null), false);
});

test('AI 等待改為波比研究中，不用轉圈', () => {
  const h=P.busyHtml('本機規則');
  assert.match(h, /波比正在看紀錄…/);
  assert.match(h, /bobi-study/);
  assert.match(h, /bobby\.webp/);
  assert.match(h, /bobi-notes/);
  assert.doesNotMatch(h, /ai-prog|spinner|ind/);
  assert.match(h, /本機規則/);
});

test('質感 CSS 與互動樣式已接上，並尊重 prefers-reduced-motion', () => {
  const css=read('css/theme-premium.css');
  assert.match(css, /--space-1:\s*8px/);
  assert.match(css, /--hairline-in/);
  assert.match(css, /--gold:#b8943f/);
  assert.match(css, /--navy:#161d2e/);
  assert.match(css, /font-variant-caps:\s*all-small-caps/);
  assert.match(css, /@keyframes stamp-press/);
  assert.match(css, /@keyframes ink-spread/);
  assert.match(css, /@keyframes bobi-nod/);
  assert.match(css, /@keyframes notes-wobble/);
  assert.match(css, /@keyframes id-bounce/);
  assert.match(css, /@keyframes id-flip-out-l/);
  assert.match(css, /\.sos-hold-ring/);
  assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /animation:\s*none\s*!important/);
  assert.match(css, /\.cover-c \.sos-stamp[^{]*\{[\s\S]*position:\s*absolute/);
  assert.doesNotMatch(css, /\.sos-stamp\{position:relative\}/);
  const html=read('index.html');
  assert.match(html, /css\/theme-premium\.css/);
  assert.match(html, /js\/premium-ux\.js/);
  assert.match(html, /theme-color" content="#161d2e"/);
  assert.match(html, /stroke-width="1\.7"/);
  assert.doesNotMatch(html, /stroke-width="1\.8"/);
  const sw=read('sw.js');
  assert.match(sw, /theme-premium\.css/);
  assert.match(sw, /premium-ux\.js/);
  assert.match(read('js/ui-chrome.js'), /stroke-width="1\.7"/);
  assert.match(read('js/ai-preventive.js'), /PC\.Premium&&PC\.Premium\.busyHtml/);
  assert.match(read('js/home.js'), /PC\.Premium\.onCheckin/);
  assert.match(read('js/boot.js'), /shouldHoldSos/);
});
