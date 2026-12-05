import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('GET /api/schedules', () => {
  test('returns seeded schedules as a JSON array', async () => {
    const response = await request(app)
      .get('/api/schedules')
      .expect(200)
      .expect('Content-Type', /application\/json/);

    expect(response.body).toHaveLength(14);
    expect(response.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 1,
          tripId: 'alpine-panorama',
          departureTime: '08:30',
          arrivalTime: '13:00',
          status: true
        }),
        expect.objectContaining({
          id: 2,
          tripId: 'alpine-panorama',
          departureTime: '13:15',
          arrivalTime: '17:45',
          status: true
        })
      ])
    );
  });
});

describe('GET /api/schedules/:id', () => {
  test('returns a seeded schedule with its important fields as JSON', async () => {
    const response = await request(app)
      .get('/api/schedules/1')
      .expect(200)
      .expect('Content-Type', /application\/json/);

    expect(response.body).toEqual(
      expect.objectContaining({
        id: 1,
        tripId: 'alpine-panorama',
        departureTime: '08:30',
        arrivalTime: '13:00',
        daysOfWeek: expect.arrayContaining(['monday', 'friday']),
        status: true
      })
    );
  });

  test('returns JSON 400 for a non-numeric schedule ID', async () => {
    const response = await request(app)
      .get('/api/schedules/not-a-number')
      .expect(400)
      .expect('Content-Type', /application\/json/);

    expect(response.body).toEqual({ error: 'Schedule ID must be an integer' });
  });

  test('returns JSON 404 for an unknown schedule ID', async () => {
    const response = await request(app)
      .get('/api/schedules/99999')
      .expect(404)
      .expect('Content-Type', /application\/json/);

    expect(response.body).toEqual({ error: 'Schedule not found' });
  });
});
