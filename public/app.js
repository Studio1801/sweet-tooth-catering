import { seed } from './seed.js';
import { homePage, orderPage, sheet, sellable, specialRows, cleanCode, esc } from './render.js';
import { useGlyphs, haveGlyphs } from './sign.js';
import { openStatus, usd } from './rules.js';
import { readPublished, resolveMedia } from './demo-store.js';

const params = new URLSearchParams(location.search);
// Inside the editor's preview pane the site shows unpublished content sent by the editor, never the live copy.
const previewing = params.get('preview') === '1' && window.parent !== window;
const site = document.querySelector('#site');
const dialog = document.querySelector('#sheet');
const bar = document.querySelector('#bar');
const $ = (id) => document.getElementById(id);

let content = seed;
let route = { page: document.body.dataset.page, code: cleanCode(params.get('code')) };
let lookup = { code: '', state: 'idle', order: null };
let shop = sellable(content);

// ---------- Drawing ----------

async function draw() {
  if (route.page === 'home' && !haveGlyphs()) useGlyphs((await import('./glyphs.js')).default);
  const position = scrollY;
  site.innerHTML = route.page === 'home' ? homePage(content) : orderPage(content, lookup);
  settle();
  scrollTo({ top: position, behavior: 'instant' });
}

function settle() {
  shop = sellable(content);
  dialog.innerHTML = sheet(content);
  drawCart();
  tick();
  markJump();
  watchVideos();
}

function tick() {
  if ($('soon')) $('soon').innerHTML = specialRows(content);
  const line = $('open');
  if (!line) return;
  const status = openStatus(content);
  line.classList.toggle('yes', status.open);
  line.textContent = status.text;
}
setInterval(tick, 60000);

// Clips play silently while they're on screen.
let videoWatch;
function watchVideos() {
  videoWatch?.disconnect();
  const clips = site.querySelectorAll('.vd video');
  if (!clips.length) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { clips.forEach((clip) => { clip.controls = true; }); return; }
  videoWatch = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => { if (isIntersecting) target.play().catch(() => {}); else target.pause(); }), { threshold: .4 });
  clips.forEach((clip) => { clip.muted = true; videoWatch.observe(clip); });
}

// ---------- Menu shortcuts ----------

function markJump() {
  const links = [...site.querySelectorAll('.jump a')];
  if (!links.length) return;
  let current = links[0];
  for (const link of links) if ($(link.hash.slice(1))?.getBoundingClientRect().top < 150) current = link;
  links.forEach((link) => {
    const on = link === current;
    if (on === link.hasAttribute('aria-current')) return;
    if (on) { link.setAttribute('aria-current', 'true'); const row = link.parentElement; row.scrollTo({ left: link.offsetLeft - row.clientWidth / 2 + link.offsetWidth / 2 }); }
    else link.removeAttribute('aria-current');
  });
}
let queued = 0;
addEventListener('scroll', () => { queued ||= requestAnimationFrame(() => { queued = 0; markJump(); if (previewing) tellPart(); }); }, { passive: true });

// ---------- My order ----------

let cart = {};
try { cart = JSON.parse(localStorage.getItem('st-order')) || {}; } catch { cart = {}; }

const stepper = (id, name, count) => count
  ? '<div class="st on"><button type="button" data-n="' + esc(id) + '" data-d="-1" aria-label="Remove one ' + esc(name) + '">&minus;</button><span>' + count + '</span><button type="button" data-n="' + esc(id) + '" data-d="1" aria-label="Add one ' + esc(name) + '">+</button></div>'
  : '<div class="st"><button type="button" data-n="' + esc(id) + '" data-d="1" aria-label="Add ' + esc(name) + '">+</button></div>';

