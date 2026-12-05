import { afterEach, describe, expect, test, vi } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';
import Train from '../src/models/schemas/trains.js';

afterEach(() => vi.restoreAllMocks());

const seedMany = async () => {
  const collection = getDb().collection('trains');
  await collection.deleteMany({});
  await collection.insertMany(Array.from({ length: 25 }, (_, i) => ({
    id: `train-${i}`, name: 'Same name', capacity: i, privateNote: 'must not leak'
  })));
};

describe('train pagination', () => {
  test('public API defaults and existing trains alias remain usable', async () => {
    const { body } = await request(app).get('/api/trains').expect(200);
    expect(body.data).toEqual(body.trains);
    expect(body.pagination).toEqual({
      page: 1, limit: 10, totalItems: 4, totalPages: 1,
      hasNextPage: false, hasPreviousPage: false
    });
  });

  test('25 records yield distinct, stable 10/10/5 pages despite identical names', async () => {
    await seedMany();
    const pages = [];
    for (const page of [1, 2, 3]) {
      const { body } = await request(app).get(`/api/trains?page=${page}`).expect(200);
      pages.push(body);
      expect(body.pagination).toEqual({
        page, limit: 10, totalItems: 25, totalPages: 3,
        hasNextPage: page < 3, hasPreviousPage: page > 1
      });
      expect(body.data.some((train) => 'privateNote' in train)).toBe(false);
    }
    expect(pages.map((page) => page.data.length)).toEqual([10, 10, 5]);
    expect(new Set(pages.flatMap((page) => page.data.map((train) => train.id))).size).toBe(25);
    const repeated = await request(app).get('/api/trains?page=2').expect(200);
    expect(repeated.body.data).toEqual(pages[1].data);
  });

  test('honors custom and maximum limits; out-of-range pages retain accurate totals', async () => {
    await seedMany();
    const small = await request(app).get('/api/trains?page=2&limit=3').expect(200);
    expect(small.body.data).toHaveLength(3);
    expect(small.body.pagination.totalPages).toBe(9);
    const max = await request(app).get('/api/trains?limit=50').expect(200);
    expect(max.body.data).toHaveLength(25);
    const far = await request(app).get('/api/trains?page=99').expect(200);
    expect(far.body.data).toEqual([]);
    expect(far.body.pagination).toEqual({
      page: 99, limit: 10, totalItems: 25, totalPages: 3,
      hasPreviousPage: true, hasNextPage: false
    });
  });

  test('empty collection returns a successful empty page', async () => {
    await getDb().collection('trains').deleteMany({});
    const { body } = await request(app).get('/api/trains').expect(200);
    expect(body.data).toEqual([]);
    expect(body.pagination).toMatchObject({ totalItems: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: false });
  });

  test.each([
    'page=0', 'page=-1', 'page=1.5', 'page=abc', 'page=', 'page=01', 'page=1e2',
    'page=9007199254740992', 'page=9007199254740991&limit=50', 'page=1&page=2',
    'page[$gt]=1', 'limit=0', 'limit=-2', 'limit=51', 'limit=3.2', 'limit=',
    'limit=ten', 'limit=10&limit=20', 'limit[]=10', 'unknown=value'
  ])('rejects malformed queries with safe JSON 400: %s', async (query) => {
    const response = await request(app).get(`/api/trains?${query}`).expect(400);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body.errors[0]).toEqual({ field: expect.any(String), message: expect.any(String) });
  });

  test.each(['find', 'countDocuments'])('database %s errors return generic JSON 500', async (method) => {
    vi.spyOn(Train, method).mockImplementation(() => { throw new Error('secret connection details'); });
    const response = await request(app).get('/api/trains').expect(500);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body).toEqual({ error: 'Unable to load trains.' });
    expect(response.text).not.toContain('secret');
  });

  test('page is a public shell and native database readers still serve trips', async () => {
    const response = await request(app).get('/trains').expect(200);
    expect(response.text).toContain('trains-next');
    expect(response.text).toContain('/js/trains.js');
    expect(response.text).not.toContain('Series E353 Limited Express');
    await request(app).get('/trips').expect(200);
    await request(app).get('/trips/alpine-panorama').expect(200);
    await request(app).get('/js/trains.js').expect(200);
  });

  test('served OpenAPI documents response schemas, limits, and resolvable references', async () => {
    const { body: doc } = await request(app).get('/api/trains/openapi.json').expect(200);
    expect(doc.openapi).toBe('3.0.3');
    const operation = doc.paths['/api/trains'].get;
    expect(operation.parameters.find((p) => p.name === 'limit').schema).toMatchObject({ default: 10, maximum: 50 });
    expect(Object.keys(operation.responses)).toEqual(expect.arrayContaining(['200', '400', '500']));
    const visit = (value) => {
      if (!value || typeof value !== 'object') return;
      if (value.$ref) {
        expect(value.$ref.startsWith('#/')).toBe(true);
        expect(value.$ref.slice(2).split('/').reduce((node, key) => node?.[key], doc)).toBeTruthy();
      }
      Object.values(value).forEach(visit);
    };
    visit(doc);
    const response = await request(app).get('/api/trains').expect(200);
    for (const property of doc.components.schemas.Pagination.required) {
      expect(response.body.pagination).toHaveProperty(property);
    }
  });
});
