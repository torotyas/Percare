'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const D = require('../js/demo-data.js');

test('範例毛孩為虛構 12 歲貴賓，含約 30 天紀錄', () => {
  const data=D.build('2026-12-01T12:00:00+08:00');
  assert.equal(data.pet.name, '範例・豆豆');
  assert.equal(data.pet.isDemo, true);
  assert.equal(data.pet.chip, '');
  assert.equal(data.pet.species, 'dog');
  assert.equal(data.pet.breed, '貴賓');
  assert.equal(data.checkins.length, 30);
  const w0=data.checkins[0].metrics.weight, w1=data.checkins[29].metrics.weight;
  assert.ok(w1 < w0);
  assert.ok(data.checkins.some(c=>c.metrics.stool==='偏軟'));
});

test('匯出預設排除範例，不影響真實資料', () => {
  const data=D.build('2026-12-01T12:00:00+08:00');
  const mixed={
    app:'petcare', version:2,
    pets:[data.pet, {id:'real-1', name:'自家毛孩', isDemo:false, chip:'111'}],
    checkins:[...data.checkins, {id:'real-ck', petId:'real-1', metrics:{weight:8}}],
    records:data.records,
    reminders:data.reminders,
    carelogs:data.carelogs,
    actions:data.actions,
    meta:[{k:'currentPet', v:'real-1'}, {k:'ai:trend:demo-doudou', v:{}}]
  };
  const out=D.filterExport(mixed);
  assert.equal(out.pets.length, 1);
  assert.equal(out.pets[0].id, 'real-1');
  assert.ok(out.checkins.every(c=>c.petId==='real-1'));
  assert.equal(out.records.length, 0);
  assert.ok(out.meta.every(m=>!String(m.k).includes('demo-doudou')));
});

test('範例資料標示為範例且內容完整好看', () => {
  const data=D.build('2026-12-01T12:00:00+08:00');
  assert.equal(data.pet.attributes.coat, '杏色');
  assert.ok(data.pet.notes.includes('虛構範例'));
  assert.deepEqual(data.pet.careItems.map(i=>i.name), ['散步','刷牙']);
  assert.equal(data.checkins.length, 30);
  assert.ok(data.checkins.every(c=>c.metrics.weight!=null && c.metrics.appetite!=null && c.metrics.stool && c.metrics.activity!=null));
  assert.ok(data.records.some(r=>r.kind==='vaccine' && r.notes.includes('範例')));
  assert.ok(data.records.some(r=>r.kind==='diet' && /範例/.test(r.title)));
  assert.ok(data.reminders.length>=3);
  assert.ok(data.reminders.every(r=>/範例/.test(r.title)||r.source==='demo'));
  const names=JSON.stringify(data);
  assert.doesNotMatch(names, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
});
