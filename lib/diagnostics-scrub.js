/* © 2026 凱波工作室 Kaibo Studio
   NV-02 伺服器端個資過濾與白名單驗證。 */
'use strict';

const ALLOWED_KINDS = new Set(['error', 'report']);
const ALLOWED_CATEGORIES = new Set(['js', 'promise', 'resource', 'ai', 'boot', 'report', 'other']);
const ALLOWED_PLATFORMS = new Set(['web', 'ios-app', 'android-app', 'android-twa', 'ios-web', 'android-web', 'desktop', 'unknown']);
const ALLOWED_META_KEYS = new Set(['online', 'native', 'standalone', 'recentCodes', 'screen']);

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

function sanitizeCode(val){
  return String(val || '').replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 48);
}

function sanitizeRoute(val){
  const base = String(val || '').split('?')[0].split('#')[0];
  return base.replace(/[^A-Za-z0-9_./[\]-]/g, '').slice(0, 80);
}

function sanitizeMeta(raw){
  if(!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for(const k of Object.keys(raw)){
    if(!ALLOWED_META_KEYS.has(k)) continue;
    const v = raw[k];
    if(k === 'online' || k === 'native' || k === 'standalone'){
      if(typeof v === 'boolean') out[k] = v;
    } else if(k === 'screen'){
      out[k] = sanitizeCode(v).slice(0, 32);
    } else if(k === 'recentCodes' && Array.isArray(v)){
      out[k] = v.slice(-8).map(sanitizeCode).filter(Boolean);
    }
  }
  return out;
}

function sanitizeDiagnosticsRow(body){
  if(!body || typeof body !== 'object' || Array.isArray(body)){
    return { ok: false, error: 'invalid' };
  }
  const kind = String(body.kind || '');
  if(!ALLOWED_KINDS.has(kind)) return { ok: false, error: 'invalid_kind' };

  let category = String(body.category || (kind === 'report' ? 'report' : 'other'));
  if(!ALLOWED_CATEGORIES.has(category)) category = kind === 'report' ? 'report' : 'other';

  let description = '';
  let replyEmail = '';
  if(kind === 'report'){
    const rawDesc = String(body.description || '').trim();
    if(rawDesc.length < 5) return { ok: false, error: 'description_too_short' };
    if(rawDesc.length > 1000) return { ok: false, error: 'description_too_long' };
    description = scrubText(rawDesc, 1000);
    const em = validateEmail(body.reply_email);
    if(!em.ok) return { ok: false, error: em.error };
    replyEmail = em.value;
  }

  const appVersionRaw = String(body.app_version || '').trim();
  const app_version = /^\d+(\.\d+){1,4}$/.test(appVersionRaw) ? appVersionRaw : '';
  const platformRaw = String(body.platform || 'unknown').trim();
  const platform = ALLOWED_PLATFORMS.has(platformRaw) ? platformRaw : 'unknown';
  const localeRaw = String(body.locale || '').trim();
  const locale = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(localeRaw) ? localeRaw.slice(0, 20) : '';

  const row = {
    kind,
    category,
    code: sanitizeCode(body.code),
    message: kind === 'error' ? scrubText(body.message, 300) : '',
    stack: kind === 'error' ? scrubText(body.stack, 1500) : '',
    description,
    reply_email: replyEmail,
    app_version,
    platform,
    locale,
    route: sanitizeRoute(body.route),
    meta: sanitizeMeta(body.meta),
  };

  if(kind === 'error' && !row.code && !row.message){
    return { ok: false, error: 'empty_error' };
  }

  return { ok: true, row };
}

module.exports = {
  scrubText,
  validateEmail,
  sanitizeCode,
  sanitizeRoute,
  sanitizeMeta,
  sanitizeDiagnosticsRow,
  ALLOWED_KINDS,
  ALLOWED_CATEGORIES,
  ALLOWED_PLATFORMS,
  ALLOWED_META_KEYS,
};
