// Draws the public pages from the content. Used by the build (for the first paint) and by app.js in the browser.
import { heroSign, squaresSign, menuSign } from './sign.js';
import { dayNames, weekdays, dateLabel, formatDate, timeLabel, spanLabel, openStatus, soonSpecials, localClock, usd } from './rules.js';
import { google } from './seed.js';

export const esc = (value = '') => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const tel = (phone) => 'tel:' + (phone.replace(/\D/g, '').length === 10 ? '+1' : '+') + phone.replace(/\D/g, '');
const lines = (text) => esc(text).trim().replace(/\n/g, '<br>');
const img = (photo, extra = '') => '<img' + extra + ' src="' + esc(photo.src) + '" alt="' + esc(photo.alt) + '">';
const palette = ['#f7a21b', '#7cc46a', '#cf2f24', '#ffd83d', '#f28fa0', '#a8591c'];
const frame = (photo, color, index) => '<div class="cut" style="--k:' + esc(color || palette[index % palette.length]) + '">' + img(photo, ' loading="lazy"') + '</div>';

const starPath = 'M6.1,13.5 5.3,18.2 5.6,19.1 6.3,19.8 7.9,19.9 12.0,17.8 16.1,19.9 17.3,20.0 18.2,19.4 18.7,18.4 17.9,13.5 21.3,10.2 21.6,8.6 20.3,7.3 15.6,6.6 13.4,2.2 12.5,1.6 11.4,1.7 10.4,2.5 8.4,6.6 3.8,7.2 2.6,8.3 2.4,9.1 2.7,10.2zM30.1,13.5 29.3,18.2 29.6,19.1 30.3,19.8 31.9,19.9 36.0,17.8 40.1,19.9 41.3,20.0 42.2,19.4 42.7,18.4 41.9,13.5 45.3,10.2 45.6,8.6 44.3,7.3 39.6,6.6 37.4,2.2 36.5,1.6 35.4,1.7 34.4,2.5 32.4,6.6 27.8,7.2 26.6,8.3 26.4,9.1 26.7,10.2zM54.1,13.5 53.3,18.2 53.7,19.2 54.3,19.8 55.9,19.9 60.0,17.8 64.1,19.9 65.3,20.0 66.2,19.4 66.7,18.4 65.9,13.5 69.3,10.2 69.5,8.4 68.3,7.3 63.6,6.6 61.4,2.2 60.5,1.6 59.4,1.7 58.4,2.5 56.4,6.6 51.8,7.2 50.6,8.3 50.4,9.1 50.7,10.2zM78.1,13.5 77.3,18.2 77.6,19.1 78.3,19.8 79.9,19.9 84.0,17.8 88.1,19.9 89.3,20.0 90.2,19.4 90.7,18.4 89.9,13.5 93.3,10.2 93.5,8.4 92.3,7.3 87.6,6.6 85.4,2.2 84.5,1.6 83.4,1.7 82.4,2.5 80.4,6.6 75.8,7.2 74.6,8.3 74.4,9.1 74.7,10.2zM102.1,13.5 101.3,18.2 101.6,19.1 102.3,19.8 103.9,19.9 108.0,17.8 112.1,19.9 113.3,20.0 114.2,19.4 114.7,18.4 113.9,13.5 117.3,10.2 117.5,8.4 116.3,7.3 111.6,6.6 109.4,2.2 108.5,1.6 107.4,1.7 106.4,2.5 104.4,6.6 99.8,7.2 98.6,8.3 98.4,9.1 98.7,10.2z';
const five = (rating) => '<svg class="stars" viewBox="0 0 120 22" role="img" aria-label="' + rating + ' out of 5 stars">' + (rating % 1 || rating < 5
  ? '<defs><clipPath id="s' + rating * 10 + '"><rect width="' + rating * 24 + '" height="22"/></clipPath></defs><path d="' + starPath + '" opacity=".25"/><path d="' + starPath + '" clip-path="url(#s' + rating * 10 + ')"/>'
  : '<path d="' + starPath + '"/>') + '</svg>';
const key = '<svg class="key" viewBox="0 0 24 24" role="img" aria-label="Signature"><path d="M6.1,13.5 5.3,18.2 5.6,19.1 6.3,19.8 7.9,19.9 12.0,17.8 16.1,19.9 17.3,20.0 18.2,19.4 18.7,18.4 17.9,13.5 21.3,10.2 21.6,8.6 20.3,7.3 15.6,6.6 13.4,2.2 12.5,1.6 11.4,1.7 10.4,2.5 8.4,6.6 3.8,7.2 2.6,8.3 2.4,9.1 2.7,10.2z"/></svg>';

