/* © 2026 凱波工作室 Kaibo Studio
   使用介紹：首次開啟顯示，設定裡可再看一次。 */
(function(){
const PC=window.PC;
const KEY='pcIntroSeen';
const STEPS=[
  {id:'welcome', title:'歡迎來到寵物健康護照',
   body:'這是給毛孩用的健康護照。博士波比會陪你把日常照護整理得清楚好找。先花一分鐘走完介紹，之後可在設定裡再看一次。'},
  {id:'idcard', title:'證件卡與緊急求助',
   body:'點首頁的寵物證件卡，就可以切換或管理毛孩。每頁右上角都有紅色 SOS 印章，急診時直接點進去。'},
  {id:'nav', title:'底部五個入口',
   body:'左邊是「首頁」和「紀錄」，中間金色圓鈕是「AI 拍照」，右邊是「提醒」和「護照」。沒有第七個分頁，功能都從這五格進去。'},
  {id:'next', title:'下一件要做的事',
   body:'證件卡下方會出現最急的一件事，例如疫苗快到期，或今天還沒記錄體重。點一下就會帶到對應頁面。'},
  {id:'ai', title:'AI 只是輔助，不是診斷',
   body:'AI 拍照和每週小結只幫忙整理你記錄的資料，不能取代獸醫。使用前會先徵求同意，完整說明如下。',
   showDisclaimer:true}
];

function seen(){
  try{ return localStorage.getItem(KEY)==='1'; }catch(e){ return true; }
}
function markSeen(){
  try{ localStorage.setItem(KEY,'1'); }catch(e){}
}

function render(step){
  const s=STEPS[step]||STEPS[0];
  const mascot=(PC.UI&&PC.UI.mascotSvg)?PC.UI.mascotSvg():'';
  const disc=s.showDisclaimer && PC.AISafety && PC.AISafety.disclaimerHtml?PC.AISafety.disclaimerHtml():'';
  const last=step>=STEPS.length-1;
  const dots=STEPS.map((_,i)=>'<i class="'+(i===step?'on':'')+'"></i>').join('');
  return '<div class="intro-card" role="dialog" aria-modal="true" aria-labelledby="introTitle">'
    +'<div class="intro-mascot">'+mascot+'</div>'
    +'<div class="intro-dots" aria-hidden="true">'+dots+'</div>'
    +'<h2 id="introTitle"></h2>'
    +'<p class="intro-body"></p>'
    +disc
    +'<div class="intro-actions">'
    +(step>0?'<button type="button" class="btn sm ghost" id="introBack">上一頁</button>':'<button type="button" class="btn sm ghost" id="introSkip">略過</button>')
    +'<button type="button" class="btn" id="introNext">'+(last?'開始使用':'繼續')+'</button>'
    +'</div></div>';
}

function paint(ov, step){
  ov.innerHTML=render(step);
  const s=STEPS[step];
  ov.querySelector('#introTitle').textContent=s.title;
  ov.querySelector('.intro-body').textContent=s.body;
  const next=ov.querySelector('#introNext');
  const back=ov.querySelector('#introBack');
  const skip=ov.querySelector('#introSkip');
  if(next) next.onclick=()=>{ if(step>=STEPS.length-1) close(); else paint(ov, step+1); };
  if(back) back.onclick=()=>paint(ov, step-1);
  if(skip) skip.onclick=close;
}

function close(){
  const ov=document.getElementById('introOv');
  if(ov){ ov.classList.remove('on'); ov.hidden=true; }
  document.body.classList.remove('intro-open');
  markSeen();
}

function open(force){
  if(!force && seen()) return false;
  let ov=document.getElementById('introOv');
  if(!ov){
    ov=document.createElement('div');
    ov.id='introOv';
    ov.className='intro-ov';
    document.body.appendChild(ov);
  }
  ov.hidden=false;
  ov.classList.add('on');
  document.body.classList.add('intro-open');
  paint(ov, 0);
  return true;
}

function maybeStart(){
  if(seen()) return;
  setTimeout(()=>open(false), 400);
}

function settingsBtnHtml(ico){
  const ic=ico?ico('file',22):'';
  return '<button class="big-btn teal" id="introReplay">'+ic+' <span>使用介紹<small>再看一次五個步驟，含 AI 說明與條款 35</small></span></button>';
}

PC.Intro={open, close, maybeStart, seen, markSeen, STEPS, settingsBtnHtml, KEY};
})();