function drawCart() {
  const rows = Object.entries(cart).filter(([id, count]) => shop.has(id) && count > 0);
  const count = rows.reduce((sum, [, n]) => sum + n, 0);
  const total = rows.reduce((sum, [id, n]) => sum + n * shop.get(id).cents, 0);
  const any = count > 0;
  site.querySelectorAll('.slot').forEach((slot) => {
    const item = shop.get(slot.dataset.s);
    const now = String(item ? cart[slot.dataset.s] || 0 : 0);
    if (!item || slot.dataset.q === now) return;
    slot.dataset.q = now;
    slot.innerHTML = stepper(slot.dataset.s, item.name, Number(now));
    if (slot.dataset.word && now === '0') slot.querySelector('button').textContent = slot.dataset.word;
  });
  site.querySelectorAll('[data-count]').forEach((badge) => { badge.hidden = !any; badge.textContent = count; });
  bar.hidden = !any || previewing || route.page !== 'home';
  $('barn').textContent = count + (count === 1 ? ' item' : ' items');
  $('bart').textContent = usd(total);
  $('lines').innerHTML = rows.map(([id, n]) => '<li><span>' + esc(shop.get(id).name) + '</span>' + stepper(id, shop.get(id).name, n) + '<span>' + usd(n * shop.get(id).cents) + '</span></li>').join('');
  for (const id of ['lines', 'two', 'totrow', 'note']) $(id).hidden = !any;
  $('none').hidden = any;
  $('total').textContent = usd(total);
  const text = 'Hi Shakoor, I’d like to order:\n' + rows.map(([id, n]) => n + ' x ' + shop.get(id).name).join('\n') + '\n\nTotal before tax: ' + usd(total) + '\nMy name and pickup time: ';
  if ($('mail')) $('mail').href = 'mailto:' + content.business.email + '?subject=' + encodeURIComponent('Order from the website') + '&body=' + encodeURIComponent(text);
  $('copy').dataset.t = text;
}

function change(id, by) {
  cart[id] = Math.min(99, (cart[id] || 0) + by);
  if (cart[id] <= 0) delete cart[id];
  try { localStorage.setItem('st-order', JSON.stringify(cart)); } catch { /* the order stays in this tab */ }
  drawCart();
}

document.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-n]');
  if (button) {
    const { n, d } = button.dataset;
    const box = button.closest('#lines, .slot');
    change(n, Number(d));
    const again = [...box.querySelectorAll('button')].find((other) => other.dataset.n === n && other.dataset.d === d) || box.querySelector('button');
    (again || dialog.querySelector('[data-shut]')).focus({ preventScroll: true });
    return;
  }
  if (event.target.closest('[data-open]')) dialog.showModal();
  if (event.target === dialog || event.target.closest('[data-shut]')) dialog.close();
  if (event.target.closest('[data-to-menu]')) { dialog.close(); location.hash = '#menu'; }
  const copy = event.target.closest('#copy');
  if (copy) {
    try { await navigator.clipboard.writeText(copy.dataset.t); copy.textContent = 'Copied'; } catch { copy.textContent = 'Couldn’t copy'; }
    setTimeout(() => { copy.textContent = 'Copy it'; }, 1600);
  }
});

// ---------- Loading published content ----------

const stable = (value) => value && typeof value === 'object'
  ? Array.isArray(value) ? '[' + value.map(stable).join(',') + ']' : '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + stable(value[key])).join(',') + '}'
  : JSON.stringify(value);
const localCopy = async () => { const local = readPublished(); return local ? resolveMedia(local) : {}; };
let demo = true;