// ---------- Menu ----------

export const fullName = (section, item) => section.suffix ? item.name + ' ' + section.suffix : item.name;

// Everything that can be added to an order right now: id -> { name, cents }.
export function sellable(content) {
  const found = new Map();
  for (const section of content.menu) for (const item of section.items) if (!item.soldOut && item.cents) found.set(item.id, { name: fullName(section, item), cents: item.cents });
  return found;
}

const itemRow = (section, s) => (item, i) => item.soldOut ? '' : '<li data-e="menu.' + s + '.items.' + i + '"><b>' + esc(item.name) + (item.star ? key : '') +
  (item.tag === 'hot' ? '<u class="hot">Hot</u>' : item.tag === 'veg' ? '<u><abbr title="Vegetarian">Veg</abbr></u>' : '') + '</b><i></i><span>' + (item.cents === null ? 'Ask us' : usd(item.cents)) + '</span>' +
  (item.cents ? '<div class="slot" data-s="' + esc(item.id) + '"></div>' : '<em></em>') + (item.note ? '<small>' + esc(item.note) + '</small>' : '') + '</li>';

// Sections marked "sub" are drawn as groups inside the section above them.
export function menuParts(content) {
  const parts = [];
  content.menu.forEach((section, index) => {
    if (section.sub && parts.length) parts.at(-1).groups.push({ section, index });
    else parts.push({ section, index, groups: [] });
  });
  return parts;
}

function menuList(content) {
  return menuParts(content).map(({ section, index, groups }, order) => {
    const own = section.items.map(itemRow(section, index)).join('');
    const columns = groups.length ? (own ? '<ul class="items">' + own + '</ul>' : '') + '<div class="items g">' + groups.map((group) => '<div data-e="menu.' + group.index + '"><h4>' + esc(group.section.title) + '</h4>' +
      (group.section.note ? '<p class="gn">' + esc(group.section.note) + '</p>' : '') + '<ul>' + group.section.items.map(itemRow(group.section, group.index)).join('') + '</ul></div>').join('') + '</div>' : '<ul class="items">' + own + '</ul>';
    return '<section id="menu-' + index + '" data-e="menu.' + index + '"><div class="hd"><div><h3>' + esc(section.title) + '</h3>' + (section.note ? '<p>' + esc(section.note) + '</p>' : '') + '</div>' +
      (section.photo ? '<figure data-e="menu.' + index + '.photo">' + frame(section.photo, section.color, order) + (section.caption ? '<figcaption>' + esc(section.caption) + '</figcaption>' : '') + '</figure>' : '') + '</div>' +
      '<div class="cols">' + columns + '</div></section>';
  }).join('');
}

// ---------- Home page ----------

const header = (content, home) => '<header class="w"><a class="logo" href="' + home + '#top"><img src="img/logo.webp" alt="Sweet Tooth"></a><nav aria-label="Main"><a href="' + home + '#menu">Menu</a><a href="' + home + '#cakes">Cakes</a>' +
  '<a href="' + home + '#catering">Catering</a><a href="' + home + '#about">About</a></nav>' + (home ? '<a class="btn t" href="' + esc(tel(content.business.phone)) + '">Call us</a>' :
  '<button class="btn t" type="button" data-open aria-haspopup="dialog">My order<b data-count hidden></b></button>') + '</header>';

function reviews(content) {
  if (!content.siteReviews.length) return '<div class="rv plain" aria-hidden="true"></div>';
  const colors = ['var(--red)', 'var(--teal)', '#d9820b'];
  return '<section class="rv" id="reviews" aria-label="Reviews" data-e="siteReviews"><div class="w"><div class="rg">' +
    '<div class="sum"><div class="top"><div class="n">' + google.rating + '</div><p>' + five(google.rating) + google.count + ' reviews<br>on Google</p></div><ul aria-label="Reviews by star rating">' +
    [5, 4, 3, 2, 1].map((n) => '<li><span>' + n + '</span><i style="--v:' + (google.breakdown[n] / google.count * 100).toFixed(1) + '%"></i><span>' + google.breakdown[n] + '</span></li>').join('') + '</ul></div>' +
    content.siteReviews.map((review, index) => '<blockquote class="rc"><div class="who"><div class="av" style="--c:' + colors[index % 3] + '" aria-hidden="true">' + esc([...review.author][0] || '') + '</div><div><b>' + esc(review.author) + '</b><span>Google review' + (review.when ? ', ' + esc(review.when) : '') + '</span></div></div>' +
      five(review.rating) + '<p>' + esc(review.text) + '</p></blockquote>').join('') +
    '</div><p class="all"><a href="' + esc(content.business.maps) + '">Read them all on Google</a></p></div></section>';
}

