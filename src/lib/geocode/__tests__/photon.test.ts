import { describe, expect, it, vi } from 'vitest';

import { parsePhotonResponse, searchPlaces } from '../photon';

const SAMPLE = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [10.8556, 51.0667] },
      properties: {
        osm_id: 12345,
        osm_type: 'N',
        name: 'Döllstädt',
        state: 'Thüringen',
        country: 'Deutschland',
      },
    },
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [11.3235, 50.9795] },
      properties: {
        osm_id: 67890,
        osm_type: 'W',
        name: 'Döllstädtstraße',
        city: 'Weimar',
        state: 'Thüringen',
        country: 'Deutschland',
      },
    },
  ],
};

function okFetch(json: unknown): typeof fetch {
  return vi.fn(async () => ({ ok: true, json: async () => json })) as unknown as typeof fetch;
}

describe('parsePhotonResponse', () => {
  it('maps GeoJSON features to suggestions with name, label and lat/lon', () => {
    const out = parsePhotonResponse(SAMPLE);
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual({
      id: 'N:12345',
      name: 'Döllstädt',
      label: 'Döllstädt, Thüringen, Deutschland',
      lat: 51.0667,
      lon: 10.8556,
    });
    // city + state + country are joined; street name leads.
    expect(out[1]?.label).toBe('Döllstädtstraße, Weimar, Thüringen, Deutschland');
    expect(out[1]?.lat).toBe(50.9795);
    expect(out[1]?.lon).toBe(11.3235);
  });

  it('skips features without a name or with invalid coordinates', () => {
    const out = parsePhotonResponse({
      features: [
        { geometry: { coordinates: [1, 2] }, properties: {} }, // no name
        { geometry: { coordinates: ['x', 'y'] }, properties: { name: 'Bad' } }, // NaN coords
        { geometry: {}, properties: { name: 'NoGeom' } }, // no coords
      ],
    });
    expect(out).toEqual([]);
  });

  it('returns [] for malformed input', () => {
    expect(parsePhotonResponse(null)).toEqual([]);
    expect(parsePhotonResponse({})).toEqual([]);
    expect(parsePhotonResponse({ features: 'nope' })).toEqual([]);
  });
});

describe('searchPlaces', () => {
  it('fetches and returns parsed suggestions for a valid query', async () => {
    const fetchImpl = okFetch(SAMPLE);
    const out = await searchPlaces('Döllstä', { fetchImpl });
    expect(out).toHaveLength(2);
    expect(out[0]?.name).toBe('Döllstädt');

    const calledUrl = (fetchImpl as unknown as { mock: { calls: unknown[][] } }).mock.calls[0]?.[0];
    expect(String(calledUrl)).toContain('q=D%C3%B6llst%C3%A4');
    expect(String(calledUrl)).toContain('limit=5');
    expect(String(calledUrl)).toContain('lang=de');
  });

  it('skips the request entirely for queries shorter than 3 characters', async () => {
    const fetchImpl = okFetch(SAMPLE);
    expect(await searchPlaces('Dö', { fetchImpl })).toEqual([]);
    expect((fetchImpl as unknown as { mock: { calls: unknown[][] } }).mock.calls).toHaveLength(0);
  });

  it('returns [] when the request rejects (offline)', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error('Network request failed');
    }) as unknown as typeof fetch;
    expect(await searchPlaces('Weimar', { fetchImpl })).toEqual([]);
  });

  it('returns [] on a non-OK response', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: false, json: async () => ({}) })) as unknown as typeof fetch;
    expect(await searchPlaces('Weimar', { fetchImpl })).toEqual([]);
  });

  it('honours a custom limit and lang in the request URL', async () => {
    const fetchImpl = okFetch(SAMPLE);
    await searchPlaces('Weimar', { fetchImpl, limit: 3, lang: 'en' });
    const calledUrl = (fetchImpl as unknown as { mock: { calls: unknown[][] } }).mock.calls[0]?.[0];
    expect(String(calledUrl)).toContain('limit=3');
    expect(String(calledUrl)).toContain('lang=en');
  });
});
