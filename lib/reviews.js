// Google reviews for the editor's Reviews tab.
// With GOOGLE_PLACES_API_KEY set, the rating, review count and newest reviews come from the Google Places API
// and are checked again every few minutes. Without a key, the tab shows a dated snapshot of the Google listing.
import { google as listing } from '../public/seed.js';

const key = process.env.GOOGLE_PLACES_API_KEY || '';
let placeId = process.env.GOOGLE_PLACE_ID || '';
let cache = null; // { at, value }
let lastFresh = 0;

// Read from the shop's Google Maps listing on December 25, 2026. Google shows three reviews without signing in.
const snapshot = {
  mode: 'snapshot', takenAt: listing.takenAt, rating: listing.rating, count: listing.count, breakdown: listing.breakdown, mapsUrl: listing.mapsUrl,
  reviews: [
    { id: 'demo-1', author: 'Christine Ayala', rating: 5, when: '2 months ago', time: '2026-10-25T16:00:00Z', text: 'The lemon cake absolutely delicious. … Not one slice was left.', url: '' },
    { id: 'demo-2', author: 'Ali Castleman', rating: 5, when: '2 months ago', time: '2026-10-24T16:00:00Z', text: 'Everything was delicious, and Shakoor went above and beyond', url: '' },
    { id: 'demo-3', author: 'Sky Oh', rating: 5, when: 'a year ago', time: '2025-12-25T16:00:00Z', text: 'you can taste the love and care in every bite.', url: '' }
  ]
};

async function google(path, init = {}) {
  const response = await fetch((process.env.GOOGLE_PLACES_BASE || 'https://places.googleapis.com/v1/') + path, {
    ...init, signal: AbortSignal.timeout(8000),
    headers: { 'X-Goog-Api-Key': key, 'Content-Type': 'application/json', ...init.headers }
  });
  if (!response.ok) throw new Error('Google didn’t answer just now (' + response.status + '). Showing the last check.');
  return response.json();
}

async function findPlace() {
  const result = await google('places:searchText', {
    method: 'POST', headers: { 'X-Goog-FieldMask': 'places.id' },
    body: JSON.stringify({ textQuery: 'The Sweet Tooth & Catering, 376 Marcus Garvey Blvd, Brooklyn, NY 11221' })
  });
  const id = result.places?.[0]?.id;
  if (!id) throw new Error('Google couldn’t find the shop’s listing. Add GOOGLE_PLACE_ID in Vercel.');
  return id;
}

export async function loadReviews({ fresh = false } = {}) {
  if (!key) return snapshot;
  const age = cache ? Date.now() - cache.at : Infinity;
  if (cache && age < 10 * 60000 && !(fresh && Date.now() - lastFresh > 60000)) return cache.value;
  if (fresh) lastFresh = Date.now();
  try {
    if (!placeId) placeId = await findPlace();
    const place = await google('places/' + encodeURIComponent(placeId), {
      headers: { 'X-Goog-FieldMask': 'id,rating,userRatingCount,reviews,googleMapsUri' }
    });
    const value = {
      mode: 'live', checkedAt: new Date().toISOString(), rating: place.rating ?? null, count: place.userRatingCount ?? 0,
      mapsUrl: place.googleMapsUri || snapshot.mapsUrl, writeUrl: 'https://search.google.com/local/writereview?placeid=' + encodeURIComponent(place.id),
      reviews: (place.reviews || []).map((review) => ({
        id: review.name || review.publishTime || '',
        author: review.authorAttribution?.displayName || 'A Google user', authorUrl: review.authorAttribution?.uri || '',
        rating: review.rating, when: review.relativePublishTimeDescription || '', time: review.publishTime || '',
        text: review.text?.text || review.originalText?.text || '', url: review.googleMapsUri || ''
      })).sort((a, b) => b.time.localeCompare(a.time))
    };
    cache = { at: Date.now(), value };
    return value;
  } catch (error) {
    if (cache) return { ...cache.value, warning: error.message };
    throw error;
  }
}