function squares(content) {
  const shop = sellable(content);
  if (!content.squares.cards.length) return '';
  const first = content.menu.findIndex((section) => section.items.some((item) => item.id === content.squares.cards[0].item));
  let anchor = first;
  while (anchor > 0 && content.menu[anchor].sub) anchor--;
  return '<section class="sq" id="squares-top" data-e="squares"><div class="w"><h2><span>' + esc(content.squares.title) + '</span>' + squaresSign(content.squares.title) + '</h2><p>' + esc(content.squares.text) +
    ' <a class="nb" href="#menu-' + Math.max(0, anchor) + '">See them all</a></p><ul>' + content.squares.cards.map((card, index) => {
      const item = shop.get(card.item);
      return '<li data-e="squares.cards.' + index + '">' + (card.photo ? frame(card.photo, card.color, index) : '') + '<h3>' + esc(card.name) + '</h3><p>' + esc(card.text) + '</p>' +
        (item ? '<div class="slot" data-s="' + esc(card.item) + '" data-word="Add for ' + usd(item.cents) + '"></div>' : card.item ? '<div class="out">Sold out</div>' : '') + '</li>';
    }).join('') + '</ul></div></section>';
}

const videos = (content) => content.reels.length ? '<section class="vd" id="videos" data-e="reels"><div class="w"><h2 data-e="reelsTitle">' + esc(content.reelsTitle) + '</h2></div><div class="row" tabindex="0" role="group" aria-label="Videos">' +
  content.reels.map((reel, index) => '<figure data-e="reels.' + index + '"><video src="' + esc(reel.video) + '"' + (reel.poster ? ' poster="' + esc(reel.poster) + '"' : '') + ' muted loop playsinline preload="metadata"></video>' +
    (reel.title ? '<figcaption>' + esc(reel.title) + '</figcaption>' : '') + '</figure>').join('') + '</div></section>' : '';

function board(content) {
  return '<section class="board" id="menu" data-e="menu"><div class="w"><h2 data-e="menuTitle"><span>' + esc(content.menuTitle) + '</span>' + menuSign(content.menuTitle) + '</h2><p class="sub" data-e="menuIntro">' + esc(content.menuIntro) + ' ' +
    (content.menu.some((section) => section.items.some((item) => item.star)) ? key + ' means it’s a signature.' : '') + '</p></div>' +
    '<nav class="jump" aria-label="Menu sections"><div class="w">' + content.menu.map((section, index) => section.jump && !(section.sub && index) ? '<a href="#menu-' + index + '">' + esc(section.jump) + '</a>' : '').join('') + '</div></nav>' +
    '<div class="w" id="list">' + menuList(content) + '</div></section>';
}

const cakes = (content) => '<section class="ck" id="cakes" data-e="cakes"><div class="w hd"><h2>' + esc(content.cakes.title) + '</h2><p>' + esc(content.cakes.text) + ' <a href="' + tel(content.business.phone) + '">' + esc(content.business.phone) + '</a></p></div>' +
  (content.cakes.photos.length ? '<div class="row" tabindex="0" role="group" aria-label="Photos of custom cakes">' + content.cakes.photos.map((photo, index) => img(photo, ' data-e="cakes.photos.' + index + '"')).join('') + '</div>' : '') + '</section>';

const catering = (content) => '<section class="ct" id="catering" data-e="catering"><div class="w' + (content.catering.photos.length ? '' : ' solo') + '"><div><h2>' + esc(content.catering.title) + '</h2><p>' + lines(content.catering.text) + '</p>' +
  '<a class="btn" href="' + tel(content.business.phone) + '">' + esc(content.catering.button) + '</a><p class="had">Already have an order with us? <a href="order-status.html">Check on it</a></p></div>' +
  (content.catering.photos.length ? '<div class="ph' + (content.catering.photos.length === 1 ? ' one' : '') + '">' + content.catering.photos.map((photo, index) => img(photo, ' loading="lazy" data-e="catering.photos.' + index + '"')).join('') + '</div>' : '') + '</div></section>';

