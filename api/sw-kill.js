/* © 2027 凱波工作室 Kaibo Studio
   Kill-switch Service Worker served at https://petcare-ai-gold.vercel.app/sw.js.
   Vercel hosts backend APIs only; any browser that previously installed the old
   Vercel SW gets this 200 OK script, which clears all Vercel caches, unregisters
   itself, and sends open tabs to https://percare.pages.dev/. */
'use strict';

const BODY = [
  "self.addEventListener('install', () => { self.skipWaiting(); });",
  "self.addEventListener('activate', (e) => {",
  "  e.waitUntil((async () => {",
  "    const keys = await caches.keys();",
  "    await Promise.all(keys.map((k) => caches.delete(k)));",
  "    await self.registration.unregister();",
  "    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });",
  "    for (const c of clients) {",
  "      try { c.navigate('https://percare.pages.dev/'); } catch (_) {}",
  "    }",
  "  })());",
  "});",
].join('\n') + '\n';

module.exports = function handler(req, res) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Service-Worker-Allowed', '/');
  res.end(BODY);
};
