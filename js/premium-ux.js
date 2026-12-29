/* © 2026 凱波工作室 Kaibo Studio
   Premium draft interactions. Respects prefers-reduced-motion. */
(function(root){
const HOLD=800, STREAK=7;
const CHEER='連續 {n} 天都有記錄，很棒！繼續保持，有疑慮再請獸醫看看喔。';

function reducedMotion(){
  if(typeof window==='undefined'||!window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function shouldHoldSos(el){
  if(!el) return false;
  if(el.id==='sosBig'||(el.classList&&el.classList.contains('sos-big'))) return false;
  if(el.closest&&el.closest('#sosBig, .sos-big')) return false;
  if(el.classList&&el.classList.contains('sos-stamp')) return true;
  if(el.closest&&el.closest('.sos-stamp')) return true;
  return false;
}
function nextPet(pets, curId, dir){
  const list=(pets||[]).filter(Boolean);
  if(list.length<=1) return {id:curId||(list[0]&&list[0].id)||null, bounce:true};
  const i=Math.max(0, list.findIndex(p=>p.id===curId));
  const n=(i+(dir>=0?1:-1)+list.length)%list.length;
  return {id:list[n].id, bounce:false, from:list[i]&&list[i].id, to:list[n].id};
}
function cheerText(n){ return CHEER.replace('{n}', String(n==null?STREAK:n)); }
function shouldCheer(streak){ const s=+streak||0; return s>=STREAK && (s===STREAK || s%7===0); }
function isVaccineReminder(r){
  if(!r) return false;
  if(r.type==='vaccine') return true;
  return /疫苗/.test(String(r.title||r.type||''));
}
function busyHtml(msg){
  const esc=(root.PC&&root.PC.esc)?root.PC.esc:(s=>String(s==null?'':s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])));
  return '<div class="ai-study" role="status" data-ai-busy="bobby">'
    +'<div class="bobi-study-fig">'
    +'<img class="bobi-img bobi-study-img" src="img/bobby.webp" alt="" width="86" height="137" decoding="async" onerror="this.onerror=null;this.src=\'img/bobby.png\'">'
    +'<span class="bobi-notes" aria-hidden="true"></span>'
    +'</div>'
    +'<div class="ai-study-msg">波比正在看紀錄…</div>'
    +(msg?'<div class="meta">'+esc(msg)+'</div>':'')
    +'</div>';
}

function toast(msg){
  if(typeof document==='undefined') return;
  const PC=root.PC;
  let t=document.getElementById('toast');
  if(!t){ t=document.createElement('div'); t.id='toast'; t.className='toast'; document.body.appendChild(t); }
  t.textContent=msg; t.classList.add('on');
  clearTimeout(t._pt); t._t=t._pt=setTimeout(()=>t.classList.remove('on'), 3200);
}

function playStamp(meta){
  if(typeof document==='undefined') return;
  const title=(meta&&(meta.title||meta.name))||'疫苗';
  document.querySelectorAll('.ink-drop').forEach(n=>n.remove());
  const host=document.createElement('div');
  host.className='ink-drop'; host.setAttribute('data-stamp-play','1');
  host.innerHTML='<i class="ink-blot"></i><div class="ink-drop-stamp" role="status"><span class="tt"></span><span class="en">VACCINATION</span></div>';
  host.querySelector('.tt').textContent=title;
  document.body.appendChild(host);
  const local=document.querySelector('.stamp-sec .ink-stamp, #v-passport .ink-stamp, .stamps .ink-stamp');
  if(local) local.classList.add('is-pressing');
  const wait=reducedMotion()?0:900;
  setTimeout(()=>{ host.remove(); if(local) local.classList.remove('is-pressing'); }, wait+400);
}

const cheered={};
function playCheer(n){
  if(typeof document==='undefined') return;
  const text=cheerText(n);
  const fig=document.querySelector('.bobi-tip .bobi-fig, .weekly-card .wk-mascot, .bobi-fig');
  const bubble=document.querySelector('.bobi-tip .bobi-bubble');
  if(fig){ fig.classList.add('bobi-cheer','is-cheer'); setTimeout(()=>fig.classList.remove('bobi-cheer','is-cheer'), reducedMotion()?0:1100); }
  if(bubble){
    bubble.classList.add('is-cheer');
    const who=bubble.querySelector('.bobi-who');
    [...bubble.childNodes].filter(n=>n!==who).forEach(n=>n.remove());
    bubble.insertBefore(document.createTextNode(text), who||null);
    if(!who){ const w=document.createElement('span'); w.className='bobi-who'; w.textContent='老店長波比'; bubble.appendChild(w); }
  } else toast(text);
}
function onCheckin(p, it, st){
  const n=st&&(st.st!=null)?st.st:st;
  if(!shouldCheer(n)) return;
  const key=(p&&p.id)+':'+(it&&it.id)+':'+n;
  if(cheered[key]) return;
  cheered[key]=1;
  playCheer(n);
}

function bindFlip(){
  const el=document.getElementById('hPets');
  if(!el||el.dataset.premiumFlip==='1') return;
  el.dataset.premiumFlip='1';
  if(sessionStorage.getItem('pcFlipIn')){
    el.classList.add('id-flip-in');
    sessionStorage.removeItem('pcFlipIn');
    setTimeout(()=>el.classList.remove('id-flip-in'), 400);
  }
  let x0=null,y0=null,moved=false,pid=null;
  const reset=()=>{ if(pid!=null){ try{ el.releasePointerCapture(pid); }catch(e){} } x0=y0=pid=null; moved=false; if(!el.classList.contains('id-flip-next')&&!el.classList.contains('id-flip-prev')) el.style.transform=''; };
  el.addEventListener('pointerdown',e=>{
    if(e.button>0) return;
    x0=e.clientX; y0=e.clientY; moved=false; pid=e.pointerId;
    try{ el.setPointerCapture(pid); }catch(err){}
  });
  el.addEventListener('pointermove',e=>{
    if(x0==null) return;
    const dx=e.clientX-x0, dy=e.clientY-y0;
    if(Math.abs(dx)>10 && Math.abs(dx)>Math.abs(dy)) moved=true;
    if(!moved) return;
    const PC=root.PC;
    const many=(PC&&PC.S&&PC.S.pets&&PC.S.pets.length>1);
    const max=many?72:28;
    const x=Math.max(-max, Math.min(max, dx));
    el.style.transform='translateX('+x+'px) rotateY('+(x/10)+'deg)';
  });
  let swiped=false;
  const end=async e=>{
    if(x0==null) return;
    const dx=(e.clientX||x0)-x0;
    const PC=root.PC;
    if(!moved||Math.abs(dx)<24){ reset(); return; }
    swiped=true;
    const r=nextPet(PC.S&&PC.S.pets, PC.S&&PC.S.cur, dx<0?1:-1);
    el.style.transform='';
    if(r.bounce){
      el.classList.add('id-bounce');
      setTimeout(()=>el.classList.remove('id-bounce'), 450);
      reset();
      setTimeout(()=>{ swiped=false; }, 400);
      return;
    }
    if(!reducedMotion()) el.classList.add(dx<0?'id-flip-next':'id-flip-prev');
    const apply=async()=>{
      try{ sessionStorage.setItem('pcFlipIn','1'); }catch(err){}
      await PC.setCur(r.id);
      if(PC.rerender) PC.rerender();
    };
    if(reducedMotion()) await apply();
    else setTimeout(apply, 260);
    reset();
  };
  el.addEventListener('pointerup',end);
  el.addEventListener('pointercancel',end);
  el.addEventListener('click',e=>{ if(swiped){ e.preventDefault(); e.stopPropagation(); swiped=false; } }, true);
}

function bindSos(){
  if(typeof document==='undefined'||bindSos._on) return;
  bindSos._on=1;
  document.addEventListener('pointerdown',e=>{
    const stamp=e.target.closest&&e.target.closest('.sos-stamp');
    if(!stamp||!shouldHoldSos(stamp)) return;
    e.preventDefault();
    let ring=stamp.querySelector('.sos-hold-ring');
    if(!ring){ ring=document.createElement('span'); ring.className='sos-hold-ring'; ring.setAttribute('aria-hidden','true'); stamp.appendChild(ring); }
    stamp.classList.add('sos-holding');
    const t0=Date.now();
    let raf, done=false;
    const tick=()=>{
      const p=Math.min(1,(Date.now()-t0)/HOLD);
      stamp.style.setProperty('--sos-p', p);
      ring.style.setProperty('--sos-p', p);
      if(p>=1){
        done=true; stamp.classList.remove('sos-holding');
        if(root.PC&&root.PC.go) root.PC.go('sos');
        return;
      }
      raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
    const stop=ev=>{
      stamp.removeEventListener('pointerup',stop);
      stamp.removeEventListener('pointerleave',stop);
      stamp.removeEventListener('pointercancel',stop);
      cancelAnimationFrame(raf);
      stamp.classList.remove('sos-holding');
      stamp.style.setProperty('--sos-p', 0);
      ring.style.setProperty('--sos-p', 0);
      if(!done && ev&&ev.type==='pointerup') toast('長按進入緊急模式。首頁的「緊急求助」可直接進入。');
    };
    stamp.addEventListener('pointerup',stop);
    stamp.addEventListener('pointerleave',stop);
    stamp.addEventListener('pointercancel',stop);
  }, true);
}

function scheduleBind(n){
  if(typeof document==='undefined') return;
  bindFlip(); decorateNums(document);
  const el=document.getElementById('hPets');
  if(n>0 && !(el&&el.dataset.premiumFlip==='1')) setTimeout(()=>scheduleBind(n-1), 50);
}
function bindGoFade(){
  const PC=root.PC; if(!PC) return;
  if(PC.go && !PC.go._premium){
    const orig=PC.go;
    PC.go=function(t){
      if(!reducedMotion() && typeof document!=='undefined'){
        const v=document.getElementById('v-'+t);
        if(v){ v.classList.remove('view-enter'); void v.offsetWidth; v.classList.add('view-enter'); }
      }
      const out=orig.apply(this, arguments);
      Promise.resolve(out).finally(()=>scheduleBind(24));
      return out;
    };
    PC.go._premium=true;
  }
  if(PC.rerender && !PC.rerender._premium){
    const origR=PC.rerender;
    PC.rerender=function(){
      const out=origR.apply(this, arguments);
      Promise.resolve(out).finally(()=>scheduleBind(24));
      return out;
    };
    PC.rerender._premium=true;
  }
}

function hookComplete(){
  const PC=root.PC; if(!PC||!PC.completeReminder||PC.completeReminder._premium) return;
  const orig=PC.completeReminder;
  PC.completeReminder=async function(r,via){
    const out=await orig.apply(this, arguments);
    if(isVaccineReminder(r)) playStamp(r);
    return out;
  };
  PC.completeReminder._premium=true;
}

function decorateNums(rootEl){
  if(!rootEl||!rootEl.querySelectorAll) return;
  rootEl.querySelectorAll('.vp-stats b, .glance .v').forEach(el=>{
    if(!/\d/.test(el.textContent||'')) return;
    el.classList.add('num');
  });
}

function observeHome(){
  if(typeof document==='undefined'||observeHome._on) return;
  observeHome._on=1;
  const mo=new MutationObserver(()=>{
    bindFlip();
    decorateNums(document);
  });
  mo.observe(document.body,{childList:true,subtree:true});
  bindFlip();
}

function bind(){
  bindGoFade();
  hookComplete();
  bindSos();
  observeHome();
}

const API={
  HOLD, STREAK, reducedMotion, shouldHoldSos, nextPet, cheerText, shouldCheer,
  isVaccineReminder, busyHtml, playStamp, playCheer, onCheckin, bindFlip, bindSos, bind
};
if(root.PC) root.PC.Premium=API;
if(typeof module!=='undefined'&&module.exports) module.exports=API;
if(typeof document!=='undefined'){
  const start=()=>{ if(root.PC){ root.PC.Premium=API; if(root.PC.ready) bind(); else setTimeout(start,40); } else setTimeout(start,40); };
  start();
}
})(typeof window!=='undefined'?window:typeof global!=='undefined'?global:{});
