/* © 2026 凱波工作室 Kaibo Studio
   NV-02 診斷腳本（在主程式之前載入）：自動錯誤回報 + App 內意見回饋表單。
   絕不讀取或傳送 IndexedDB 內的寵物資料、照護紀錄、提醒、照片或附件。 */
(function(root){
'use strict';

const NATIVE_DIAG_ORIGIN = 'https://petcare-ai-gold.vercel.app';
const MAILTO_ADDR = 'kai.pobi666@gmail.com';
const MAX_PER_MIN = 6;
const MAX_PER_SESSION = 20;
const DEDUP_MS = 60000;
const MAX_RECENT_CODES = 8;

const BENIGN_PATTERNS = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i,
  /AbortError/i,
  /The user aborted a request/i,
];

function scrubText(input, maxLen){
  if(input == null) return '';
  let s = String(input);
  s = s.replace(/(https?:\/\/[^\s?#]+)\?[^\s#)]+/gi, '$1?[removed]');
  s = s.replace(/eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}(\.[A-Za-z0-9_-]*)?/g, '[token]');
  s = s.replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [token]');
  s = s.replace(/\b(access_token|refresh_token|id_token|token|secret|password|apikey|api_key)\s*[:=]\s*\S+/gi, '$1=[removed]');
  s = s.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]');
  s = s.replace(/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/g, '[id]');
  s = s.replace(/(?<![\dA-Za-z])\d{15}(?![\dA-Za-z])/g, '[chip]');
  s = s.replace(/\+?886[-\s]?9\d{2}[-\s]?\d{3}[-\s]?\d{3}/g, '[phone]');
  s = s.replace(/\+?886[-\s]?\d{1,2}[-\s]?\d{3,4}[-\s]?\d{4}/g, '[phone]');
  s = s.replace(/(?<!\d)09\d{2}[-\s]?\d{3}[-\s]?\d{3}(?!\d)/g, '[phone]');
  s = s.replace(/(?<!\d)0\d{1,2}[-\s]\d{3,4}[-\s]?\d{3,4}(?!\d)/g, '[phone]');
  s = s.replace(/\b[0-9a-fA-F]{32,}\b/g, '[hex]');
  s = s.replace(/\b[A-Za-z0-9_-]{40,}\b/g, '[blob]');
  s = s.replace(/"(?:carelogs|checkins|records|reminders|pets|photos|attachments|microchip|chipNo|ownerPhone|ownerAddress)"\s*:\s*[\[{][^\n]{0,400}/gi, '[idb]');
  if(typeof maxLen === 'number' && maxLen >= 0) s = s.slice(0, maxLen);
  return s;
}

function validateEmail(val){
  if(val == null || val === '') return { ok: true, value: '' };
  const s = String(val).trim();
  if(!s) return { ok: true, value: '' };
  if(s.length > 120) return { ok: false, error: 'invalid_email' };
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) return { ok: false, error: 'invalid_email' };
  return { ok: true, value: s };
}

function isNativeShell(w){
  if(!w) return false;
  if(w.Capacitor && typeof w.Capacitor.isNativePlatform === 'function'){
    try{ if(w.Capacitor.isNativePlatform()) return true; }catch(e){}
  }
  const loc = w.location;
  if(!loc) return false;
  if(loc.protocol === 'capacitor:' || loc.protocol === 'ionic:' || loc.protocol === 'file:') return true;
  if(loc.hostname === 'localhost' && !loc.port && loc.protocol === 'https:') return true;
  return false;
}

function detectPlatform(w){
  w = w || (typeof window !== 'undefined' ? window : null);
  const ua = (w && w.navigator && w.navigator.userAgent) || '';
  const native = isNativeShell(w);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  if(native){
    if(isIOS) return 'ios-app';
    if(isAndroid) return 'android-app';
    return 'web';
  }
  if(isIOS) return 'ios-web';
  if(isAndroid) return 'android-web';
  if(/Macintosh|Windows|Linux/i.test(ua)) return 'desktop';
  return 'web';
}

function isStaticWebHost(w){
  try{
    const h = w && w.location && w.location.hostname;
    return h === 'percare.pages.dev' || h === 'torotyas.github.io' || (typeof h === 'string' && h.endsWith('.percare.pages.dev'));
  }catch(e){ return false; }
}

function diagnosticsUrl(){
  if(typeof window === 'undefined') return '/api/diagnostics';
  if(window.PC && window.PC.DIAG_PROXY_URL){
    return String(window.PC.DIAG_PROXY_URL).replace(/\/$/, '') + '/api/diagnostics';
  }
  if(window.PC && window.PC.AI_PROXY_URL){
    return String(window.PC.AI_PROXY_URL).replace(/\/$/, '') + '/api/diagnostics';
  }
  if(isNativeShell(window) || isStaticWebHost(window)) return NATIVE_DIAG_ORIGIN + '/api/diagnostics';
  return '/api/diagnostics';
}

function appVersion(){
  return (root.PC && root.PC.APP_VERSION) || '2027.1.5';
}

function currentScreen(){
  if(typeof document === 'undefined') return '';
  const on = document.querySelector('.view.on');
  return on && on.id ? on.id.replace(/^v-/, '') : '';
}

function currentRoute(){
  if(typeof window === 'undefined' || !window.location) return '';
  const p = String(window.location.pathname || '/').split('?')[0].split('#')[0];
  return p.slice(0, 80);
}

function isStandalone(){
  if(typeof window === 'undefined') return false;
  try{
    if(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
    if(window.navigator && window.navigator.standalone === true) return true;
  }catch(e){}
  return false;
}

const state = {
  recentCodes: [],
  sentAt: [],
  sessionCount: 0,
  lastSeen: new Map(),
};

function pushCode(code){
  const clean = String(code || '').replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 48);
  if(!clean) return;
  state.recentCodes.push(clean);
  if(state.recentCodes.length > MAX_RECENT_CODES){
    state.recentCodes.splice(0, state.recentCodes.length - MAX_RECENT_CODES);
  }
}

function isBenign(msg){
  const s = String(msg || '');
  return BENIGN_PATTERNS.some(re => re.test(s));
}

function canSendError(fingerprint, now){
  now = now || Date.now();
  if(state.sessionCount >= MAX_PER_SESSION) return false;
  const prev = state.lastSeen.get(fingerprint);
  if(prev && now - prev < DEDUP_MS) return false;
  state.sentAt = state.sentAt.filter(t => now - t < 60000);
  if(state.sentAt.length >= MAX_PER_MIN) return false;
  state.lastSeen.set(fingerprint, now);
  state.sentAt.push(now);
  state.sessionCount++;
  return true;
}

function buildErrorPayload(opts){
  const category = (opts && opts.category) || 'other';
  const code = String((opts && opts.code) || category).replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 48);
  const message = scrubText((opts && opts.message) || '', 300);
  const stack = scrubText((opts && opts.stack) || '', 1500);
  return {
    kind: 'error',
    category,
    code,
    message,
    stack,
    app_version: appVersion(),
    platform: detectPlatform(),
    locale: (typeof navigator !== 'undefined' && navigator.language) || 'zh-Hant-TW',
    route: currentRoute(),
    meta: {
      online: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
      native: typeof window !== 'undefined' ? isNativeShell(window) : false,
      standalone: isStandalone(),
      screen: currentScreen(),
    },
  };
}

function buildReportPayload(description, replyEmail){
  return {
    kind: 'report',
    category: 'report',
    code: 'user_feedback',
    description: scrubText(String(description || '').trim(), 1000),
    reply_email: replyEmail ? String(replyEmail).trim().slice(0, 120) : '',
    app_version: appVersion(),
    platform: detectPlatform(),
    locale: (typeof navigator !== 'undefined' && navigator.language) || 'zh-Hant-TW',
    route: currentRoute(),
    meta: {
      online: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
      native: typeof window !== 'undefined' ? isNativeShell(window) : false,
      standalone: isStandalone(),
      screen: currentScreen(),
      recentCodes: state.recentCodes.slice(-MAX_RECENT_CODES),
    },
  };
}

function postSilent(payload){
  if(typeof fetch !== 'function') return;
  if(typeof navigator !== 'undefined' && navigator.onLine === false) return;
  try{
    fetch(diagnosticsUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(function(){});
  }catch(e){}
}

function recordError(opts){
  const msg = String((opts && opts.message) || '');
  const code = String((opts && opts.code) || (opts && opts.category) || 'err');
  if(isBenign(msg)) return false;
  pushCode(code);
  const fp = ((opts && opts.category) || 'other') + ':' + code + ':' + msg.slice(0, 80);
  if(!canSendError(fp)) return false;
  const payload = buildErrorPayload(opts);
  postSilent(payload);
  return true;
}

function recordAiError(code){
  const clean = 'ai_' + String(code || 'upstream').replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 32);
  return recordError({ category: 'ai', code: clean, message: 'AI proxy error: ' + clean });
}

async function sendReport(description, replyEmail, fetchImpl){
  const trimmed = String(description || '').trim();
  if(trimmed.length < 5) return { ok: false, error: 'too_short' };
  if(trimmed.length > 1000) return { ok: false, error: 'too_long' };
  const em = validateEmail(replyEmail);
  if(!em.ok) return { ok: false, error: 'invalid_email' };
  if(typeof navigator !== 'undefined' && navigator.onLine === false){
    return { ok: false, error: 'offline' };
  }
  const payload = buildReportPayload(trimmed, em.value);
  const fn = fetchImpl || (typeof fetch === 'function' ? fetch : null);
  if(!fn) return { ok: false, error: 'network' };
  try{
    const res = await fn(diagnosticsUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if(!res || !res.ok) return { ok: false, error: 'upstream', status: res && res.status };
    const data = await res.json().catch(function(){ return {}; });
    if(data && data.ok === true) return { ok: true, hasEmail: !!em.value };
    return { ok: false, error: (data && data.error) || 'upstream' };
  }catch(e){
    return { ok: false, error: 'network' };
  }
}

function buildMailto(text){
  const body = (text ? String(text).trim() + '\n\n' : '\n\n\n') +
    '---\nApp 版本：' + appVersion() + '\n平台：' + detectPlatform() +
    (state.recentCodes.length ? '\n最近錯誤代碼：' + state.recentCodes.join(', ') : '');
  return 'mailto:' + MAILTO_ADDR +
    '?subject=' + encodeURIComponent('寵物健康護照 意見回饋') +
    '&body=' + encodeURIComponent(body);
}

function openFeedbackSheet(){
  const PC = root.PC;
  if(!PC || !PC.openSheet) return;
  const checkIco = (PC.UI && PC.UI.ico) ? PC.UI.ico('checkCircle', 34) : '';
  const formHtml =
    '<div class="shead"><h2>意見回饋</h2><button class="x" data-close>✕</button></div>' +
    '<p class="fb-lead">告訴我們哪裡不好用、遇到什麼問題，或希望增加什麼功能。</p>' +
    '<form id="fbForm" novalidate>' +
      '<div class="f"><label for="fbText">你的意見或問題（必填）</label>' +
      '<textarea id="fbText" class="fb-ta" maxlength="1000" placeholder="例如：提醒通知沒有出現、希望可以記錄多隻毛孩的體重比較"></textarea>' +
      '<div class="fb-count" id="fbCount">0／1000</div></div>' +
      '<div class="f"><label for="fbMail">聯絡 email（選填）</label>' +
      '<input id="fbMail" type="email" maxlength="120" placeholder="只有需要我們回覆時才填"></div>' +
      '<div class="fb-diag"><b>送出時會一起附上：</b>App 版本、平台（網頁／iPhone／Android）、是否連線、最近的錯誤代碼。' +
        '<ul><li><b>不會</b>附上寵物資料、照護紀錄或照片。</li>' +
        '<li>email 只有你填寫時才會送出，只用於回覆你。</li></ul>' +
        '<a href="https://percare.pages.dev/privacy" target="_blank" rel="noopener">查看隱私權政策</a></div>' +
      '<div class="info" id="fbErr" hidden></div>' +
      '<div class="fb-actions">' +
        '<button class="btn full" type="submit" id="fbSubmit">送出回饋</button>' +
        '<button class="btn full fb-mail" type="button" id="fbMailBtn">改用電子郵件寄送</button>' +
      '</div>' +
    '</form>';

  PC.openSheet(formHtml, function(box){
    const form = box.querySelector('#fbForm');
    const ta = box.querySelector('#fbText');
    const mail = box.querySelector('#fbMail');
    const cnt = box.querySelector('#fbCount');
    const errEl = box.querySelector('#fbErr');
    const subBtn = box.querySelector('#fbSubmit');
    const mailBtn = box.querySelector('#fbMailBtn');

    function showErr(msg){
      errEl.textContent = msg;
      errEl.hidden = false;
    }
    function clearErr(){
      errEl.textContent = '';
      errEl.hidden = true;
    }
    ta.addEventListener('input', function(){
      cnt.textContent = ta.value.length + '／1000';
      if(!errEl.hidden) clearErr();
    });
    mail.addEventListener('input', function(){
      if(!errEl.hidden) clearErr();
    });
    mailBtn.onclick = function(){
      window.location.href = buildMailto(ta.value);
    };
    form.onsubmit = async function(e){
      e.preventDefault();
      clearErr();
      const text = ta.value.trim();
      if(text.length < 5){
        showErr('請至少輸入 5 個字，讓我們了解你的想法或問題。');
        ta.focus();
        return;
      }
      const em = validateEmail(mail.value);
      if(!em.ok){
        showErr('聯絡 email 格式不正確，請檢查或留空。');
        mail.focus();
        return;
      }
      subBtn.disabled = true;
      subBtn.textContent = '送出中…';
      const r = await sendReport(text, em.value);
      if(r.ok){
        const items = r.hasEmail
          ? '你的回饋內容、聯絡 email、App 版本、平台、是否連線、最近的錯誤代碼。'
          : '你的回饋內容、App 版本、平台、是否連線、最近的錯誤代碼。';
        box.innerHTML =
          '<div class="grab"></div>' +
          '<div class="shead"><h2>意見回饋</h2><button class="x" data-close>✕</button></div>' +
          '<div class="fb-done">' +
            '<div class="ok-ico">' + checkIco + '</div>' +
            '<h3>已收到，謝謝你的回報</h3>' +
            '<p>診斷資訊已一併送出。你的意見會幫助我們改進寵物健康護照。</p>' +
            '<div class="fb-sum">這次送出：' + items + '沒有附上寵物資料、紀錄或照片。</div>' +
            '<button class="btn full" type="button" data-close>完成</button>' +
          '</div>';
      } else {
        subBtn.disabled = false;
        subBtn.textContent = '送出回饋';
        showErr('目前無法送出，你寫的內容還保留著。可以稍後再試，或改用電子郵件寄送。');
      }
    };
  });
}

function installListeners(){
  if(typeof window === 'undefined' || installListeners._installed) return;
  installListeners._installed = true;
  window.addEventListener('error', function(ev){
    try{
      const target = ev && ev.target;
      if(target && target !== window && (target.tagName === 'SCRIPT' || target.tagName === 'LINK' || target.tagName === 'IMG')){
        const tag = String(target.tagName).toLowerCase();
        const src = target.src || target.href || '';
        recordError({ category: 'resource', code: 'res_' + tag, message: 'Resource load failed: ' + scrubText(src, 120) });
        return;
      }
      const msg = (ev && ev.message) || (ev && ev.error && ev.error.message) || 'js_error';
      const stack = (ev && ev.error && ev.error.stack) || ((ev && ev.filename ? ev.filename + ':' + ev.lineno : ''));
      recordError({ category: 'js', code: 'js_error', message: msg, stack });
    }catch(e){}
  }, true);

  window.addEventListener('unhandledrejection', function(ev){
    try{
      const reason = ev && ev.reason;
      const msg = reason && reason.message ? reason.message : String(reason || 'unhandled_rejection');
      const stack = reason && reason.stack ? reason.stack : '';
      recordError({ category: 'promise', code: 'unhandled_rejection', message: msg, stack });
    }catch(e){}
  });
}

installListeners();

function resetStateForTest(){
  state.recentCodes.length = 0;
  state.sentAt.length = 0;
  state.sessionCount = 0;
  state.lastSeen.clear();
}

const API = {
  scrubText,
  validateEmail,
  isNativeShell,
  detectPlatform,
  diagnosticsUrl,
  buildErrorPayload,
  buildReportPayload,
  buildMailto,
  recordError,
  recordAiError,
  sendReport,
  openFeedbackSheet,
  canSendError,
  isBenign,
  resetStateForTest,
  get recentCodes(){ return state.recentCodes.slice(); },
};

if(typeof window !== 'undefined'){
  window.PC = window.PC || {};
  window.PC.Diag = API;
}
if(typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : typeof global !== 'undefined' ? global : {});
