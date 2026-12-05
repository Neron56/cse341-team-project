import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';

const seedSearch = async () => {
  const collection = getDb().collection('trains');
  await collection.deleteMany({});
  await collection.insertMany(Array.from({ length: 25 }, (_, i) => ({
    id: `query-${i}`, name: `Train ${String(i).padStart(2, '0')}`,
    description: i < 18 ? 'Panorama mountain sightseeing service' : 'Heritage railway service',
    powerSource: i < 12 ? 'Electric' : i < 18 ? 'Diesel' : 'Steam',
    capacity: 100 + i * 10, maxSpeedKmh: 200 - i * 5
  })));
};

describe('train text search, filters and sorting', () => {
  test('creates the text index and combines normalized search, filter, sort and pages', async () => {
    await seedSearch();
    const indexes = await getDb().collection('trains').indexes();
    expect(indexes.find((index) => index.name === 'train_catalog_text').weights).toEqual({
      bestFor: 1, description: 1, name: 1, operator: 1, type: 1
    });
    const pages = [];
    for (const page of [1, 2]) {
      const { body } = await request(app)
        .get(`/api/trains?q=%20PANORAMA%20&powerSource=Electric&sort=capacity&order=desc&page=${page}`)
        .expect(200);
      expect(body.query).toEqual({ q: 'PANORAMA', powerSource: 'Electric', sort: 'capacity', order: 'desc' });
      expect(body.pagination).toEqual({
        page, limit: 10, totalItems: 12, totalPages: 2,
        hasNextPage: page === 1, hasPreviousPage: page === 2
      });
      expect(body.data.every((train) => train.powerSource === 'Electric')).toBe(true);
      expect(body.trains).toEqual(body.data);
      pages.push(body.data);
    }
    expect(pages.map((page) => page.length)).toEqual([10, 2]);
    expect(pages.flat().map((train) => train.capacity)).toEqual([210, 200, 190, 180, 170, 160, 150, 140, 130, 120, 110, 100]);
    expect(new Set(pages.flat().map((train) => train.id)).size).toBe(12);
  });

  test.each([
    ['C11', 'steam-c11'], ['Hokkaido', 'kiha-261'], ['panoramic', 'series-e353'],
    ['tourism', 'steam-c11']
  ])('searches indexed starter fields for %s', async (q, id) => {
    const { body } = await request(app).get('/api/trains').query({ q }).expect(200);
    expect(body.data.map((train) => train.id)).toContain(id);
  });

  test('empty searches and filtered out-of-range pages return 200 with matching totals', async () => {
    await seedSearch();
    const none = await request(app).get('/api/trains?q=unfindableword').expect(200);
    expect(none.body.data).toEqual([]);
    expect(none.body.pagination).toMatchObject({ totalItems: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: false });
    const far = await request(app).get('/api/trains?powerSource=Steam&page=99').expect(200);
    expect(far.body.data).toEqual([]);
    expect(far.body.pagination).toMatchObject({ page: 99, totalItems: 7, totalPages: 1 });
    expect(far.body.query).toEqual({ q: null, powerSource: 'Steam', sort: 'name', order: 'asc' });
    const symbols = await request(app).get('/api/trains').query({ q: '.*[' }).expect(200);
    expect(symbols.body.data).toEqual([]);
  });

  test.each(['asc', 'desc'])('sorts speed numerically and deterministically %s', async (order) => {
    await seedSearch();
    const { body } = await request(app).get(`/api/trains?sort=maxSpeedKmh&order=${order}&limit=50`).expect(200);
    const speeds = body.data.map((train) => train.maxSpeedKmh);
    expect(speeds).toEqual([...speeds].sort((a, b) => order === 'asc' ? a - b : b - a));
    await getDb().collection('trains').updateMany({}, { $set: { capacity: 100 } });
    const first = await request(app).get(`/api/trains?sort=capacity&order=${order}&page=1`).expect(200);
    const second = await request(app).get(`/api/trains?sort=capacity&order=${order}&page=2`).expect(200);
    const repeated = await request(app).get(`/api/trains?sort=capacity&order=${order}&page=2`).expect(200);
    expect(second.body.data).toEqual(repeated.body.data);
    const ids = [...first.body.data, ...second.body.data].map((train) => train._id);
    expect(new Set(ids).size).toBe(20);
    expect(ids).toEqual(order === 'asc' ? [...ids].sort() : [...ids].sort().reverse());
  });

  test.each([
    'q=', 'q=%20', `q=${'a'.repeat(101)}`, 'q=a&q=b', 'q[$ne]=x',
    'powerSource=', 'powerSource=Coal', 'powerSource=electric', 'powerSource=Electric&powerSource=Diesel',
    'sort=passwordHash', 'sort=', 'sort=name&sort=capacity', 'sort[$gt]=name',
    'order=sideways', 'order=', 'order=ASC', 'order=asc&order=desc', 'search=panorama'
  ])('rejects unsupported query shapes: %s', async (query) => {
    const response = await request(app).get(`/api/trains?${query}`).expect(400);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body.errors[0].message).toEqual(expect.any(String));
  });

  test('OpenAPI exposes supported query names, allowlists and response query metadata', async () => {
    const { body: doc } = await request(app).get('/api/trains/openapi.json').expect(200);
    expect(doc.paths['/api/trains'].get.parameters.map((param) => param.name)).toEqual([
      'page', 'limit', 'q', 'powerSource', 'sort', 'order'
    ]);
    expect(doc.components.schemas.TrainQuery.properties.sort.enum).toEqual(['name', 'capacity', 'maxSpeedKmh']);
    const response = await request(app).get('/api/trains').expect(200);
    expect(Object.keys(response.body.query).sort()).toEqual(doc.components.schemas.TrainQuery.required.toSorted());
  });
});
