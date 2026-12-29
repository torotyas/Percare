const {test} = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/ai-local.js');
const Safety = require('../js/ai-safety.js');

const NOW='2026-12-01T12:00:00+08:00';
function ck(daysAgo, metrics){
  const d=new Date(NOW);
  d.setDate(d.getDate()-daysAgo);
  return {at:d.toISOString(), metrics};
}

test('weekId：2026-12-01（二）是 2026-W49，12-07 是週一', () => {
  assert.equal(L.weekId('2026-12-01T12:00:00+08:00'),'2026-W49');
  assert.equal(L.isMonday('2026-12-07T09:00:00+08:00'), true);
  assert.equal(L.isMonday('2026-12-01T09:00:00+08:00'), false);
});

test('本機每週小結是一兩句觀察，不含診斷語', () => {
  const checkins=[
    ck(6,{weight:5.9,appetite:2,stool:'正常',activity:2}),
    ck(5,{weight:5.85,appetite:1,stool:'偏軟',activity:1}),
    ck(3,{weight:5.8,appetite:1,stool:'偏軟',activity:2}),
    ck(1,{weight:5.7,appetite:2,stool:'正常',activity:1}),
    ck(0,{weight:5.68,appetite:2,stool:'正常',activity:2})
  ];
  const r=L.weekly({checkins, now:NOW, weightUnit:'kg'});
  const sents=r.text.replace(/。+$/,'').split('。').filter(Boolean);
  assert.ok(sents.length>=1 && sents.length<=2, r.text);
  assert.match(r.text,/體重/);
  assert.match(r.text,/食慾|排便|活動/);
  assert.equal(r.source,'local');
  assert.ok(!/確診|治癒|處方|診斷為|開始治療/.test(r.text));
  const clean=Safety.sanitizeText(r.text);
  const text=typeof clean==='object'?clean.text:clean;
  assert.equal(text, r.text);
  assert.equal((clean&&clean.hits)||0, 0);
});

test('紀錄不足時仍給觀察句，不假裝分析完成', () => {
  const r=L.weekly({checkins:[], now:NOW, weightUnit:'kg'});
  assert.match(r.text,/還沒有體重紀錄/);
  assert.equal(r.level,'green');
});

test('formatWeekly 會把趨勢結果壓成最多兩句', () => {
  const f=L.formatWeekly({
    headline:'近 7 天體重下降約 3.4%',
    changes:[{text:'近 7 天有 2 天食慾偏低'},{text:'近 7 天有 3 天排便不是「正常」'},{text:'近 7 天有 2 天活動力偏低'}],
    level:'yellow',
    source:'gemini'
  });
  const sents=f.text.replace(/。+$/,'').split('。').filter(Boolean);
  assert.ok(sents.length<=2, f.text);
  assert.equal(f.level,'yellow');
});


test('近 7 天持平、近 30 天下降時要兩段都寫，不得只說大致維持', () => {
  const checkins=[ck(29,{weight:5.9,appetite:2,stool:'正常',activity:2})];
  for(let i=6;i>=0;i--){
    checkins.push(ck(i,{weight:i===6?5.56:5.54,appetite:i===1||i===3?1:2,stool:i===2?'偏軟':'正常',activity:i===1?1:2}));
  }
  const r=L.weekly({checkins, now:NOW, weightUnit:'kg'});
  assert.match(r.text, /近 7 天體重約持平/);
  assert.match(r.text, /近 30 天下降約 6/);
  assert.doesNotMatch(r.text, /體重大致維持/);
  assert.match(r.text, /食慾|排便|活動/);
  const sents=r.text.replace(/。+$/,'').split('。').filter(Boolean);
  assert.ok(sents.length<=2, r.text);
});

test('weightPhrase 在兩段區間都有數字時一定同時寫出 7 天與 30 天', () => {
  const s=L.weightPhrase({weightChangePct7:0, weightChangePct30:-6.1, weightLast:{v:5.54}}, 'kg');
  assert.equal(s, '近 7 天體重約持平，近 30 天下降約 6.1%');
});

test('weekly 可讀趨勢 payload 的精簡打卡（d/m）並同時計算 30 天', () => {
  const checkins=[{d:'2026-11-02', m:{weight:5.9,appetite:2,stool:'正常',activity:2}}];
  for(let i=6;i>=0;i--){
    const d=new Date(NOW); d.setDate(d.getDate()-i);
    const ds=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    checkins.push({d:ds, m:{weight:i===6?5.56:5.54,appetite:2,stool:'正常',activity:2}});
  }
  const r=L.weekly({checkins, now:NOW, weightUnit:'kg'});
  assert.match(r.text, /近 7 天體重約持平/);
  assert.match(r.text, /近 30 天下降約 6/);
});
