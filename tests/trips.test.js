import {
  afterAll,
  beforeAll,
  describe,
  expect,
  test,
  inject,
} from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';

const connectionString = inject('MONGODB_TEST_URI');

beforeAll(async () => {
  await mongoose.connect(connectionString, {
    dbName: 'kizuna-rail-test',
  });
});

afterAll(async () => {
  await mongoose.disconnect();
});

describe('GET /api/trips', () => {
  test('returns paginated starter trips', async () => {
    const response = await request(app).get('/api/trips');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body.data).toHaveLength(6);
    expect(response.body.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 6,
      totalPages: 1,
      hasPreviousPage: false,
      hasNextPage: false,
    });
  });

  test('returns stable pages without duplicate IDs', async () => {
    const first = await request(app).get('/api/trips?page=1&limit=3');
    const second = await request(app).get('/api/trips?page=2&limit=3');

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(first.body.data).toHaveLength(3);
    expect(second.body.data).toHaveLength(3);

    const firstIds = first.body.data.map((trip) => trip.id);
    const secondIds = second.body.data.map((trip) => trip.id);
    expect(firstIds.every((id) => !secondIds.includes(id))).toBe(true);
  });

  test('returns accurate metadata for an out-of-range page', async () => {
    const response = await request(app).get('/api/trips?page=99&limit=3');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.pagination.total).toBe(6);
    expect(response.body.pagination.totalPages).toBe(2);
  });

  test.each(['0', '-1', 'abc', '1.5', '1e2'])(
    'rejects invalid page=%s',
    async (page) => {
      const response = await request(app).get(`/api/trips?page=${page}`);
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    }
  );

  test.each(['0', '-1', 'abc', '1.5', '101'])(
    'rejects invalid limit=%s',
    async (limit) => {
      const response = await request(app).get(`/api/trips?limit=${limit}`);
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    }
  );

  test('returns the known seeded trip with its public API fields', async () => {
    const response = await request(app).get('/api/trips');
    const alpine = response.body.data.find((trip) => trip.id === 'alpine-panorama');

    expect(response.status).toBe(200);
    expect(alpine).toEqual(
      expect.objectContaining({
        id: 'alpine-panorama',
        name: 'Alpine Panorama Express',
        description: expect.stringContaining('Japanese Alps'),
        region: 'central',
        startStation: 'nagoya',
        endStation: 'toyama',
        duration: '4.5 hours',
        distance: 180,
        bestSeason: 'autumn',
        highlights: expect.arrayContaining(['Mount Tateyama views']),
        operatingMonths: expect.arrayContaining([4, 11]),
      })
    );
  });
});

describe('GET /api/trips/:id', () => {
  test('returns one trip by ID', async () => {
    const response = await request(app).get(
      '/api/trips/alpine-panorama'
    );

    expect(response.status).toBe(200);
    expect(response.body).toEqual(
      expect.objectContaining({
        id: 'alpine-panorama',
        name: 'Alpine Panorama Express',
        region: 'central',
        bestSeason: 'autumn',
      })
    );
  });

  test('returns 404 when a trip does not exist', async () => {
    const response = await request(app).get(
      '/api/trips/nonexistent-trip'
    );

    expect(response.status).toBe(404);
    expect(response.body.error).toBe('Trip not found');
  });
});
