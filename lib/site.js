// Editable site content for the /dashboard editor.
// Saved as one JSON file in Vercel Blob (or under .st-data locally) and merged over the seed defaults.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { seed, editable } from '../public/seed.js';
import { validDate, validTime } from '../public/rules.js';
import * as storage from './storage.js';

const cloud = Boolean(process.env.VERCEL);
const blobToken = process.env.BLOB_READ_WRITE_TOKEN || '';
// Where the editor publishes. 'browser' (the default on Vercel) keeps everything in the visitor's own browser for demos;
// 'blob' uses Vercel Blob; 'local' uses .st-data when running on a computer.
const storageMode = process.env.SITE_STORAGE || (cloud ? 'browser' : 'local');
export const backend = storageMode === 'blob' && blobToken ? 'blob' : storageMode === 'local' && !cloud ? 'local' : null;
// Blob files are public to anyone with the address, and this one holds client orders, so its name can't be guessed.
const contentPath = 'site/' + createHash('sha256').update('st-content:' + blobToken).digest('hex').slice(0, 40) + '.json';
const mediaFolder = resolve(process.env.ST_DATA_DIR || '.st-data', 'media');

let cached = null; // { value, at, ok }
export let storageProblem = '';

async function blob() { return import('@vercel/blob'); }

// Public pages read through the storage CDN and keep the result for a minute; the editor reads fresh.
// If storage can't be reached, the built-in defaults are used so the site and editor still load.
export async function loadSite({ fresh = false } = {}) {
  if (!fresh && cached && Date.now() - cached.at < 60000) return cached.value;
  let saved = null;
  try {
    if (backend === 'blob') {
      const { get } = await blob();
      try {
        const result = await get(contentPath, fresh ? { access: 'public', useCache: false } : { access: 'public' });
        if (result?.statusCode === 200) saved = JSON.parse(await new Response(result.stream).text());
      } catch (error) {
        if (!/not.?found/i.test(error.name + ' ' + error.message)) throw error;
      }
    } else if (backend === 'local') saved = await storage.get('site-content');
    storageProblem = '';
  } catch (error) {
    console.error('Site content unavailable:', error.message);
    storageProblem = error.message || 'Storage is unavailable.';
    if (cached?.ok) return cached.value;
    return merge(null);
  }
  const value = merge(saved);
  cached = { value, at: Date.now(), ok: true };
  return value;
}

export async function saveSite(input) {
  const clean = validateSite(input);
  if (backend === 'blob') {
    const { put } = await blob();
    await put(contentPath, JSON.stringify(clean), {
      access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', cacheControlMaxAge: 60
    });
  } else if (backend === 'local') await storage.put('site-content', clean);
  else throw new Error('Storage is not set up yet.');
  const value = merge(clean);
  cached = { value, at: Date.now(), ok: true };
  storageProblem = '';
  return value;
}

// The public site never receives the order list; a client looks up one order by its code.
export function publicContent(content) {
  const { orders, ...rest } = content;
  return rest;
}

export async function findOrder(code) {
  if (typeof code !== 'string' || !/^[A-Z0-9]{6,12}$/.test(code)) return null;
  const content = await loadSite();
  return (content.orders || []).find((entry) => entry.code === code) || null;
}

function merge(saved) {
  const value = { ...seed };
  if (saved && typeof saved === 'object') for (const key of editable) if (saved[key] !== undefined) value[key] = saved[key];
  return value;
}

// Uploaded media: Blob client uploads in the cloud, files under .st-data when running locally.
export const mediaTypes = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime', 'video/webm'];

export async function uploadToken(request, body) {
  const { handleUpload } = await import('@vercel/blob/client');
  return handleUpload({
    body, request,
    onBeforeGenerateToken: async (pathname) => {
      if (!/^media\/[a-z0-9-]{1,60}\.(jpe?g|png|webp|mp4|mov|webm)$/i.test(pathname)) throw new Error('That file name is not allowed.');
      return { allowedContentTypes: mediaTypes, maximumSizeInBytes: 200 * 1024 * 1024, addRandomSuffix: true };
    }
  });
}

export async function saveLocalMedia(mime, base64) {
  if (cloud) throw new Error('Local uploads are only for development.');
  const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' }[mime];
  if (!extension || typeof base64 !== 'string') throw new Error('Choose a photo or video file.');
  const name = crypto.randomUUID() + '.' + extension;
  await mkdir(mediaFolder, { recursive: true });
  await writeFile(join(mediaFolder, name), Buffer.from(base64, 'base64'));
  return 'api/media?f=' + name;
}

export async function readLocalMedia(name) {
  if (cloud || !/^[a-f0-9-]{36}\.(jpg|png|webp|mp4|mov|webm)$/.test(name)) return null;
  try {
    const bytes = await readFile(join(mediaFolder, name));
    const type = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' }[name.split('.').pop()];
    return { bytes, type };
  } catch { return null; }
}