function events(content, now) {
  const { date } = localClock(now);
  const coming = content.events.map((event, index) => ({ ...event, index })).filter((event) => event.date >= date).sort((a, b) => a.date.localeCompare(b.date));
  if (!coming.length) return '';
  return '<section class="ev" id="events" data-e="events"><div class="w"><h2 data-e="eventsTitle">' + esc(content.eventsTitle) + '</h2><ul>' + coming.map((event) => '<li data-e="events.' + event.index + '"><time datetime="' + event.date + '">' + dateLabel(event.date) + '</time>' +
    '<div><h3>' + esc(event.name) + '</h3>' + (event.time || event.place ? '<p class="at">' + esc([event.time, event.place].filter(Boolean).join(', ')) + '</p>' : '') + (event.text ? '<p>' + lines(event.text) + '</p>' : '') +
    (event.link ? '<p><a href="' + esc(event.link) + '" target="_blank" rel="noopener">More details</a></p>' : '') + '</div></li>').join('') + '</ul></div></section>';
}

const story = ({ story: s }) => '<section class="ab" id="about" data-e="story"><div class="w' + (s.photo ? '' : ' solo') + '">' + (s.photo ? img(s.photo, ' loading="lazy" data-e="story.photo"') : '') +
  '<div><h2>' + esc(s.title) + '</h2><p>' + esc(s.text).split(/\n{2,}/).join('</p><p>').replace(/\n/g, '<br>') + '</p>' + (s.names.trim() ? '<p class="names" data-e="story.names">' + lines(s.names) + '</p>' : '') + (s.closing ? '<p>' + esc(s.closing) + '</p>' : '') + '</div></div></section>';

export const specialRows = (content, now = new Date()) => soonSpecials(content, now).map(([date, hours]) => '<dt>' + dateLabel(date) + '</dt><dd>' + (hours ? spanLabel(hours) : 'Closed') + '</dd>').join('');

function footer(content, now, stamp) {
  const { business } = content;
  const rows = weekdays.filter((day) => content.hours[day]).map((day) => '<dt>' + dayNames[day] + '</dt><dd>' + spanLabel(content.hours[day]) + '</dd>').join('');
  return '<footer class="w" id="visit"><div class="g"><div data-e="hours"><h2>Hours</h2><dl>' + rows + '</dl>' + '<dl class="sp" id="soon" data-e="exceptions">' + (stamp ? specialRows(content, now) : '') + '</dl>' + '</div>' +
    '<div data-e="business"><h2>Where</h2><p>' + esc(business.street) + '<br>' + esc(business.city) + '<br><a href="' + esc(business.maps) + '">Get directions</a></p></div>' +
    '<div><h2>Say hi</h2><p><a href="' + tel(business.phone) + '">' + esc(business.phone) + '</a>' + (business.email ? '<br><a href="mailto:' + esc(business.email) + '">' + esc(business.email) + '</a>' : '') +
    (business.instagram ? '<br><a href="' + esc(business.instagram) + '">Instagram</a>' : '') + '</p></div></div>' +
    '<p class="end"><span>Design draft for The Sweet Tooth &amp; Catering. Not the live website.</span> <a href="dashboard.html">Owner</a></p></footer>';
}

const plain = ({ top, line1, line2, bottom }) => [top, line1, line2, bottom].filter(Boolean).join(' ');

// "stamp" is false in the build: anything that depends on today's date is filled in by the browser.
export function homePage(content, { now = new Date(), stamp = true } = {}) {
  const { business } = content;
  const status = stamp ? openStatus(content, now) : { open: false, text: '' };
  return header(content, '') + '<main>' +
    '<section class="hero w" data-e="hero"><h1><span>' + esc(plain(content.hero)) + '</span>' + heroSign(content.hero) + '</h1>' +
    '<div class="go"><a class="btn" href="' + tel(business.phone) + '">Call ' + esc(business.phone) + '</a><a class="btn t" href="#menu">See the menu</a></div>' +
    '<p>' + esc(business.street) + (business.area ? ', ' + esc(business.area) : '') + '<span class="open' + (status.open ? ' yes' : '') + '" id="open">' + (status.text || '&nbsp;') + '</span></p></section>' +
    reviews(content) + squares(content) + board(content) + videos(content) + cakes(content) + catering(content) + (stamp ? events(content, now) : '') + story(content) + '</main>' + footer(content, now, stamp);
}

