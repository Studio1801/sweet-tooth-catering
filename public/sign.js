// The painted lettering: each line is stretched between two curves, with a block shade and a clean strip of wall beside every letter.
let glyphs = null;
export const useGlyphs = (set) => { glyphs = set; };
export const haveGlyphs = () => Boolean(glyphs);

const cap = 1384;
const arc = (y, bend) => (s) => y + bend * s * s;
const tidy = (text) => [...String(text || '').replace(/'/g, '’').replace(/\s+/g, ' ').trim()].filter((ch) => ch === ' ' || glyphs[ch]);

function outline(text) {
  let x = 0, left = Infinity, right = -Infinity;
  const contours = [];
  for (const ch of tidy(text)) {
    const [width, ...shapes] = glyphs[ch];
    if (ch === ' ') { x += width * .6; continue; }
    for (const shape of shapes) {
      const points = [];
      for (let i = 0; i < shape.length; i += 2) { const px = shape[i] + x; points.push([px, shape[i + 1]]); if (px < left) left = px; if (px > right) right = px; }
      contours.push(points);
    }
    x += width + 12;
  }
  return { contours, left, right };
}

// One row: slot x0..x1, top and bottom curves. Short words stay in proportion and centered instead of being pulled wide.
function row(text, x0, x1, top, bottom) {
  const { contours, left, right } = outline(text);
  if (!contours.length) return '';
  const tall = bottom(0) - top(0);
  const natural = (right - left) * tall / cap;
  const width = Math.min(x1 - x0, natural * .86);
  const start = (x0 + x1 - width) / 2;
  return contours.map((points) => 'M' + points.map(([px, py]) => {
    const x = start + (px - left) / (right - left) * width;
    const s = 2 * (x - x0) / (x1 - x0) - 1;
    const base = bottom(s);
    return x.toFixed(1) + ',' + (base + (top(s) - base) * py / cap).toFixed(1);
  }).join(' ') + 'z').join('');
}

function drawing(id, name, width, height, depth, gap, rows) {
  const big = rows.filter((entry) => entry.big && entry.d).map((entry) => entry.d).join('');
  const small = rows.filter((entry) => !entry.big && entry.d).map((entry) => entry.d).join('');
  let shade = '';
  for (let step = 1; step <= depth; step++) shade += '<use href="#' + id + '" x="' + step + '" y="' + step + '"/>';
  return '<svg class="' + name + '" viewBox="0 0 ' + width + ' ' + Math.round(height) + '" aria-hidden="true"><defs><path id="' + id + '" d="' + big + '"/></defs>' +
    '<g class="shade">' + shade + '</g><use class="gap" href="#' + id + '" stroke-width="' + gap * 2 + '"/>' + (small ? '<path class="minor" d="' + small + '"/>' : '') +
    '<use class="face" href="#' + id + '"/></svg>';
}

const line = (big, text, x0, x1, top, bottom) => ({ big, d: row(text, x0, x1, top, bottom) });

// Splits a line of two or more words into two rows of about the same length, for phones.
function halves(text) {
  const words = String(text || '').trim().split(/\s+/);
  if (words.length < 2) return [words.join(' ')];
  let best = 1, least = Infinity;
  for (let i = 1; i < words.length; i++) {
    const gap = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
    if (gap < least) { least = gap; best = i; }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

export function heroSign({ top, line1, line2, bottom }) {
  const wide = drawing('sg-hw', 'sign wide', 1200, 662, 16, 5, [
    line(false, top, 372, 828, arc(8, 34), arc(60, 34)),
    line(true, line1, 84, 1112, arc(104, 70), arc(262, 22)),
    line(true, line2, 22, 1170, arc(312, 22), arc(520, -40)),
    line(false, bottom, 312, 888, arc(580, -46), arc(636, -46))
  ]);
  const rows = [...halves(line1), ...halves(line2)].filter(Boolean);
  let y = 80;
  const stack = [line(false, top, 116, 484, arc(8, 20), arc(48, 20))];
  const slots = rows.length === 3 ? [[58, 540, 134, 40, 12], [32, 562, 140, 12, 2], [8, 584, 122, 2, -22]] :
    rows.map((_, index) => index ? [16, 580, 136, 12, index === rows.length - 1 ? -22 : 12] : [40, 556, 136, 40, 12]);
  rows.forEach((text, index) => {
    const [x0, x1, height, bendTop, bendBottom] = slots[index];
    stack.push(line(true, text, x0, x1, arc(y, bendTop), arc(y + height, bendBottom)));
    y += height + 38;
  });
  y += 12;
  stack.push(line(false, bottom, 92, 508, arc(y, -26), arc(y + 44, -26)));
  return wide + drawing('sg-ht', 'sign tall', 600, String(bottom || '').trim() ? y + 68 : y - 10, 12, 4, stack);
}

export function squaresSign(text) {
  const [first, second] = halves(text);
  return drawing('sg-sw', 'sign wide', 1000, 178, 9, 3.4, [line(true, text, 14, 980, arc(8, 30), arc(112, 30))]) +
    drawing('sg-st', 'sign tall', 520, second ? 282 : 154, 9, 3.4, [
      line(true, first, 8, 508, arc(8, 26), arc(106, 14)), ...(second ? [line(true, second, 70, 448, arc(142, 14), arc(236, 2))] : [])
    ]);
}

export const menuSign = (text) => drawing('sg-mn', 'sign', 620, 196, 11, 4, [line(true, text, 16, 604, arc(8, 26), arc(150, 26))]);