async function refresh() {
  let incoming = {};
  try {
    const response = await fetch('api/content', { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('No server');
    const result = await response.json();
    demo = result.editor === 'browser';
    incoming = demo ? { ...result.content, ...(await localCopy()) } : result.content;
  } catch { incoming = await localCopy(); } // no server: the site still works, with this browser's published copy if there is one
  const next = { ...seed, ...incoming };
  const changed = stable(next) !== stable(content);
  content = next;
  if (route.page !== 'home') return loadOrder();
  if (changed || next.events.length) await draw(); else settle();
  if (location.hash) document.querySelector(CSS.escape ? '#' + CSS.escape(location.hash.slice(1)) : location.hash)?.scrollIntoView({ behavior: 'instant' });
}

async function loadOrder() {
  const { code } = route;
  if (!code) { lookup = { code: '', state: 'idle', order: null }; return draw(); }
  lookup = { code, state: 'loading', order: null };
  draw();
  const local = (content.orders || []).find((entry) => entry.code === code) || null;
  let order = local, state = 'missing';
  if (!demo || !local) {
    try {
      const response = await fetch('api/order-status?code=' + code, { cache: 'no-store' });
      if (response.ok) order = (await response.json()).order;
      else if (response.status !== 404) state = 'error';
    } catch { if (!demo) state = 'error'; }
  }
  if (route.code !== code) return;
  lookup = { code, state: order ? 'found' : state, order };
  draw();
}

document.addEventListener('submit', (event) => {
  if (!event.target.matches('[data-code-form]')) return;
  event.preventDefault();
  const code = cleanCode(event.target.elements.code.value);
  if (!code) return;
  route = { page: 'order-status', code };
  if (!previewing) history.pushState(null, '', '?code=' + code);
  loadOrder();
});
addEventListener('popstate', () => { if (route.page === 'home') return; route.code = cleanCode(new URLSearchParams(location.search).get('code')); loadOrder(); });
addEventListener('pageshow', (event) => { if (event.persisted && !previewing) refresh(); });

// ---------- Preview pane: the editor sends unpublished content and says which part is being edited ----------

const parts = [['visit', '#visit'], ['about', '#about'], ['catering', '#catering'], ['menu', '#menu'], ['home', '#top']];
let part = 'home';
let focused = null;
let quietUntil = 0;
let landed = ''; // the drawn part last scrolled to, and when
let landedAt = 0;

function tellPart() {
  if (route.page !== 'home' || Date.now() < quietUntil) return;
  const bottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
  const now = bottom ? 'visit' : parts.find(([id, selector]) => id === 'home' || document.querySelector(selector)?.getBoundingClientRect().top < innerHeight * .45)[0];
  if (now === part) return;
  part = now;
  parent.postMessage({ type: 'st-preview-page', page: part }, location.origin);
}

function markFocus(scroll) {
  document.querySelectorAll('.preview-focus').forEach((element) => element.classList.remove('preview-focus'));
  if (!focused) return;
  let path = focused;
  if (path.startsWith('orders.')) path = path.replace(/^orders\.\d+/, 'order');
  // The closest drawn part: "menu.2.items.4.name" falls back to the item, then its section, then the menu.
  let target = null;
  while (path && !(target = site.querySelector('[data-e="' + CSS.escape(path) + '"]'))) path = path.includes('.') ? path.slice(0, path.lastIndexOf('.')) : '';
  if (!target) return;
  target.classList.add('preview-focus');
  // A redraw stops a scroll that's still running, and a part that was just added needs its first scroll.
  if (!scroll && path === landed && Date.now() - landedAt > 1000) return;
  if (scroll) landedAt = Date.now();
  landed = path;
  target.scrollIntoView({ block: target.getBoundingClientRect().height > innerHeight * .7 ? 'start' : 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}

const orderAt = (path) => /^orders\.(\d+)/.exec(path || '')?.[1];
function showOrder() {
  const order = (content.orders || []).find((entry) => entry.code === route.code) || null;
  lookup = { code: route.code, state: !route.code ? 'idle' : order ? 'found' : 'missing', order };
}

function startPreview() {
  document.documentElement.classList.add('is-preview');
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (!link) return;
    const address = new URL(link.href);
    if (address.origin !== location.origin || !/^https?:$/.test(address.protocol)) { if (/^https?:$/.test(address.protocol)) { link.target = '_blank'; link.rel = 'noopener'; } else event.preventDefault(); return; }
    if (link.getAttribute('href').startsWith('#')) return;
    event.preventDefault();
    if (/order-status/.test(address.pathname)) { route = { page: 'order-status', code: '' }; showOrder(); draw().then(() => scrollTo(0, 0)); }
    else if (/index|\/$/.test(address.pathname)) goTo(address.hash.slice(1) || 'top');
  }, true);
  const goTo = async (id) => {
    if (route.page !== 'home') { route = { page: 'home', code: '' }; await draw(); }
    if (id === 'top') scrollTo({ top: 0, behavior: 'instant' }); else $(id)?.scrollIntoView({ behavior: 'instant' });
    part = id === 'top' ? 'home' : id;
    quietUntil = Date.now() + 400; // the button just pressed stays lit even if the page can't scroll that far
  };
  addEventListener('message', async (event) => {
    if (event.origin !== location.origin || event.source !== parent || !event.data) return;
    const { type } = event.data;
    if (type === 'st-preview-content') {
      const next = { ...seed, ...(await resolveMedia(event.data.content)) };
      if (stable(next) === stable(content)) return;
      content = next;
      if (route.page !== 'home') showOrder();
      await draw();
      markFocus(false);
    }
    if (type === 'st-preview-focus') {
      focused = event.data.path;
      const index = orderAt(focused);
      if (index !== undefined && content.orders?.[index]) {
        const { code } = content.orders[index];
        if (route.page === 'home' || route.code !== code) { route = { page: 'order-status', code }; showOrder(); await draw(); scrollTo(0, 0); }
      } else if (focused && route.page !== 'home') { route = { page: 'home', code: '' }; await draw(); }
      markFocus(true);
    }
    if (type === 'st-preview-go') { focused = null; markFocus(false); goTo(event.data.part === 'home' ? 'top' : event.data.part); }
  });
  settle();
  parent.postMessage({ type: 'st-preview-ready', page: 'home' }, location.origin);
}

if (previewing) startPreview(); else refresh();
