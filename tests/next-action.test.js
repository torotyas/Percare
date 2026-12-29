const {test} = require('node:test');
const assert = require('node:assert/strict');
const N = require('../js/next-action.js');

const TODAY='2026-12-01';

test('逾期提醒優先於今天還沒記錄體重', () => {
  const a=N.pickNextAction({
    today:TODAY,
    reminders:[{title:'心絲蟲預防',type:'heartworm',date:'2026-11-28'}],
    records:[{kind:'vaccine',title:'狂犬病',nextDate:'2026-12-20'}],
    checkins:[]
  });
  assert.equal(a.kind,'reminder');
  assert.match(a.label,/已逾期 3 天/);
  assert.equal(a.go,'care');
});

test('沒有逾期時，今天沒記體重優先於一週內的提醒', () => {
  const a=N.pickNextAction({
    today:TODAY,
    reminders:[{title:'心絲蟲預防',type:'heartworm',date:'2026-12-04'}],
    records:[],
    checkins:[{at:'2026-11-30T12:00:00+08:00',metrics:{weight:5.8}}]
  });
  assert.equal(a.kind,'weight');
  assert.equal(a.label,'今天還沒記錄體重');
  assert.equal(a.go,'track');
});

test('已記錄今天體重時，顯示最近的提醒還有 N 天', () => {
  const a=N.pickNextAction({
    today:TODAY,
    reminders:[{title:'心絲蟲預防',type:'heartworm',date:'2026-12-04'}],
    records:[{kind:'vaccine',title:'狂犬病',nextDate:'2026-12-31'}],
    checkins:[{at:'2026-12-01T08:00:00+08:00',metrics:{weight:5.7}}]
  });
  assert.equal(a.kind,'reminder');
  assert.equal(a.label,'心絲蟲預防還有 3 天');
  assert.equal(a.go,'care');
});

test('沒有近期提醒時，30 天內的疫苗會提示還有 N 天', () => {
  const a=N.pickNextAction({
    today:TODAY,
    reminders:[],
    records:[{kind:'vaccine',title:'狂犬病',nextDate:'2026-12-21'}],
    checkins:[{at:'2026-12-01T08:00:00+08:00',metrics:{weight:5.7}}]
  });
  assert.equal(a.kind,'vaccine');
  assert.equal(a.label,'狂犬病還有 20 天');
  assert.equal(a.go,'care');
});

test('沒事可做時給溫和的打卡提示並導向紀錄頁', () => {
  const a=N.pickNextAction({
    today:TODAY,
    reminders:[],
    records:[{kind:'vaccine',title:'狂犬病',nextDate:'2027-03-01'}],
    checkins:[{at:'2026-12-01T08:00:00+08:00',metrics:{weight:5.7}}]
  });
  assert.equal(a.kind,'log');
  assert.equal(a.go,'track');
});
