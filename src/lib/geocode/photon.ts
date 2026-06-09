// Place/address autocomplete via Photon (https://photon.komoot.io), an
// OpenStreetMap-based geocoder built for type-ahead search. This is the app's
// only outbound network call (see the privacy policy). It is strictly
// best-effort: any failure — offline, timeout, non-200, malformed JSON —
// resolves to an empty suggestion list so free-text entry always remains
// possible and saving is never blocked.

export interface PlaceSuggestion {
  /** Stable-ish key for list rendering (OSM id when present). */
  id: string;
  /** Primary place name, e.g. "Döllstädt". */
  name: string;
  /** Full readable label, e.g. "Döllstädt, Thüringen, Deutschland". */
  label: string;
  lat: number;
  lon: number;
}

export interface SearchPlacesOptions {
  limit?: number;
  lang?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  // Injectable for tests; defaults to the global fetch.
  fetchImpl?: typeof fetch;
}

export const PHOTON_ENDPOINT = 'https://photon.komoot.io/api/';
export const MIN_QUERY_LENGTH = 3;
const DEFAULT_LIMIT = 5;
const DEFAULT_LANG = 'de';
const DEFAULT_TIMEOUT_MS = 5000;

// Parse a Photon GeoJSON FeatureCollection into suggestions. Pure — exported
// so the parsing is testable without a network round-trip. Features without a
// usable name or finite coordinates are skipped.
export function parsePhotonResponse(json: unknown): PlaceSuggestion[] {
  if (typeof json !== 'object' || json === null) return [];
  const features = (json as { features?: unknown }).features;
  if (!Array.isArray(features)) return [];

  const out: PlaceSuggestion[] = [];
  for (const feature of features) {
    if (typeof feature !== 'object' || feature === null) continue;
    const props = ((feature as { properties?: unknown }).properties ?? {}) as Record<
      string,
      unknown
    >;
    const coords = ((feature as { geometry?: { coordinates?: unknown } }).geometry ?? {})
      .coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;

    // Photon (GeoJSON) order is [lon, lat].
    const lon = Number(coords[0]);
    const lat = Number(coords[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;

    const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
    const primary = str(props.name) || str(props.street) || str(props.city);
    if (!primary) continue;

    const parts = [primary];
    for (const part of [str(props.city), str(props.state), str(props.country)]) {
      if (part && !parts.includes(part)) parts.push(part);
    }

    const osmId = props.osm_id != null ? String(props.osm_id) : `${lat},${lon}`;
    out.push({
      id: `${str(props.osm_type)}:${osmId}`,
      name: primary,
      label: parts.join(', '),
      lat,
      lon,
    });
  }
  return out;
}

export async function searchPlaces(
  query: string,
  opts: SearchPlacesOptions = {},
): Promise<PlaceSuggestion[]> {
  const q = query.trim();
  if (q.length < MIN_QUERY_LENGTH) return [];

  const {
    limit = DEFAULT_LIMIT,
    lang = DEFAULT_LANG,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    fetchImpl = globalThis.fetch,
    signal,
  } = opts;
  if (typeof fetchImpl !== 'function') return [];

  const url = `${PHOTON_ENDPOINT}?q=${encodeURIComponent(q)}&limit=${limit}&lang=${encodeURIComponent(lang)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  if (signal) signal.addEventListener('abort', onExternalAbort);

  try {
    const res = await fetchImpl(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const json: unknown = await res.json();
    return parsePhotonResponse(json).slice(0, limit);
  } catch {
    // Offline / aborted / timeout / parse error → no suggestions, no throw.
    return [];
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onExternalAbort);
  }
}