export function sheet(content) {
  const { business } = content;
  return '<div class="hd"><h2 id="sheeth">My order</h2><button class="x" type="button" data-shut aria-label="Close order">&times;</button></div>' +
    '<div class="empty" id="none"><p>Nothing yet.</p><button class="btn t" type="button" data-to-menu>See the menu</button></div><ul id="lines"></ul>' +
    '<div class="ft"><div class="tot" id="totrow"><span>Total</span><span id="total"></span></div><p id="note">Before tax. We don’t get this order until you call or email it to us.</p>' +
    '<a class="btn" href="' + tel(business.phone) + '">Call ' + esc(business.phone) + '</a><div class="two" id="two">' + (business.email ? '<a class="btn t" id="mail" href="mailto:' + esc(business.email) + '">Email it</a>' : '') + '<button class="btn t" type="button" id="copy">Copy it</button></div></div>';
}

// ---------- A client's private catering order ----------

export const cleanCode = (value) => String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
const showCode = (code) => code.length === 8 ? code.slice(0, 4) + '-' + code.slice(4) : code;
export const statusSteps = (fulfilment) => [['received', 'Order received'], ['confirmed', 'Confirmed'], ['baking', 'In the kitchen'],
  ['ready', fulfilment === 'delivery' ? 'Out for delivery' : 'Ready for pickup'], ['done', fulfilment === 'delivery' ? 'Delivered' : 'Picked up']];

// state: idle | loading | found | missing | error
export function orderPage(content, { code = '', state = 'idle', order = null } = {}) {
  const { business } = content;
  const phone = '<a href="' + tel(business.phone) + '">' + esc(business.phone) + '</a>';
  const form = (value) => '<form class="code" data-code-form action="order-status.html"><label for="code">Order code</label><div><input id="code" name="code" value="' + esc(value) + '" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="14" required><button class="btn" type="submit">Check order</button></div></form>';
  const wrap = (inner) => header(content, 'index.html') + '<main class="os w">' + inner + '</main>' + footer(content, new Date(), true);
  if (state === 'loading') return wrap('<div class="ticket"><p role="status">Looking up order ' + esc(showCode(code)) + '…</p></div>');
  if (state !== 'found' || !order) return wrap('<div class="ticket"><h1>' + (state === 'missing' ? 'We couldn’t find that order.' : state === 'error' ? 'Your order didn’t load.' : 'Check on your order') + '</h1><p>' +
    (state === 'missing' ? 'Check the code against your link, or call us at ' + phone + '.' : state === 'error' ? 'Please try again in a moment, or call us at ' + phone + '.' : 'Type the code from the link we sent you.') + '</p>' + form(showCode(code)) + '</div>');
  const steps = statusSteps(order.fulfilment);
  const at = steps.findIndex(([id]) => id === order.status);
  const total = order.items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  const updated = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }).format(new Date(order.updated));
  return wrap('<div class="ticket"><div data-e="order"><p class="for">Order ' + esc(showCode(order.code)) + (order.client ? ' for ' + esc(order.client) : '') + '</p><h1>' + esc(order.event || 'Catering order') + '</h1>' +
    '<p class="when"><strong>' + (order.date ? formatDate(order.date, { weekday: 'long', month: 'long', day: 'numeric' }) : 'Date to be set') + (order.time ? ' at ' + timeLabel(order.time) : '') + '</strong><br>' +
    (order.fulfilment === 'delivery' ? 'Delivery' + (order.place ? ' to ' + esc(order.place) : '') : 'Pickup at ' + esc(business.street)) + '</p></div>' +
    '<ol class="track" data-e="order.status" aria-label="Order progress">' + steps.map(([, label], index) => '<li class="' + (index < at ? 'did' : index === at ? 'now' : '') + '"' + (index === at ? ' aria-current="step"' : '') + '>' + label + '</li>').join('') + '</ol>' +
    '<div class="two"><section data-e="order.note"><h2>From Sweet Tooth</h2><p>' + (order.note ? lines(order.note) : 'We’ll post updates here as your order moves along.') + '</p><p class="up">Updated ' + esc(updated) + '</p></section>' +
    '<section data-e="order.items"><h2>What’s coming</h2>' + (order.items.length ? '<ul>' + order.items.map((item, index) => '<li data-e="order.items.' + index + '"><b>' + esc(item.qty) + '</b><span>' + esc(item.name) + '</span></li>').join('') + '</ul><p class="sum2"><span>Total</span><b>' + total + ' item' + (total === 1 ? '' : 's') + '</b></p>' : '<p>We’re still putting the list together.</p>') + '</section></div>' +
    '<p class="help">Questions or changes? Call ' + phone + (business.email ? ' or email <a href="mailto:' + esc(business.email) + '">' + esc(business.email) + '</a>' : '') + ' and mention order ' + esc(showCode(order.code)) + '.</p></div>');
}
