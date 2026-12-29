'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const O = require('../js/quick-observe.js');
const V = require('../js/vet-pack.js');

const NOW = new Date('2026-12-01T12:00:00+08:00');
function at(daysAgo, h=12){
  const d=new Date(NOW); d.setDate(d.getDate()-daysAgo); d.setHours(h,0,0,0); return d.toISOString();
}

test('一點記錄會寫成觀察紀錄，預設不含診斷語', () => {
  const w=O.defaultQuick('water');
  const s=O.defaultQuick('stool');
  const y=O.defaultQuick('symptom');
  assert.equal(w.observeType,'water');
  assert.equal(w.level,'普通');
  assert.equal(s.stoolType,'有排便');
  assert.deepEqual(y.symptoms,['沒有特別狀況']);
  const log=O.buildLog('p1', w, NOW);
  assert.equal(log.kind,'observe');
  assert.match(log.name,/觀察紀錄/);
  assert.doesNotMatch(JSON.stringify(log), O.DIAG);
  assert.ok(O.STOOL_TYPES.some(t=>t.id==='軟便'));
  assert.ok(O.SYMPTOMS.some(t=>t.id==='嘔吐'));
  assert.ok(O.SYMPTOMS.some(t=>t.id==='咳嗽'));
  assert.ok(O.SYMPTOMS.some(t=>t.id==='搔癢'));
});

test('近 7 天觀察紀錄會彙整飲水、便便分型與症狀，供每週小結使用', () => {
  const logs=[
    O.buildLog('p1',{observeType:'water',level:'普通',name:'觀察紀錄・飲水'}, at(1)),
    O.buildLog('p1',{observeType:'water',level:'少',name:'觀察紀錄・飲水'}, at(2)),
    O.buildLog('p1',{observeType:'stool',stoolType:'軟便',name:'觀察紀錄・排便'}, at(1)),
    O.buildLog('p1',{observeType:'stool',stoolType:'有排便',name:'觀察紀錄・排便'}, at(3)),
    O.buildLog('p1',{observeType:'symptom',symptoms:['嘔吐','咳嗽'],name:'觀察紀錄・症狀'}, at(0)),
    O.buildLog('other',{observeType:'water',level:'多',name:'觀察紀錄・飲水'}, at(1))
  ];
  const line=O.weeklyLine(logs,'p1',7,NOW);
  assert.match(line,/觀察紀錄/);
  assert.match(line,/飲水 2 筆/);
  assert.match(line,/排便 2 筆/);
  assert.match(line,/軟便/);
  assert.match(line,/嘔吐 1 筆/);
  assert.match(line,/咳嗽 1 筆/);
  assert.doesNotMatch(line, /診斷|可能是|疾病|確診|治療建議/);
  assert.match(O.evidencePhrase(logs,'p1',7,NOW), /觀察紀錄 5 筆/);
  const text=O.appendWeeklyText('體重大致維持。', line);
  assert.match(text,/體重大致維持/);
  assert.match(text,/觀察紀錄/);
});

test('看診摘要會帶入觀察紀錄、飼主想問的問題與本機照片，QR 不含照片與晶片電話', () => {
  const logs=[
    O.buildLog('p1',{observeType:'stool',stoolType:'帶血絲',photoFileId:'file-stool',photoKind:'stool',note:'擦過一次',name:'觀察紀錄・排便'}, at(2)),
    O.buildLog('p1',{observeType:'symptom',symptoms:['嘔吐'],photoFileId:'file-vomit',photoKind:'vomit',name:'觀察紀錄・症狀'}, at(1))
  ];
  const ex=O.vetPackExtras(logs,'p1',30,NOW,{questions:['最近軟便要不要調整飼料？','咳嗽有沒有需要進一步檢查？']});
  assert.ok(ex.observeLines.some(l=>/觀察紀錄/.test(l)));
  assert.ok(ex.observeLines.some(l=>/帶血絲|擦過一次/.test(l)));
  assert.equal(ex.ownerQuestions.length,2);
  assert.equal(ex.observePhotos.length,2);
  assert.ok(ex.observePhotos.every(ph=>ph.id&&ph.caption&&!/診斷/.test(ph.caption)));

  const pack=V.buildVetPack({
    pet:{name:'豆豆',species:'dog',breed:'貴賓',chip:'900123456'},
    checkins:[],
    records:[],
    reminders:[],
    aiObservations:['紀錄看起來大致穩定'],
    observeLines:ex.observeLines,
    ownerQuestions:ex.ownerQuestions,
    observePhotos:ex.observePhotos.map(ph=>({...ph,url:'blob:local-'+ph.id})),
    disclaimer:'本作品提供之資訊僅供輔助參考，不能取代獸醫師之診斷、治療或專業建議。貓犬之健康與營養需求可能因個體狀況而異，如有健康疑慮或需要調整飲食與照護方式，請諮詢合格獸醫師。',
    now:NOW
  });
  assert.ok(pack.ownerQuestions.includes('最近軟便要不要調整飼料？'));
  assert.equal(pack.observePhotos.length,2);
  assert.ok(pack.aiObservations.some(t=>/觀察紀錄/.test(t)));
  const html=V.renderHtml(pack,'<svg></svg>',s=>s);
  assert.match(html,/想問獸醫的問題/);
  assert.match(html,/最近軟便要不要調整飼料？/);
  assert.match(html,/排便／嘔吐觀察照片/);
  assert.match(html,/blob:local-file-stool/);
  assert.match(html,/print-only/);
  assert.doesNotMatch(html,/900123456/);
  const qr=V.qrText(pack);
  assert.match(qr,/飼主想問：/);
  assert.match(qr,/最近軟便要不要調整飼料？/);
  assert.doesNotMatch(qr,/blob:|file-stool|file-vomit|900123456|0911|電話|晶片/);
  assert.ok(V.assertMinimized({...pack, observePhotos:pack.observePhotos.map(ph=>({id:ph.id,kind:ph.kind,at:ph.at,caption:ph.caption}))}));
});

test('草稿已接入觀察紀錄腳本與樣式', () => {
  const root=path.join(__dirname,'..');
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
  const css=fs.readFileSync(path.join(root,'css/theme-premium.css'),'utf8');
  const home=fs.readFileSync(path.join(root,'js/home.js'),'utf8');
  const weekly=fs.readFileSync(path.join(root,'js/weekly.js'),'utf8');
  const sum=fs.readFileSync(path.join(root,'js/summary.js'),'utf8');
  assert.match(html,/js\/quick-observe\.js/);
  assert.match(sw,/quick-observe\.js/);
  assert.match(home,/PC\.Observe\.mount/);
  assert.match(weekly,/weeklyLineFromState/);
  assert.match(sum,/想問獸醫的問題/);
  assert.match(css,/\.obs-card/);
  assert.doesNotMatch(fs.readFileSync(path.join(root,'js/quick-observe.js'),'utf8'), /診斷建議|可能是疾病/);
});
