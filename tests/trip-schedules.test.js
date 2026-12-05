import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('GET /api/trips/:tripId/schedules', () => {
  test('returns only schedules related to the selected trip', async () => {
    const schedule = await request(app)
      .get('/api/schedules/1')
      .expect(200)
      .expect('Content-Type', /application\/json/);

    expect(schedule.body).toEqual(
      expect.objectContaining({
        id: 1,
        tripId: 'alpine-panorama'
      })
    );

    const response = await request(app)
      .get('/api/trips/alpine-panorama/schedules')
      .expect(200)
      .expect('Content-Type', /application\/json/);

    expect(response.body).toHaveLength(2);
    expect(response.body.every((item) => item.tripId === 'alpine-panorama')).toBe(true);
    expect(response.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 1,
          departureTime: '08:30',
          arrivalTime: '13:00',
          status: true
        }),
        expect.objectContaining({
          id: 2,
          departureTime: '13:15',
          arrivalTime: '17:45',
          status: true
        })
      ])
    );
  });

  test('returns JSON 404 for an unknown trip ID', async () => {
    const response = await request(app)
      .get('/api/trips/unknown-trip/schedules')
      .expect(404)
      .expect('Content-Type', /application\/json/);

    expect(response.body).toEqual({ error: 'Trip not found' });
  });

  test('returns JSON 400 for an invalid month', async () => {
    const response = await request(app)
      .get('/api/trips/alpine-panorama/schedules?month=13')
      .expect(400)
      .expect('Content-Type', /application\/json/);

    expect(response.body).toEqual({ error: 'month must be a number from 1 to 12' });
  });

  test('returns an empty JSON array when the trip does not operate in the selected month', async () => {
    const response = await request(app)
      .get('/api/trips/alpine-panorama/schedules?month=1')
      .expect(200)
      .expect('Content-Type', /application\/json/);

    expect(response.body).toEqual([]);
  });
});
