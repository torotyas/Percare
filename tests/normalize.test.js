'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const N = require('../lib/normalize');

test('trend 能把 recommendations 正規化成約定欄位', () => {
  const r=N.normalize('trend', {
    level:'YELLOW',
    headline:'體重下降',
    summary:'近30天下降 5%',
    recommendations:['持續記錄體重','若持續下降，建議盡快聯絡獸醫師。']
  });
  assert.equal(r.level,'yellow');
  assert.equal(r.headline,'體重下降');
  assert.ok(r.observeAtHome.length>=1);
  assert.match(r.whenToContactVet,/獸醫/);
});

test('plan 能把 recommendations 轉成 items', () => {
  const r=N.normalize('plan', {recommendations:[{type:'deworm',title:'驅蟲',suggestedDate:'2026-12-20',note:'間隔請確認'}]});
  assert.equal(r.items.length,1);
  assert.equal(r.items[0].suggestDate,'2026-12-20');
  assert.equal(r.items[0].why,'間隔請確認');
  assert.equal(r.items[0].alreadyCovered,false);
});

test('vetbrief 字串 keyChanges 與 timeline 別名會被整理，問題補到至少 3 題', () => {
  const r=N.normalize('vetbrief', {
    keyChanges:'體重下降約 5%',
    timeline:[{date:'2026-11-28', event:'嘔吐一次'}],
    questionsForVet:['體重下降需要檢查嗎？'],
    itemsToBring:['體重紀錄']
  });
  assert.deepEqual(r.keyChanges,['體重下降約 5%']);
  assert.equal(r.timeline[0].d,'2026-11-28');
  assert.equal(r.timeline[0].text,'嘔吐一次');
  assert.ok(r.questionsForVet.length>=3 && r.questionsForVet.length<=5);
  assert.deepEqual(r.bringToVisit,['體重紀錄']);
});

test('vision_food 能從扁平欄位取出 kcal 與名稱', () => {
  const r=N.normalize('vision_food', {name:'成犬飼料', caloriePer100g:'360 kcal', crudeProtein:'26.0 %', crudeFat:'14.0 %'});
  assert.equal(r.product.name,'成犬飼料');
  assert.equal(r.per100g.kcal,360);
  assert.equal(r.per100g.protein,26);
  assert.equal(r.kcalSource,'label');
});

test('trend 沒有居家觀察時會補上保守建議', () => {
  const r=N.normalize('trend', {level:'yellow', headline:'體重略降', changes:[{text:'近 30 天下降'}]});
  assert.ok(r.observeAtHome.length>=1);
});

test('vision_food 空的成分不可估熱量', () => {
  const r=N.normalize('vision_food', {product:{name:'成犬飼料'}, per100g:{kcal:'', protein:'', fat:'', fiber:'', moisture:''}});
  assert.equal(r.per100g.kcal, '');
  assert.equal(r.kcalSource, 'unreadable');
});

test('vision_food 有成分數字時才估算熱量', () => {
  const r=N.normalize('vision_food', {name:'成犬飼料', per100g:{protein:26, fat:14, fiber:3, moisture:10}});
  assert.equal(r.per100g.kcal, Math.round(26*3.5+14*8.5+(100-26-14-3-10)*3.5));
  assert.equal(r.kcalSource, 'estimated_from_macros');
});

test('plan 能接受頂層陣列與 description／urgency', () => {
  const r=N.normalize('plan', [{type:'checkup', title:'高齡健檢', description:'已 18 個月未健檢', urgency:'high'}]);
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0].type, 'checkup');
  assert.equal(r.items[0].why, '已 18 個月未健檢');
  assert.equal(r.items[0].priority, 'high');
});

const {coverPlanItems} = require('../lib/normalize');

test('雲端時程若漏標 alreadyCovered，會依既有提醒補上，避免重複建立', () => {
  const items = coverPlanItems([
    {type:'heartworm', title:'心絲蟲預防', alreadyCovered:false},
    {type:'deworm', title:'定期驅蟲評估', alreadyCovered:false},
    {type:'vaccine', title:'狂犬病', alreadyCovered:false}
  ], [
    {type:'heartworm', title:'心絲蟲預防', date:'2026-12-04'}
  ]);
  assert.equal(items[0].alreadyCovered, true);
  assert.equal(items[1].alreadyCovered, false);
  assert.equal(items[2].alreadyCovered, false);
});

test('vision_food 有標示熱量時優先用標示值，即使模型標成 unreadable', () => {
  const r=N.normalize('vision_food', {per100g:{kcal:360, protein:'', fat:'', fiber:'', moisture:''}, kcalSource:'unreadable'});
  assert.equal(r.per100g.kcal, 360);
  assert.equal(r.kcalSource, 'label');
});

test('vision_food 扁平 caloriePer100g 也視為包裝標示，不可被估算覆蓋', () => {
  const r=N.normalize('vision_food', {caloriePer100g:'360 kcal', per100g:{protein:26, fat:15, fiber:4, moisture:10}, kcalSource:'estimated_from_macros'});
  assert.equal(r.per100g.kcal, 360);
  assert.equal(r.kcalSource, 'label');
});
