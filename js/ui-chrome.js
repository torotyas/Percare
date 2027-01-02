/* © 2026 凱波工作室 Kaibo Studio
   1.1.0 介面層：護照冊封面、證件頁、墨戳、店長波比。只負責呈現，不改資料邏輯。 */
(function(){
const PC=window.PC||(window.PC={});
const ICONS={
home:'<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
paw:'<circle cx="8" cy="6" r="2.1"/><circle cx="16" cy="6" r="2.1"/><circle cx="5" cy="11" r="2.1"/><circle cx="19" cy="11" r="2.1"/><ellipse cx="12" cy="16.5" rx="4.4" ry="3.6"/>',
chart:'<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
id:'<rect width="20" height="14" x="2" y="5" rx="2"/><circle cx="8" cy="12" r="2.2"/><path d="M13 10h6M13 14h4"/>',
siren:'<path d="M12 3v3"/><path d="m6.5 6.5 2 2"/><path d="m17.5 6.5-2 2"/><rect x="5" y="16" width="14" height="5" rx="1.2"/><path d="M8 16v-3a4 4 0 0 1 8 0v3"/>',
check:'<path d="M20 6 9 17l-5-5"/>',
settings:'<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
chevron:'<path d="m9 18 6-6-6-6"/>',
plus:'<path d="M5 12h14M12 5v14"/>',
compass:'<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
camera:'<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
scan:'<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/>',
mic:'<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
stethoscope:'<path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6 6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3"/><path d="M8 15v1a6 6 0 0 0 6 6 6 6 0 0 0 6-6v-4"/><circle cx="20" cy="10" r="2"/>',
clock:'<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
heart:'<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/>',
walk:'<circle cx="12" cy="5" r="2"/><path d="M12 7v4"/><path d="m9 21 3-8 3 8"/><path d="M7 13h10"/>',
brush:'<path d="M12 3v9"/><path d="M9 3h6"/><path d="M9 12h6v3a3 3 0 0 1-3 3h0a3 3 0 0 1-3-3v-3z"/><path d="M10 21h4"/>',
globe:'<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
mail:'<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
syringe:'<path d="M9 2h6"/><path d="M12 2v5.5"/><path d="m8 11 8 8"/><path d="m17 7 3-3 2 2-3 3"/><path d="m14 10 4-4"/><path d="m7 17-3 3 2 2 3-3"/>',
pill:'<path d="m10.5 16.5-3-3a4.24 4.24 0 1 1 6-6l3 3"/><path d="m13.5 7.5 3 3a4.24 4.24 0 0 1-6 6l-3-3"/><path d="m8.6 11.4 4 4"/>',
scissors:'<circle cx="6" cy="6" r="2.3"/><circle cx="6" cy="18" r="2.3"/><path d="m8.2 7.2 12.3 10.6"/><path d="m8.2 16.8 12.3-10.6"/>',
house:'<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
pencil:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
alert:'<path d="M12 3 2.4 20h19.2L12 3z"/><path d="M12 9v5"/><path d="M12 17h.01"/>',
phone:'<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.81.3 1.6.57 2.36a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.72-1.14a2 2 0 0 1 2.11-.45c.76.27 1.55.44 2.36.57A2 2 0 0 1 22 16.92z"/>',
hospital:'<path d="M3 21h18"/><path d="M5 21V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14"/><path d="M9 21v-4h6v4"/><path d="M12 7v6"/><path d="M9 10h6"/>',
tag:'<path d="M12.5 2 21 10.5a2 2 0 0 1 0 2.8l-7.7 7.7a2 2 0 0 1-2.8 0L2 12V4a2 2 0 0 1 2-2z"/><circle cx="7.5" cy="7.5" r="1.3"/>',
lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
share:'<circle cx="18" cy="5" r="2.3"/><circle cx="6" cy="12" r="2.3"/><circle cx="18" cy="19" r="2.3"/><path d="m8.1 13.2 7.8 4.5M15.9 6.3l-7.8 4.5"/>',
printer:'<path d="M6 9V3h12v6"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
bellOff:'<path d="M8.7 4.7A6 6 0 0 1 18 8c0 3.2.5 5.4 1.2 7"/><path d="M17 17H3s3-2 3-9a6 6 0 0 1 .4-2.1"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="m3 3 18 18"/>',
image:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m21 15-5-5L7 19"/>',
bowl:'<path d="M4 13h16a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6z"/><path d="M8 9c.5-2 2-3.2 4-3.2S15.5 7 16 9"/>',
droplet:'<path d="M12 3c4 5.5 7 8.8 7 12a7 7 0 1 1-14 0c0-3.2 3-6.5 7-12z"/>',
megaphone:'<path d="M3 11v2a2 2 0 0 0 2 2h1l7 4V5L6 9H5a2 2 0 0 0-2 2z"/><path d="M16.2 8.2a4.6 4.6 0 0 1 0 7.6"/><path d="M8 15v3a2 2 0 0 0 2 2h1"/>',
clipboard:'<rect x="8" y="2.5" width="8" height="4" rx="1"/><path d="M16 4.8h1.2A2 2 0 0 1 19.2 6.8v13a2 2 0 0 1-2 2H6.8a2 2 0 0 1-2-2v-13A2 2 0 0 1 6.8 4.8H8"/>',
smartphone:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  trash:'<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  pin:'<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  ext:'<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  msg:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/>',
  checkCircle:'<circle cx="12" cy="12" r="10"/><path d="m8.5 12.5 2.5 2.5 5-5.5"/>'
};
function ico(name,size,cls){
  size=size||20; cls=cls||'i';
  const d=ICONS[name]||ICONS.paw;
  return '<svg class="'+cls+'" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
}
function icolabel(name,text,size){
  return '<span class="icolabel">'+ico(name,size||18)+'<span>'+text+'</span></span>';
}
function sosStamp(){
  const on=(PC.current==='sos')?' on':'';
  return '<button type="button" class="sos-stamp'+on+'" data-go-sos aria-label="緊急求助">'
    +'<span class="sos-ring"><span class="sos-word">SOS</span><span class="sos-sub">緊急</span></span></button>';
}
let _uid=0;
function uid(p){ return (p||'u')+(++_uid); }
function sparkline(vals,w,h,color){
  w=w||92; h=h||30; color=color||'#1d2a4a';
  if(!vals||vals.length<2) return '';
  const lo=Math.min(...vals)-0.08, hi=Math.max(...vals)+0.08;
  const pts=vals.map((v,i)=>[i/(vals.length-1)*w, (hi-v)/(hi-lo||1)*h]);
  const d='M'+pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' L');
  const last=pts[pts.length-1];
  const area=d+' L'+w.toFixed(1)+','+h+' L0,'+h+' Z';
  return '<svg class="spark" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" fill="none" aria-hidden="true"><path d="'+area+'" fill="rgba(29,42,74,.10)" stroke="none"/><path d="'+d+'" stroke="'+color+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="'+last[0].toFixed(1)+'" cy="'+last[1].toFixed(1)+'" r="2.3" fill="#c9a24a"/></svg>';
}
function gauge(level,size){
  size=size||56;
  const map={green:['#2d6a4f',0.28],yellow:['#b8860b',0.62],red:['#8b2e2e',0.86]};
  const [col,val]=map[level]||map.yellow;
  const cx=size/2, r=size*0.38, start=Math.PI*160/180, span=Math.PI*220/180;
  const pt=t=>{ const a=start+span*t; return [cx+r*Math.cos(a), cx+r*Math.sin(a)]; };
  const arc=(t0,t1,c,sw)=>{ const p0=pt(t0),p1=pt(t1),la=(t1-t0)>0.5?1:0;
    return '<path d="M'+p0[0].toFixed(2)+','+p0[1].toFixed(2)+' A'+r+','+r+' 0 '+la+' 1 '+p1[0].toFixed(2)+','+p1[1].toFixed(2)+'" fill="none" stroke="'+c+'" stroke-width="'+sw+'" stroke-linecap="round"/>'; };
  const n=pt(val);
  return '<svg class="gauge" width="'+size+'" height="'+size+'" viewBox="0 0 '+size+' '+size+'" aria-hidden="true">'+arc(0,1,'#e6d7bc',8)+arc(0,val,col,8)+'<circle cx="'+n[0].toFixed(2)+'" cy="'+n[1].toFixed(2)+'" r="3.5" fill="'+col+'" stroke="#fff" stroke-width="1.4"/></svg>';
}
function dateSub(d){
  d=d||new Date();
  try{ return d.toLocaleDateString('zh-Hant-TW',{month:'long',day:'numeric',weekday:'long'}); }
  catch(e){ return (d.getMonth()+1)+'月'+d.getDate()+'日'; }
}
function seal(size){
  size=size||64;
  const id=uid('s');
  return '<svg class="seal" width="'+size+'" height="'+size+'" viewBox="0 0 80 80" aria-hidden="true">'
    +'<defs><linearGradient id="'+id+'g" x1="0" y1="0" x2="0" y2="1">'
    +'<stop offset="0" stop-color="#f0e0a0"/><stop offset=".42" stop-color="#c9a24a"/>'
    +'<stop offset=".55" stop-color="#8c6a22"/><stop offset="1" stop-color="#e0c56a"/>'
    +'</linearGradient></defs>'
    +'<circle cx="40" cy="40" r="38" fill="#152038" stroke="url(#'+id+'g)" stroke-width="2.2"/>'
    +'<circle cx="40" cy="40" r="33.5" fill="none" stroke="url(#'+id+'g)" stroke-width="1.1"/>'
    +'<path id="'+id+'r" d="M40,40 m-26.5,0 a26.5,26.5 0 1,1 53,0 a26.5,26.5 0 1,1 -53,0" fill="none"/>'
    +'<text fill="url(#'+id+'g)" font-size="6.2" font-family="Times New Roman, Noto Serif TC, serif" letter-spacing="1.5">'
    +'<textPath href="#'+id+'r" startOffset="0%">HEALTH · CARE · TRUST · HEALTH · CARE ·</textPath></text>'
    +'<g fill="url(#'+id+'g)" stroke="none">'
    +'<circle cx="33" cy="32" r="3.1"/><circle cx="47" cy="32" r="3.1"/>'
    +'<circle cx="29" cy="40" r="3.1"/><circle cx="51" cy="40" r="3.1"/>'
    +'<ellipse cx="40" cy="48.5" rx="6.6" ry="5.3"/></g></svg>';
}
function idStamp(){
  const id=uid('id');
  return '<svg class="id-stamp" viewBox="0 0 80 80" aria-hidden="true">'
    +'<defs><linearGradient id="'+id+'g" x1="0" y1="0" x2="0" y2="1">'
    +'<stop offset="0" stop-color="#e8c56b"/><stop offset="1" stop-color="#8c6a22"/>'
    +'</linearGradient></defs>'
    +'<circle cx="40" cy="40" r="36" fill="#f7f0e2" fill-opacity=".88" stroke="url(#'+id+'g)" stroke-width="2.4"/>'
    +'<circle cx="40" cy="40" r="31" fill="none" stroke="url(#'+id+'g)" stroke-width="1"/>'
    +'<g fill="url(#'+id+'g)">'
    +'<circle cx="33" cy="28" r="3"/><circle cx="47" cy="28" r="3"/>'
    +'<circle cx="29" cy="36" r="3"/><circle cx="51" cy="36" r="3"/>'
    +'<ellipse cx="40" cy="44.5" rx="6.2" ry="5"/></g>'
    +'<text x="40" y="58" text-anchor="middle" fill="#8c6a22" font-size="8" font-family="Times New Roman, Noto Serif TC, serif" font-weight="700">ID</text>'
    +'<text x="40" y="67" text-anchor="middle" fill="#8c6a22" font-size="6.2" font-family="Times New Roman, Noto Serif TC, serif" letter-spacing="0.8">VERIFIED</text></svg>';
}
function attnStamp(level){
  const cls='ink-attn lvl-'+(level||'yellow');
  return '<div class="'+cls+'" aria-hidden="true">'+ico('paw',16,'ico-s')+'<span class="a1">ATTENTION</span><span class="a2">AI NOTE</span></div>';
}
function passportNo(p){
  if(!p) return '';
  if(p.isDemo) return 'NO. TW-DEMO-0001';
  const s=String(p.id||'').replace(/[^A-Za-z0-9]/g,'').toUpperCase().padEnd(8,'X').slice(-8);
  return 'NO. TW-'+s.slice(0,4)+'-'+s.slice(4,8);
}
function poodlePortrait(){
  return '<svg viewBox="0 0 80 100" aria-hidden="true">'
    +'<rect width="80" height="100" fill="#d8cbb3"/>'
    +'<ellipse cx="40" cy="104" rx="34" ry="24" fill="#e8d4b0"/>'
    +'<circle cx="15" cy="54" r="13.5" fill="#efe0c0"/><circle cx="65" cy="54" r="13.5" fill="#efe0c0"/>'
    +'<circle cx="40" cy="50" r="22" fill="#f6e6c8"/>'
    +'<circle cx="40" cy="26" r="10" fill="#f3e0bc"/>'
    +'<circle cx="31" cy="25" r="7" fill="#efe0c0"/><circle cx="49" cy="25" r="7" fill="#efe0c0"/>'
    +'<ellipse cx="40" cy="61" rx="12" ry="9" fill="#faf0dc"/>'
    +'<ellipse cx="32" cy="50" rx="3.1" ry="3.6" fill="#2a2418"/>'
    +'<ellipse cx="48" cy="50" rx="3.1" ry="3.6" fill="#2a2418"/>'
    +'<circle cx="33.1" cy="48.8" r="1" fill="#fff"/><circle cx="49.1" cy="48.8" r="1" fill="#fff"/>'
    +'<ellipse cx="40" cy="60" rx="3.3" ry="2.5" fill="#3a2a22"/>'
    +'<path d="M34 66 Q40 71 46 66" fill="none" stroke="#3a2a22" stroke-width="1.15" stroke-linecap="round"/>'
    +'</svg>';
}
function passportPhoto(p){
  const u=p&&p.photoFileId&&PC.S&&PC.S.urls[p.photoFileId];
  const inner=u?('<img src="'+u+'" alt="">'):(p&&p.isDemo?('<img src="img/doudou.webp" alt="範例插圖" onerror="this.onerror=null;this.src=\'img/doudou.svg\'">'):(p&&(p.species==='dog'||/貴賓|Poodle|poodle/i.test(p.breed||''))?poodlePortrait():ico('paw',36)));
  return '<div class="pp-photo-wrap"><div class="pp-photo'+(u?'':' is-placeholder')+'">'+inner+'</div>'+idStamp()+'</div>';
}
function mascotSvg(){
  return '<img class="bobi-img" src="img/bobby.webp" alt="" width="86" height="137" decoding="async"'
    +' onerror="this.onerror=null;this.src=\'img/bobby.png\'">';
}
function mascotTip(text){
  const esc=PC.esc?PC.esc:s=>s;
  return '<aside class="bobi-tip"><div class="bobi-fig">'+mascotSvg()+'</div>'
    +'<div class="bobi-bubble">'+esc(text)+'<span class="bobi-who">老店長波比</span></div></aside>';
}
function homeTip(p, level){
  if(level==='red') return '有項目比較需要留意，建議盡快跟獸醫討論。我只是幫忙整理紀錄，不能取代診療喔。';
  if(level==='yellow') return '近幾週的紀錄有些變化，多觀察、有疑慮再請獸醫看看就好。';
  if(level==='green') return '近期紀錄看起來大致穩定。今天也把照護記在護照裡吧！';
  return '今天也把照護記在護照裡，有疑慮再請獸醫看看喔。';
}
function inkStamp(title, date, next, color){
  const esc=PC.esc?PC.esc:s=>s;
  return '<div class="ink-stamp c-'+(color||'red')+'" title="'+esc(title)+'">'
    +'<span class="ico-s">'+ico('paw',14)+'</span>'
    +'<span class="tt">'+esc(title)+'</span>'
    +'<span class="dt">'+esc(date||'')+'</span>'
    +(next?('<span class="dt">'+esc(next)+'</span>'):'')
    +'</div>';
}
function vaccineStamps(p){
  if(!p||!PC.S||!PC.S.records) return '';
  const recs=PC.S.records.filter(r=>r.petId===p.id&&r.kind==='vaccine')
    .sort((a,b)=>(a.date||'').localeCompare(b.date||''));
  if(!recs.length) return '';
  const colors=['red','green','blue','gold'];
  const fmt=PC.fmtD||(s=>s||'');
  const stamps=recs.slice(0,6).map((r,i)=>inkStamp(r.title, fmt(r.date), r.nextDate?fmt(r.nextDate):'', colors[i%colors.length])).join('');
  return '<section class="stamp-sec"><div class="stamp-h"><h3>疫苗接種紀錄</h3><span class="en">VACCINATION RECORD</span></div><div class="stamps">'+stamps+'</div></section>';
}
function coverHeader(right){
  return '<div class="hdr pass-cover cover-c">'
    +(right||'')
    +'<div class="pc-row"><div class="pc-titles">'
    +'<div class="pc-paw">'+ico('paw',18)+'</div>'
    +'<h1>寵物健康護照</h1>'
    +'<div class="ph-en">PET HEALTH PASSPORT</div>'
    +'</div></div>'
    +sosStamp()
    +'</div>';
}
function largeTitle(title,sub,right){ return coverHeader(right); }
function weightsOf(p,days){
  days=days||30;
  const S=PC.S; if(!p||!S||!S.checkins) return [];
  const from=PC.daysAgo(days).toISOString();
  return S.checkins.filter(c=>c.petId===p.id&&c.at>=from&&c.metrics&&c.metrics.weight!=null&&c.metrics.weight!=='')
    .sort((a,b)=>a.at.localeCompare(b.at)).map(c=>+c.metrics.weight);
}
function fieldVal(v){ return (v==null||v==='')?'—':v; }
async function petHero(p){
  if(!p) return '';
  const esc=PC.esc, age=PC.age, sp=PC.sp, fmt=PC.fmtD||(s=>s||'');
  const coat=p.attributes&&p.attributes.coat;
  const breed=p.breed||((sp&&sp(p).n)||'');
  const sex=(p.sex&&p.sex!=='未知')?p.sex:'—';
  const chip=p.chip?p.chip:'未登錄';
  let level=null, headline='';
  try{
    if(PC.AIClient&&PC.AIClient.getCached){
      const c=await PC.AIClient.getCached('trend',p.id);
      if(c&&c.result){ level=c.result.level; headline=c.result.headline||''; }
    }
    if(!level&&PC.AILocal&&PC.AILocal.trend&&PC.AIClient&&PC.AIClient.buildTrendPayload){
      const loc=PC.AILocal.trend(PC.AIClient.buildTrendPayload(p,30));
      if(loc&&loc.level){ level=loc.level; headline=loc.headline||''; }
    }
  }catch(e){}
  const lvlMap={green:['綠色','大致穩定'],yellow:['黃色','需要多留意'],red:['紅色','建議盡快聯絡獸醫']};
  const glanceLvl=level||'yellow';
  const glanceTxt=level?(lvlMap[level]?lvlMap[level][0]+' · '+lvlMap[level][1]:'已分析'):'查看近 30 天趨勢';
  const glanceSub=level&&headline?esc(headline):'依體重、食慾與活動力整理照護提醒';
  const glance='<button class="glance" id="hGlance" type="button">'
    +'<div class="gwrap">'+attnStamp(glanceLvl)+'</div>'
    +'<div class="txt"><div class="k">VISA · CARE NOTE</div><div class="v">'+glanceTxt+'</div>'
    +'<div class="h">'+glanceSub+'</div></div>'
    +ico('chevron',18,'chev')+'</button>';
  const idPage='<section class="id-page" id="hPets" role="button" tabindex="0" aria-label="切換或管理毛孩">'
    +'<div class="id-top"><span class="id-label">PET PASSPORT</span>'
    +'<span class="id-manage">切換／管理 '+ico('chevron',14)+'</span></div>'
    +'<div class="id-no">'+esc(passportNo(p))+'</div>'
    +'<div class="id-body">'+passportPhoto(p)+'<div class="id-main">'
    +'<h2 class="pp-name">'+esc(p.name)+(p.isDemo?' <span class="chip">範例</span>':'')+'</h2>'
    +'<dl class="id-fields">'
    +'<dt>品種</dt><dd>'+esc(fieldVal(breed))+'</dd>'
    +'<dt>性別</dt><dd>'+esc(fieldVal(sex))+'</dd>'
    +'<dt>生日</dt><dd>'+esc(p.birthday?fmt(p.birthday):'—')+'</dd>'
    +'<dt>毛色</dt><dd>'+esc(fieldVal(coat))+'</dd>'
    +'<dt>晶片</dt><dd>'+esc(chip)+'</dd>'
    +'</dl></div></div></section>';
  return idPage+vaccineStamps(p)+glance+mascotTip(homeTip(p,level));
}
function bareName(s){
  return String(s||'').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu,'').replace(/^\s+|\s+$/g,'');
}
function careIcon(name){
  const n=String(name||'');
  if(/散步|走路|walk/i.test(n)) return ico('walk',16);
  if(/刷牙|梳|美容|brush/i.test(n)) return ico('brush',16);
  if(/藥|vitamin|保健/i.test(n)) return ico('heart',16);
  if(/體重|秤/i.test(n)) return ico('chart',16);
  return ico('paw',16);
}
function enhanceVisa(card){
  if(!card||card.dataset.visa==='1') return;
  card.dataset.visa='1';
  card.classList.add('visa-page');
  const sh=card.querySelector('.sec-h');
  if(sh && !sh.querySelector('.visa-mast')){
    const h3=sh.querySelector('h3');
    const seg=sh.querySelector('.seg');
    const wrap=document.createElement('div');
    wrap.className='visa-mast';
    wrap.innerHTML='<div class="visa-ico">'+ico('globe',18)+'</div><div class="visa-titles"></div><div class="visa-official">OFFICIAL DOCUMENT</div>';
    const titles=wrap.querySelector('.visa-titles');
    if(h3){
      h3.textContent='AI 健康護理記事';
      titles.appendChild(h3);
      const en=document.createElement('div');
      en.className='visa-en';
      en.textContent='VISA · CARE NOTE';
      titles.appendChild(en);
    }
    sh.insertBefore(wrap, sh.firstChild);
    if(seg) sh.appendChild(seg);
  }
  const head=card.querySelector('.ai-head');
  if(head && !card.querySelector('.ink-attn')){
    const lvl=head.querySelector('.lvl-red')?'red':(head.querySelector('.lvl-green')?'green':'yellow');
    head.insertAdjacentHTML('beforeend', attnStamp(lvl));
    const tip=mascotTip(homeTip(null, lvl));
    if(!card.querySelector('.bobi-tip')){
      const disc=card.querySelector('.ai-disclaimer');
      if(disc) disc.insertAdjacentHTML('afterend', tip);
      else {
        const row=card.querySelector('.row');
        if(row) row.insertAdjacentHTML('beforebegin', tip);
        else card.insertAdjacentHTML('beforeend', tip);
      }
    }
  }
  if(!card.querySelector('.visa-foot')){
    const d=new Date();
    const ds=d.getFullYear()+' 年 '+String(d.getMonth()+1).padStart(2,'0')+' 月 '+String(d.getDate()).padStart(2,'0')+' 日';
    const foot='<div class="visa-foot"><span>AI CARE NOTE '+ico('paw',12)+'</span><span>日期 '+ds+'</span><span>頁次 1 / 1</span></div>';
    card.insertAdjacentHTML('beforeend', foot);
  }
}
function annotateWeightChart(root, p){
  if(!root) return;
  const cards=root.querySelectorAll('.card');
  let target=null;
  cards.forEach(c=>{
    const h=c.querySelector('h3');
    if(h&&/體重/.test(h.textContent||'') && c.querySelector('svg.chart')) target=c;
  });
  if(!target||target.querySelector('.chart-ann')) return;
  const svg=target.querySelector('svg.chart');
  if(!svg) return;
  const ws=weightsOf(p,30);
  let label='建議觀察';
  if(ws.length>=2){
    const a=ws[0], b=ws[ws.length-1], pc=a?((b-a)/a*100):0;
    if(pc>1.5) label='緩慢上升\n建議觀察';
    else if(pc<-1.5) label='略為下降\n建議觀察';
    else label='大致平穩\n建議觀察';
  }
  const wrap=document.createElement('div');
  wrap.className='chart-wrap';
  svg.parentNode.insertBefore(wrap, svg);
  const ann=document.createElement('div');
  ann.className='chart-ann';
  ann.innerHTML='<svg class="arr" width="24" height="16" viewBox="0 0 24 16" fill="none" aria-hidden="true">'
    +'<path d="M2 12 C 9 12, 13 4, 21 4" stroke="#7a1f2b" stroke-width="1.3" fill="none" stroke-linecap="round"/>'
    +'<path d="M17 1.5 L22 4 L17.5 7.5" stroke="#7a1f2b" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
    +'</svg><span>'+label.replace(/\n/g,'・')+'</span>';
  wrap.appendChild(ann);
  wrap.appendChild(svg);
}
function decorateTrack(root,p){
  if(!root) return;
  root.querySelectorAll('#aiTrendHost .sec-h h3').forEach(h=>{
    if(h && /AI/.test(h.textContent||'')) h.textContent='AI 健康護理記事';
  });
  root.querySelectorAll('#aiTrendCard, .visa-page').forEach(enhanceVisa);
  annotateWeightChart(root,p);
}
function observeVisa(){
  if(observeVisa._on) return;
  observeVisa._on=1;
  const mo=new MutationObserver(()=>{
    document.querySelectorAll('#aiTrendCard').forEach(enhanceVisa);
  });
  mo.observe(document.body,{childList:true,subtree:true});
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',observeVisa);
else observeVisa();


function nearbyHtml(where){
  const vetUrl='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent('附近動物醫院');
  const friendlyUrl='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent('寵物友善地點');
  return '<section class="near" aria-label="找附近" data-near="'+(where||'home')+'">'+
    '<div class="near-h"><b>找附近</b><small>開啟 Google 地圖搜尋</small></div>'+
    '<div class="near-grid">'+
      '<a class="near-btn" href="'+vetUrl+'" target="_blank" rel="noopener"><span class="nb-ext">'+ico('ext',14)+'</span><span class="nb-ico">'+ico('pin',20)+'</span><b>附近動物醫院</b><small>一般門診與看診</small></a>'+
      '<a class="near-btn" href="'+friendlyUrl+'" target="_blank" rel="noopener"><span class="nb-ext">'+ico('ext',14)+'</span><span class="nb-ico">'+ico('paw',20)+'</span><b>寵物友善地點</b><small>餐廳、住宿、公園</small></a>'+
    '</div>'+
    '<div class="near-note">地圖會依你在 Google 地圖的位置顯示結果；本 App 不讀取也不保存你的位置。</div>'+
  '</section>';
}

PC.UI={ico,icolabel,sosStamp,sparkline,gauge,dateSub,largeTitle,weightsOf,petHero,coverHeader,seal,mascotTip,mascotSvg,
  decorateTrack,enhanceVisa,bareName,careIcon,passportNo,attnStamp,vaccineStamps,poodlePortrait,nearbyHtml};
})();
