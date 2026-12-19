import {describe, expect, it} from 'vitest';
import {decodePolyline, driveText, kmText, isFresh, mapsLink, routeKey, spread, toPoint} from '../maps';

describe('maps helpers', () => {
  it('keeps only real coordinates', () => {
    expect(toPoint('23.25', 77.41)).toEqual({lat: 23.25, lng: 77.41});
    const bad: [string | number | null | undefined, string | number | null | undefined][] = [[null, 77], [0, 0], ['', 77], [91, 10], ['x', 1], [undefined, undefined]];
    for (const [a, b] of bad) expect(toPoint(a, b)).toBeNull();
  });
  it('decodes Google’s documented example', () => {
    expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([
      {lat: 38.5, lng: -120.2},
      {lat: 40.7, lng: -120.95},
      {lat: 43.252, lng: -126.453},
    ]);
  });
  it('writes distance and time', () => {
    expect([kmText(640), kmText(5400), kmText(193263)]).toEqual(['640 m', '5.4 km', '193 km']);
    expect([driveText(20), driveText(3600), driveText(14513)]).toEqual(['1 min', '1 h', '4 h 2 min']);
  });
  it('reuses a route for small moves only', () => {
    expect(routeKey([{lat: 23.2501, lng: 77.41}])).toBe(routeKey([{lat: 23.2504, lng: 77.4102}]));
    expect(routeKey([{lat: 23.25, lng: 77.41}])).not.toBe(routeKey([{lat: 23.27, lng: 77.41}]));
  });
  it('knows a parked truck and an old signal', () => {
    expect(spread([{lat: 23.25, lng: 77.41}, {lat: 23.2501, lng: 77.4101}])).toBe(false);
    expect(spread([{lat: 23.25, lng: 77.41}, {lat: 23.25, lng: 77.42}])).toBe(true);
    const now = Date.parse('2026-12-19T06:00:00Z');
    expect([isFresh('2026-12-19T05:55:00Z', now), isFresh('2026-12-18T06:15:00Z', now), isFresh(null, now)]).toEqual([true, false, false]);
  });
  it('links to a place or to directions', () => {
    expect(mapsLink([])).toBeNull();
    expect(mapsLink([{lat: 1, lng: 2}])).toContain('query=1%2C2');
    const u = new URL(mapsLink([{lat: 1, lng: 2}, {lat: 3, lng: 4}, {lat: 5, lng: 6}])!);
    expect([u.searchParams.get('origin'), u.searchParams.get('waypoints'), u.searchParams.get('destination')]).toEqual(['1,2', '3,4', '5,6']);
  });
});
