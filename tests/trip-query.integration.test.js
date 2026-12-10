import {
  afterAll,
  beforeAll,
  describe,
  expect,
  inject,
  test,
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

describe('GET /api/trips filters and pagination', () => {
  test('filters trips by region and returns matching records and metadata', async () => {
    const response = await request(app).get('/api/trips?region=central');

    expect(response.status).toBe(200);
    expect(response.body.data.map((trip) => trip.id).sort()).toEqual([
      'alpine-panorama',
      'gorge-explorer',
    ]);
    expect(response.body.pagination).toMatchObject({
      page: 1,
      limit: 10,
      total: 2,
      totalPages: 1,
      hasPreviousPage: false,
      hasNextPage: false,
    });
  });

  test('filters trips by season and returns matching records and metadata', async () => {
    const response = await request(app).get('/api/trips?season=autumn');

    expect(response.status).toBe(200);
    expect(response.body.data.map((trip) => trip.id).sort()).toEqual([
      'alpine-panorama',
      'gorge-explorer',
      'romantic-gorge',
    ]);
    expect(response.body.pagination).toMatchObject({
      total: 3,
      totalPages: 1,
      hasNextPage: false,
    });
  });

  test('searches trip names and descriptions by keyword', async () => {
    const response = await request(app).get('/api/trips?q=cherry%20blossom');

    expect(response.status).toBe(200);
    expect(response.body.data.map((trip) => trip.id)).toEqual(['sakura-valley']);
    expect(response.body.pagination).toMatchObject({
      total: 1,
      totalPages: 1,
    });
  });

  test('returns empty data and zero-result metadata when nothing matches', async () => {
    const response = await request(app).get('/api/trips?q=no-such-rail-route');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.pagination).toMatchObject({
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 0,
      hasPreviousPage: false,
      hasNextPage: false,
    });
  });

  test('returns the short final page and accurate pagination metadata', async () => {
    const response = await request(app).get('/api/trips?page=2&limit=4');

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
    expect(response.body.pagination).toMatchObject({
      page: 2,
      limit: 4,
      total: 6,
      totalPages: 2,
      hasPreviousPage: true,
      hasNextPage: false,
    });
  });
});
