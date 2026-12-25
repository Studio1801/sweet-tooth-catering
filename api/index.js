import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import * as storage from '../lib/storage.js';
import * as site from '../lib/site.js';
import { loadReviews } from '../lib/reviews.js';

const cloud = Boolean(process.env.VERCEL);
const password = process.env.OWNER_PASSWORD || '';
// Without SESSION_SECRET, sessions are signed with a key derived from the Blob token, which only the server holds.
const sessionSecret = process.env.SESSION_SECRET || createHash('sha256').update('st-session:' + (process.env.BLOB_READ_WRITE_TOKEN || password)).digest('hex');
// The demo editor only ever changes the visitor's own browser, so it's open. Publishing for everyone needs OWNER_PASSWORD.
const openEditor = !password && site.backend !== 'blob';

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store', ...headers }
  });
}

const fault = (error, status = 400) => json({ error }, status);
const digest = (value) => createHash('sha256').update(value).digest();
const equal = (a, b) => timingSafeEqual(digest(a), digest(b));
const signature = (value) => createHmac('sha256', sessionSecret).update(value + '.' + password).digest('base64url');
const cookie = (value, seconds) => 'st_owner=' + value + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + seconds + (cloud ? '; Secure' : '');

function signedIn(request) {
  if (!password) return false;
  const value = request.headers.get('cookie')?.match(/(?:^|;\s*)st_owner=([^;]+)/)?.[1];
  const [expires, signed] = (value || '').split('.');
  return /^\d{13}$/.test(expires) && Number(expires) > Date.now() && equal(signed || '', signature(expires));
}

async function body(request, max) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new Error('Submit a JSON request.');
  if (Number(request.headers.get('content-length')) > max) throw new Error('That request is too large.');
  const text = await request.text();
  if (Buffer.byteLength(text) > max) throw new Error('That request is too large.');
  return JSON.parse(text);
}

function fingerprint(request) {
  const ip = request.headers.get('x-vercel-forwarded-for') || request.headers.get('x-forwarded-for') || 'local';
  return digest(ip.split(',')[0].trim()).toString('hex').slice(0, 32);
}

const actions = { content: 'GET', 'order-status': 'GET', session: 'GET', media: 'GET', login: 'POST', logout: 'POST',
  site: 'GET', reviews: 'GET', save: 'POST', 'blob-upload': 'POST', 'media-upload': 'POST' };

async function respond(action, request, url) {
  if (action === 'content') {
    const content = site.publicContent(await site.loadSite());
    // No server storage: the editor publishes in the browser, so pages add the browser's copy on top of these defaults.
    if (!site.backend) return json({ content, editor: 'browser' });
    // Shared caches keep this for a minute, so storage is read rarely however busy the site gets.
    return json({ content }, 200, site.storageProblem ? {} : { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=600' });
  }
  if (action === 'order-status') {
    const order = await site.findOrder((url.searchParams.get('code') || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
    return order ? json({ order }) : fault('We couldn’t find an order with that code.', 404);
  }
  if (action === 'session') return json({ enabled: Boolean(password) || openEditor, open: openEditor, signedIn: openEditor || signedIn(request) });
  if (action === 'media') {
    const file = await site.readLocalMedia(url.searchParams.get('f') || '');
    return file ? new Response(file.bytes, { headers: { 'Content-Type': file.type, 'Cache-Control': 'private, max-age=60' } }) : fault('File not found.', 404);
  }
  if (action === 'login') {
    if (!password) return fault('Owner access is awaiting setup.', 503);
    if (!storage.limit('login:' + fingerprint(request), 600, 8)) return fault('Too many attempts. Try again in 10 minutes.', 429);
    const input = await body(request, 2048);
    if (typeof input.password !== 'string' || !equal(input.password, password)) return fault('That password did not match.', 401);
    const lifetime = 8 * 60 * 60;
    const expires = String(Date.now() + lifetime * 1000);
    return json({ ok: true }, 200, { 'Set-Cookie': cookie(expires + '.' + signature(expires), lifetime) });
  }
  if (!openEditor && !signedIn(request)) return fault('Sign in to use the editor.', 401);
  if (action === 'logout') return json({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
  if (action === 'site') return json({ content: await site.loadSite({ fresh: true }), backend: site.backend, problem: site.storageProblem });
  if (action === 'reviews') return json(await loadReviews({ fresh: url.searchParams.get('fresh') === '1' }));
  if (action === 'save') return json({ content: await site.saveSite((await body(request, 600000)).content) });
  if (action === 'blob-upload') {
    if (site.backend !== 'blob') return fault('Uploads go through the local server in development.', 409);
    return json(await site.uploadToken(request, await body(request, 20000)));
  }
  const { mime, base64 } = await body(request, 60 * 1024 * 1024);
  return json({ src: await site.saveLocalMedia(mime, base64) }, 201);
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname.split('/').at(-1);
    const action = path === 'index' ? url.searchParams.get('action') : path;
    if (!Object.hasOwn(actions, action)) return fault('Page not found.', 404);
    if (request.method !== actions[action]) return fault('Method not allowed.', 405);
    if (request.method === 'POST' && (request.headers.get('sec-fetch-site') === 'cross-site' ||
      (request.headers.has('origin') && request.headers.get('origin') !== url.origin))) return fault('Open the website directly and try again.', 403);
    try { return await respond(action, request, url); }
    catch (error) {
      if (error instanceof SyntaxError) return fault('The request could not be read.');
      if (error.name === 'TimeoutError' || error instanceof TypeError) return fault('The website’s storage is unavailable right now. Please try again.', 503);
      return fault(error.message);
    }
  }
};