// Validation: keep the shapes the site expects, trim text, and only allow media we host.
const fail = (message) => { throw new Error(message); };

function text(value, max, label, required = false) {
  const clean = typeof value === 'string' ? value.replace(/\r\n/g, '\n').trim() : '';
  if (required && !clean) fail(label + ' cannot be empty.');
  if (clean.length > max) fail(label + ' is too long. Keep it under ' + max + ' characters.');
  return clean;
}

function media(value, label) {
  const src = typeof value === 'string' ? value.trim() : '';
  const ok = /^img\/[a-z0-9-]+\.(webp|jpg|png)$/.test(src) ||
    /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/[\w./%-]+$/i.test(src) ||
    (!cloud && /^api\/media\?f=[a-f0-9-]{36}\.\w{3,4}$/.test(src));
  if (!ok) fail(label + ' needs to be uploaded again.');
  return src;
}

function photo(value, label, optional = false) {
  if (optional && (!value || !value.src)) return null;
  if (!value || typeof value !== 'object') fail(label + ' is missing.');
  return { src: media(value.src, label), alt: text(value.alt, 200, label + ' description') || label };
}

function url(value, label) {
  const clean = text(value, 500, label, true);
  if (!/^https:\/\/[^\s"'<>]+$/.test(clean)) fail(label + ' must be a full link starting with https://');
  return clean;
}

function list(value, max, label) {
  if (!Array.isArray(value)) fail(label + ' is missing.');
  if (value.length > max) fail('Keep ' + label.toLowerCase() + ' to ' + max + ' or fewer.');
  return value;
}

function span(value, label) {
  if (value === null) return null;
  if (!Array.isArray(value) || value.length !== 2 || !value.every((time) => typeof time === 'string' && validTime(time))) fail('Check the times for ' + label + '.');
  if (value[0] >= value[1]) fail('For ' + label + ', closing time must be after opening time.');
  return value;
}

function email(value) {
  const clean = text(value, 120, 'Email address');
  if (clean && !/^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(clean)) fail('Check the email address.');
  return clean;
}

// A catering order. The code is the private part of the client's link.
export const orderStatuses = ['received', 'confirmed', 'baking', 'ready', 'done'];
export function order(value, index = 0) {
  const label = 'Order ' + (index + 1);
  const code = typeof value?.code === 'string' ? value.code : '';
  if (!/^[A-Z0-9]{6,12}$/.test(code)) fail(label + ' has a broken link code. Remove it and add it again.');
  const event = text(value.event, 100, label + ' name', true);
  if (!validDate(value.date)) fail('Add a date for ' + event + '.');
  if (value.time && !validTime(value.time)) fail('Check the time for ' + event + '.');
  if (!orderStatuses.includes(value.status)) fail('Choose a status for ' + event + '.');
  return {
    code, event, client: text(value.client, 100, event + ' client name'), date: value.date, time: value.time || '',
    fulfilment: value.fulfilment === 'delivery' ? 'delivery' : 'pickup', place: text(value.place, 200, event + ' address'),
    status: value.status, note: text(value.note, 800, event + ' message'),
    updated: typeof value.updated === 'string' && !Number.isNaN(Date.parse(value.updated)) ? value.updated : new Date().toISOString(),
    items: list(value.items || [], 60, 'Items in ' + event).map((item) => {
      const qty = item?.qty;
      if (!Number.isInteger(qty) || qty < 1 || qty > 10000) fail('Check the quantities in ' + event + '.');
      return { qty, name: text(item?.name, 100, 'An item in ' + event, true) };
    })
  };
}

const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const color = (value) => /^#[0-9a-f]{6}$/i.test(value || '') ? value : '';
const itemId = (value) => /^[a-z0-9-]{1,80}$/.test(value || '') ? value : '';

export function validateSite(input) {
  if (!input || typeof input !== 'object') fail('Nothing to save.');
  const hours = list(input.hours, 7, 'Opening hours');
  if (hours.length !== 7) fail('Review the weekly opening hours.');
  const exceptions = Object.entries(input.exceptions && typeof input.exceptions === 'object' ? input.exceptions : {});
  if (exceptions.length > 60) fail('Keep special dates to 60 or fewer.');
  const { hero = {}, squares = {}, cakes = {}, story = {}, catering = {}, business = {} } = input;
  const seen = new Set();
  return {
    hero: {
      top: text(hero.top, 28, 'Small line above the headline'), line1: text(hero.line1, 20, 'Big line 1', true),
      line2: text(hero.line2, 20, 'Big line 2', true), bottom: text(hero.bottom, 28, 'Small line under the headline')
    },
    squares: {
      title: text(squares.title, 26, 'Cheesecake heading', true), text: text(squares.text, 300, 'Cheesecake text'),
      cards: list(squares.cards, 12, 'Cheesecakes').map((card, index) => ({
        name: text(card?.name, 60, 'Cheesecake ' + (index + 1) + ' name', true), text: text(card?.text, 160, 'Cheesecake ' + (index + 1) + ' text'),
        item: itemId(card?.item), color: color(card?.color), photo: photo(card?.photo, card?.name || 'Cheesecake ' + (index + 1), true)
      }))
    },
    cakes: { title: text(cakes.title, 80, 'Cakes heading', true), text: text(cakes.text, 400, 'Cakes text'),
      photos: list(cakes.photos, 12, 'Cake photos').map((item, index) => photo(item, 'Cake photo ' + (index + 1))) },
    reelsTitle: text(input.reelsTitle, 80, 'Video section heading', true),
    reels: list(input.reels, 12, 'Videos').map((reel, index) => ({
      title: text(reel?.title, 80, 'Video ' + (index + 1) + ' caption'), video: media(reel?.video, 'Video ' + (index + 1)),
      poster: reel?.poster ? media(reel.poster, 'Video ' + (index + 1) + ' cover') : ''
    })),
    menuTitle: text(input.menuTitle, 14, 'Menu heading', true),
    menuIntro: text(input.menuIntro, 300, 'Line under the menu heading'),
    menu: list(input.menu, 30, 'Menu sections').map((section, index) => ({
      title: text(section?.title, 60, 'Menu section ' + (index + 1) + ' name', true),
      jump: text(section?.jump, 30, 'Menu section shortcut'), note: text(section?.note, 200, 'Menu section note'),
      sub: section?.sub === true && index > 0, suffix: text(section?.suffix, 40, 'Words added in an order'),
      photo: photo(section?.photo, section?.title || 'Menu photo', true), caption: text(section?.caption, 60, 'Photo caption'), color: color(section?.color),
      items: list(section?.items, 80, 'Items in ' + (section?.title || 'a menu section')).map((item) => {
        const name = text(item?.name, 90, 'Menu item name', true);
        const cents = item?.cents;
        if (cents !== null && (!Number.isInteger(cents) || cents < 0 || cents > 100000)) fail('Check the price for ' + name + '.');
        const id = itemId(item?.id);
        if (!id || seen.has(id)) fail('Remove ' + name + ' and add it again.');
        seen.add(id);
        return { id, name, cents, note: text(item?.note, 300, name + ' description'), tag: ['veg', 'hot'].includes(item?.tag) ? item.tag : '', star: item?.star === true, soldOut: item?.soldOut === true };
      })
    })),
    story: { title: text(story.title, 80, 'Our story heading', true), text: text(story.text, 3000, 'Our story text'), names: text(story.names, 400, 'Names'),
      closing: text(story.closing, 300, 'Line after the names'), photo: photo(story.photo, 'Our story photo', true) },
    eventsTitle: text(input.eventsTitle, 80, 'Events heading', true),
    events: list(input.events, 30, 'Events').map((event, index) => {
      const name = text(event?.name, 100, 'Event ' + (index + 1) + ' name', true);
      if (!validDate(event?.date)) fail('Add a date for ' + name + '.');
      const link = text(event?.link, 500, name + ' link');
      if (link && !/^https:\/\/[^\s"'<>]+$/.test(link)) fail('The link for ' + name + ' must start with https://');
      return { name, date: event.date, time: text(event?.time, 60, name + ' time'), place: text(event?.place, 120, name + ' place'), text: text(event?.text, 600, name + ' description'), link };
    }),
    catering: { title: text(catering.title, 80, 'Catering heading', true), text: text(catering.text, 600, 'Catering text'), button: text(catering.button, 40, 'Catering button', true),
      photos: list(catering.photos, 4, 'Catering photos').map((item, index) => photo(item, 'Catering photo ' + (index + 1))) },
    orders: list(input.orders, 200, 'Catering orders').map(order),
    siteReviews: list(input.siteReviews, 6, 'Reviews on the website').map((review) => ({
      author: text(review?.author, 100, 'Reviewer name', true), when: text(review?.when, 40, 'Review date'),
      rating: Math.min(5, Math.max(1, Math.round(Number(review?.rating)) || 5)), text: text(review?.text, 1200, 'Review')
    })),
    hours: hours.map((value, index) => span(value, days[index])),
    exceptions: Object.fromEntries(exceptions.map(([date, value]) => {
      if (!validDate(date)) fail('Check the special hours dates.');
      return [date, span(value, date)];
    })),
    business: {
      street: text(business.street, 120, 'Street address', true), area: text(business.area, 60, 'Neighborhood'), city: text(business.city, 120, 'City line', true),
      phone: text(business.phone, 30, 'Phone number', true), email: email(business.email),
      instagram: business.instagram?.trim() ? url(business.instagram, 'Instagram link') : '', maps: url(business.maps, 'Google Maps link')
    }
  };
}
