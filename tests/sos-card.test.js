'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const C = require('../js/sos-card.js');

const p={
  id:'p1', name:'豆豆', chip:'900123456', bloodType:'DEA 1.1＋',
  passport:{ownerName:'阿凱', phone:'0911222333'}
};
const PC={
  recs(id,kind){
    if(kind==='allergy') return [{title:'雞肉',reaction:'搔癢',severity:'輕微'}];
    if(kind==='medication') return [{title:'某藥',dose:'1/4',freq:'每日一次',endDate:'2099-01-01'}];
    if(kind==='condition') return [{title:'慢性腎臟觀察中',status:'長期控制'}];
    return [];
  },
  today:()=>'2026-12-01',
  esc:s=>String(s)
};
const settings={vetPhone:'0222333444', erPhone:'0800123456'};

test('緊急卡預設顯示過敏、用藥、血型、慢性狀況，晶片與電話預設關閉', () => {
  const vis=C.visibility();
  assert.equal(vis.allergy,true);
  assert.equal(vis.medication,true);
  assert.equal(vis.blood,true);
  assert.equal(vis.condition,true);
  assert.equal(vis.chip,false);
  assert.equal(vis.phone,false);
  const f=C.cardFields(p, vis, PC, settings);
  const keys=f.items.map(i=>i.key);
  assert.deepEqual(keys,['allergy','medication','blood','condition']);
  assert.ok(f.items.find(i=>i.key==='blood').value.includes('DEA'));
  assert.ok(!keys.includes('chip'));
  assert.ok(!keys.includes('phone'));
});

test('飼主可打開晶片或電話到卡片上，但 QR 仍然不含晶片與電話', () => {
  const vis=C.visibility({chip:true, phone:true});
  const f=C.cardFields(p, vis, PC, settings);
  assert.ok(f.items.some(i=>i.key==='chip'&&/900123456/.test(i.value)));
  assert.ok(f.items.some(i=>i.key==='phone'&&/0911222333/.test(i.value)));
  const qr=C.qrText(f);
  assert.match(qr,/緊急卡/);
  assert.match(qr,/豆豆/);
  assert.match(qr,/過敏/);
  assert.doesNotMatch(qr,/900123456|0911222333|0222333444|晶片|電話/);
  assert.equal(C.assertQrSafe(qr), true);
  const html=C.pageHtml(p, C.visibility(), PC, settings);
  assert.match(html,/緊急卡/);
  assert.match(html,/條款 31–32|條款 31-32|條款 31/);
  assert.doesNotMatch(html,/900123456|0911222333/);
});

test('草稿 SOS 頁會顯示緊急卡，腳本已接入', () => {
  const root=path.join(__dirname,'..');
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
  const sos=fs.readFileSync(path.join(root,'js/sos.js'),'utf8');
  const css=fs.readFileSync(path.join(root,'css/theme-premium.css'),'utf8');
  assert.match(html,/js\/sos-card\.js/);
  assert.match(sw,/sos-card\.js/);
  assert.match(sos,/sosCardMount/);
  assert.match(sos,/SosCard/);
  assert.match(css,/\.sos-ecard/);
});
