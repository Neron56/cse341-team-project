import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildTripFilter,
  escapeRegex,
  parseTripQuery,
} from '../src/includes/trip-query.js';

test('escapes MongoDB regex characters', () => {
  assert.equal(escapeRegex('(alpine).*'), '\\(alpine\\)\\.\\*');
});

test('builds combined search and exact filters', () => {
  assert.deepEqual(
    buildTripFilter({ q: 'alpine', region: 'central', season: 'autumn' }),
    {
      $or: [
        { name: { $regex: 'alpine', $options: 'i' } },
        { description: { $regex: 'alpine', $options: 'i' } },
      ],
      region: 'central',
      bestSeason: 'autumn',
    },
  );
});

test('validates sort and order allowlists', () => {
  assert.throws(
    () => parseTripQuery({ sort: 'passwordHash' }),
    /sort must be name or region/,
  );
  assert.throws(
    () => parseTripQuery({ order: 'sideways' }),
    /order must be asc or desc/,
  );
});

test('rejects unknown regions and seasons', () => {
  assert.throws(
    () => parseTripQuery({ region: 'unknown' }),
    /region is not allowed/,
  );
  assert.throws(
    () => parseTripQuery({ season: 'monsoon' }),
    /season is not allowed/,
  );
});
