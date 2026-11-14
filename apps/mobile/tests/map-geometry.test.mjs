import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRoadGeometry, mapScene, regionForCoordinates, geometryPreview } from '../src/map-geometry.ts';

const coordinates = [[29.1, -23.9], [29.15, -23.85], [29.2, -23.8]];
const geometry = { type: 'LineString', coordinates };

test('an unverified road with no field GPS still displays its actual centreline', () => {
  const scene = mapScene(geometry, null);
  assert.equal(scene.lines.length, 1);
  assert.deepEqual(scene.lines[0][0], { latitude: -23.9, longitude: 29.1 });
  assert.equal(scene.gps, null);
  assert.ok(scene.region);
  assert.deepEqual(scene.fitPoints, scene.lines[0]);
});

test('GeoJSON longitude/latitude order is converted without modifying source geometry', () => {
  const source = JSON.stringify(geometry);
  const parsed = parseRoadGeometry(geometry);
  assert.deepEqual(parsed.lines[0][2], { latitude: -23.8, longitude: 29.2 });
  assert.equal(JSON.stringify(geometry), source);
});

test('multi-part roads preserve disjoint segments rather than inventing a connecting road', () => {
  const parsed = parseRoadGeometry({ type: 'MultiLineString', coordinates: [coordinates, [[30, -24], [30.1, -24.1]]] });
  assert.equal(parsed.lines.length, 2);
  assert.equal(parsed.lines[0].length, 3);
  assert.equal(parsed.lines[1].length, 2);
});

test('invalid lines are rejected as whole segments, never bridged across missing points', () => {
  for (const line of [[[29, -24], null, [29.1, -24.1]], [[null, -24], [29.1, -24.1]], [[0, 0], [29.1, -24.1]], [[29, -24]], [[false, -24], [29.1, -24.1]]]) {
    const parsed = parseRoadGeometry({ type: 'LineString', coordinates: line });
    assert.deepEqual(parsed.lines, []);
    assert.equal(parsed.invalid, true);
  }
});

test('field GPS is separate and never moves the initial fit away from the selected road', () => {
  const gps = { latitude: -28, longitude: 31, accuracy: 0 };
  const scene = mapScene(geometry, gps);
  assert.deepEqual(scene.gps, gps);
  assert.equal(scene.lines.length, 1);
  assert.ok(scene.region.latitude > -24);
  assert.equal(scene.fitPoints.includes(gps), false);
});

test('GPS-only assets can display a marker without inventing a centreline', () => {
  const gps = { latitude: -23.9, longitude: 29.1, accuracy: 0 };
  const scene = mapScene(null, gps);
  assert.deepEqual(scene.lines, []);
  assert.deepEqual(scene.fitPoints, [gps]);
  assert.equal(scene.gps.accuracy, 0);
  assert.ok(scene.region.latitudeDelta > 0);
});

test('missing data has no fabricated centre point; out-of-area GPS is disclosed', () => {
  assert.equal(mapScene(null, null).region, null);
  assert.equal(mapScene(null, { latitude: 0, longitude: 0, accuracy: null }).region, null);
  assert.equal(mapScene(null, { latitude: 0, longitude: 0, accuracy: null }).gpsOmitted, true);
});

test('oversized geometry is bounded and partial display is flagged', () => {
  const tooLong = parseRoadGeometry({ type: 'LineString', coordinates: Array.from({ length: 10001 }, () => [29, -24]) });
  assert.equal(tooLong.lines.length, 0);
  const many = parseRoadGeometry({ type: 'MultiLineString', coordinates: Array.from({ length: 51 }, () => coordinates) });
  assert.equal(many.lines.length, 50);
  assert.equal(many.invalid, true);
});

test('tiny and north/south roads retain nonzero map extents and finite fallback paths', () => {
  const points = [{ latitude: -24, longitude: 29 }, { latitude: -23.999999, longitude: 29 }];
  const region = regionForCoordinates(points);
  assert.ok(region.latitudeDelta >= 0.004 && region.longitudeDelta >= 0.004);
  const preview = geometryPreview([points], null);
  assert.equal(preview.paths.length, 1);
  assert.doesNotMatch(preview.paths[0], /NaN|Infinity/);
  assert.equal(preview.gps, null);
});
