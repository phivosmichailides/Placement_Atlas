const rad = d => d * Math.PI / 180;
/** Straight-line miles. Road and rail journeys are longer; the page always says so. */
export function miles(a, b) {
  if (![a?.lat, a?.lng, b?.lat, b?.lng].every(Number.isFinite)) return null;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const roundMiles = m => m == null ? null : m < 10 ? Math.round(m * 2) / 2 : Math.round(m);

const POSTCODE = /^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/;
export function tidyPostcode(text) { const m = POSTCODE.exec(String(text || '').toUpperCase().replace(/\s+/g, '')); return m ? `${m[1]} ${m[2]}` : null; }

/** Looks a postcode up with postcodes.io, the same open service the pharmacy app uses. Only the postcode is sent. */
export async function findPostcode(text, fetcher = fetch) {
  const code = tidyPostcode(text);
  if (!code) throw new Error('That does not look like a full UK postcode. Try something like BS2 8AE.');
  let response;
  try { response = await fetcher(`https://api.postcodes.io/postcodes/${encodeURIComponent(code)}`, { signal: globalThis.AbortSignal?.timeout?.(8000) }); }
  // `unreached`: nothing came back, so asking again may help. Not after eight seconds of waiting.
  catch (error) { throw Object.assign(new Error('The postcode service could not be reached. Check your connection and try again.'), { unreached: error?.name !== 'TimeoutError' }); }
  if (response.status === 404) throw new Error(`${code} was not found. Check it and try again.`);
  if (!response.ok) throw new Error('The postcode service is not answering. Try again in a minute.');
  const { result } = await response.json();
  if (!Number.isFinite(result?.latitude)) throw new Error(`${code} has no location on record. Try a nearby postcode.`);
  // The first half of the postcode and a point to about 100 m are enough here, so nothing more exact is kept.
  return { label: code.split(' ')[0], lat: Math.round(result.latitude * 1000) / 1000, lng: Math.round(result.longitude * 1000) / 1000 };
}

/** Visit order: nearest next, starting from home. A quick aid, not a route planner. */
export function visitOrder(home, places) {
  const left = places.filter(p => Number.isFinite(p.lat)), out = []; let at = home;
  while (left.length) {
    let best = 0; left.forEach((p, i) => { if ((miles(at, p) ?? 0) < (miles(at, left[best]) ?? 0)) best = i; });
    at = left.splice(best, 1)[0]; out.push(at);
  }
  return [...out, ...places.filter(p => !Number.isFinite(p.lat))];
}
