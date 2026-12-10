// Weather forecast for a place on a travel date, from Open-Meteo (https://open-meteo.com).
// Open-Meteo needs no API key. If it can't be reached, we return nothing and the UI hides the chip.
// Turn it off with WEATHER_PROVIDER=off. WEATHER_API_URL can point to another Open-Meteo-compatible server.

const DEFAULT_URL = 'https://api.open-meteo.com/v1/forecast';
const TTL_MS = 30 * 60 * 1000; // cache each location for 30 minutes
const MAX_DAYS = 15; // Open-Meteo gives up to 16 forecast days (today + 15)
const cache = new Map();

// WMO weather codes -> short label + icon key
const CODES = [
  [[0], 'Clear sky', 'sun'], [[1], 'Mainly clear', 'sun'], [[2], 'Partly cloudy', 'cloud-sun'], [[3], 'Overcast', 'cloud'],
  [[45, 48], 'Fog', 'fog'], [[51, 53, 55, 56, 57], 'Drizzle', 'drizzle'], [[61, 63, 66, 80, 81], 'Rain', 'rain'],
  [[65, 67, 82], 'Heavy rain', 'rain'], [[71, 73, 75, 77, 85, 86], 'Snow', 'snow'], [[95, 96, 99], 'Thunderstorm', 'storm'],
];
export function describe(code) {
  const c = CODES.find(([list]) => list.includes(code));
  return c ? { label: c[1], icon: c[2] } : { label: 'Weather', icon: 'cloud' };
}

// average coordinates of the stops that make up a place
export function placeCoords(net, place) {
  const pts = (place?.stopIdx || []).map((i) => net.stops[i]).filter((s) => s && Number.isFinite(s[2]) && Number.isFinite(s[3]));
  if (!pts.length) return null;
  const lat = pts.reduce((a, s) => a + s[2], 0) / pts.length, lon = pts.reduce((a, s) => a + s[3], 0) / pts.length;
  return { lat: +lat.toFixed(2), lon: +lon.toFixed(2) };
}

export const weatherEnabled = () => String(process.env.WEATHER_PROVIDER || 'open-meteo').toLowerCase() !== 'off';

async function fetchForecast({ lat, lon }) {
  const key = `${lat},${lon}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data;
  const url = new URL(process.env.WEATHER_API_URL || DEFAULT_URL);
  url.search = new URLSearchParams({
    latitude: lat, longitude: lon, timezone: 'Asia/Kolkata', forecast_days: String(MAX_DAYS + 1),
    current: 'temperature_2m,weather_code',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
  }).toString();
  const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`weather provider HTTP ${r.status}`);
  const data = await r.json();
  if (!data?.daily?.time) throw new Error('weather provider returned no forecast');
  cache.set(key, { at: Date.now(), data });
  if (cache.size > 500) cache.delete(cache.keys().next().value);
  return data;
}

// -> { date, tMax, tMin, rainChance, code, label, icon, current? } or null when the date is outside the forecast
export async function forecastFor(coords, date, today) {
  const data = await fetchForecast(coords);
  const d = data.daily, i = d.time.indexOf(date);
  if (i < 0) return null;
  const code = d.weather_code?.[i];
  const out = {
    date, tMax: Math.round(d.temperature_2m_max[i]), tMin: Math.round(d.temperature_2m_min[i]),
    rainChance: d.precipitation_probability_max?.[i] ?? null, code, ...describe(code),
  };
  if (date === today && data.current && Number.isFinite(data.current.temperature_2m)) {
    out.current = { temp: Math.round(data.current.temperature_2m), ...describe(data.current.weather_code) };
  }
  return out;
}
