'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const L = require('../js/ai-local.js');
const Safety = require('../js/ai-safety.js');
const D = require('../js/demo-data.js');

const NOW='2026-12-01T12:00:00+08:00';
function ck(daysAgo, metrics){
  const d=new Date(NOW);
  d.setDate(d.getDate()-daysAgo);
  return {at:d.toISOString(), metrics};
}

test('依據說明依實際筆數計算，並標示本機規則來源', () => {
  const checkins=[];
  for(let i=29;i>=0;i--){
    checkins.push(ck(i, {weight:5.5, appetite:i<7?2:undefined, stool:i<5?'正常':undefined, activity:2}));
  }
  const t=L.evidenceText({checkins, window:30, now:NOW, source:'local'});
  assert.match(t, /根據近 30 天/);
  assert.match(t, /30 筆體重/);
  assert.match(t, /7 筆食慾/);
  assert.match(t, /5 筆排便/);
  assert.match(t, /30 筆活動/);
  assert.match(t, /來源：目前使用本機規則分析/);
  assert.doesNotMatch(t, /確診|診斷為|處方|治癒/);
});

test('雲端來源與備援來源用詞正確，失敗時標本機規則', () => {
  assert.equal(L.sourcePhrase('gemini'), '雲端 AI');
  assert.equal(L.sourcePhrase('openrouter'), '雲端 AI（備援）');
  assert.equal(L.sourcePhrase('groq'), '雲端 AI（備援）');
  assert.equal(L.sourcePhrase('local'), '目前使用本機規則分析');
  assert.equal(L.sourcePhrase('gemini', true), '目前使用本機規則分析');
  const t=L.evidenceText({checkins:[ck(0,{weight:5})], window:30, now:NOW, source:'gemini'});
  assert.match(t, /來源：雲端 AI/);
  assert.doesNotMatch(t, /本機規則/);
});

test('每週小結依據同時對照 7 天與 30 天體重筆數', () => {
  const checkins=Array.from({length:30},(_,i)=>ck(29-i,{weight:5.8,appetite:2,stool:'正常',activity:2}));
  const t=L.evidenceText({checkins, window:7, alsoWindow:30, now:NOW, source:'local'});
  assert.match(t, /根據近 7 天 7 筆體重、7 筆食慾、7 筆排便、7 筆活動紀錄/);
  assert.match(t, /並對照近 30 天 30 筆體重/);
  assert.match(t, /來源：目前使用本機規則分析/);
});

test('AI 結果與本週小結畫面會插入依據行與本機規則提示', () => {
  const prev=fs.readFileSync(path.join(__dirname,'../js/ai-preventive.js'),'utf8');
  assert.match(prev, /data-ai-basis/);
  assert.match(prev, /這次參考了哪些資料/);
  assert.match(prev, /function fallbackBanner/);
  assert.match(prev, /目前使用本機規則分析/);
  assert.match(prev, /renderTrendResult\(r, windowDays, p\)/);
  const weekly=fs.readFileSync(path.join(__dirname,'../js/weekly.js'),'utf8');
  assert.match(weekly, /data-ai-basis/);
  assert.match(weekly, /這次參考了哪些資料/);
  assert.match(weekly, /目前使用本機規則分析/);
  assert.match(weekly, /ai-fallback/);
});

test('條款 35 全文仍完整可見，依據說明不含診斷語', () => {
  assert.ok(Safety.DISCLAIMER && Safety.DISCLAIMER.length>40);
  const html=Safety.disclaimerHtml();
  assert.ok(html.includes(Safety.DISCLAIMER));
  const demo=D.build(NOW);
  const t=L.evidenceText({checkins:demo.checkins, window:30, now:NOW, source:'local'});
  assert.doesNotMatch(t, /確診|診斷為|處方|治癒|開始治療/);
});
