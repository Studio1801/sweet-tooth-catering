// Dates and opening hours, always on Brooklyn time.
export const zone = 'America/New_York';
export const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const weekdays = [1, 2, 3, 4, 5, 6, 0];

const clockParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

export function localClock(now = new Date()) {
  const parts = Object.fromEntries(clockParts.formatToParts(now).map(({ type, value }) => [type, value]));
  return { date: parts.year + '-' + parts.month + '-' + parts.day, time: parts.hour + ':' + parts.minute };
}

export function validDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date + 'T12:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export const validTime = (time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

export function dateOffset(date, offset) {
  const next = new Date(date + 'T12:00:00Z');
  next.setUTCDate(next.getUTCDate() + offset);
  return next.toISOString().slice(0, 10);
}

export const formatDate = (date, options) => new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(new Date(date + 'T12:00:00Z'));
export const dateLabel = (date) => formatDate(date, { weekday: 'short', month: 'short', day: 'numeric' });
const dayOf = (date) => new Date(date + 'T12:00:00Z').getUTCDay();

export function hoursOn(content, date) {
  return Object.hasOwn(content.exceptions, date) ? content.exceptions[date] : content.hours[dayOf(date)];
}

const short = (time) => {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours % 12 || 12) + (minutes ? ':' + String(minutes).padStart(2, '0') : '');
};
export const timeLabel = (time) => time === '12:00' ? 'noon' : short(time) + (time < '12:00' ? ' am' : ' pm');
// "12 to 6:30" when both ends are in the afternoon, "8 am to 2 pm" otherwise.
export const spanLabel = ([from, to]) => from >= '12:00' ? short(from) + ' to ' + short(to) : timeLabel(from) + ' to ' + timeLabel(to);

export function openDays(content) {
  const days = weekdays.filter((day) => content.hours[day]);
  if (!days.length) return 'Call for hours';
  if (days.length === 7) return 'Open every day';
  const start = weekdays.indexOf(days[0]);
  const run = days.length > 1 && days.every((day, index) => weekdays[start + index] === day);
  return 'Open ' + (run ? dayNames[days[0]] + (days.length === 2 ? ' and ' : ' to ') + dayNames[days.at(-1)] : days.map((day) => dayNames[day].slice(0, 3)).join(', '));
}

export function openStatus(content, now = new Date()) {
  const { date, time } = localClock(now);
  const today = hoursOn(content, date);
  if (today && time >= today[0] && time < today[1]) return { open: true, text: 'Open right now, until ' + timeLabel(today[1]) };
  if (today && time < today[0]) return { open: false, text: 'Opens today at ' + timeLabel(today[0]) };
  for (let ahead = 1; ahead < 15; ahead++) {
    const next = dateOffset(date, ahead);
    const hours = hoursOn(content, next);
    if (hours) return { open: false, text: (date.endsWith('-12-25') ? 'Closed for Christmas. Back ' : 'Closed now. Back ') +
      (ahead === 1 ? 'tomorrow' : ahead < 7 ? dayNames[dayOf(next)] : dateLabel(next)) + ' at ' + timeLabel(hours[0]) };
  }
  return { open: false, text: openDays(content) };
}

// Special dates worth showing next to the weekly hours: today through the next three weeks.
export function soonSpecials(content, now = new Date()) {
  const { date } = localClock(now);
  const until = dateOffset(date, 21);
  return Object.entries(content.exceptions).filter(([day]) => day >= date && day <= until).sort(([a], [b]) => a.localeCompare(b));
}

export const usd = (cents) => '$' + (cents % 100 ? (cents / 100).toFixed(2) : cents / 100);
