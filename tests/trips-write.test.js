import { createHmac, randomBytes } from 'node:crypto';
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  inject,
  test,
  vi,
} from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';

const sessionHarness = vi.hoisted(() => ({ store: null }));

vi.mock('express-session', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    default: (options) => {
      const store = new actual.default.MemoryStore();
      sessionHarness.store = store;
      return actual.default({ ...options, store });
    },
  };
});

import app from '../app.js';
import Trip from '../src/models/schemas/trips.js';

const connectionString = inject('MONGODB_TEST_URI');
const sessionSecret = process.env.SESSION_SECRET;

beforeAll(async () => {
  await mongoose.connect(connectionString, {
    dbName: 'kizuna-rail-test',
  });
});

afterAll(async () => {
  await mongoose.disconnect();
});

function signedSessionCookie(role) {
  const sessionId = randomBytes(24).toString('hex');
  const session = {
    cookie: {
      originalMaxAge: 60 * 60 * 1000,
      expires: null,
      httpOnly: true,
      path: '/',
      sameSite: 'lax',
    },
    user: {
      id: 'week06-synthetic-user',
      role,
    },
  };

  return new Promise((resolve, reject) => {
    sessionHarness.store.set(sessionId, session, (error) => {
      if (error) {
        reject(error);
        return;
      }

      const signature = createHmac('sha256', sessionSecret)
        .update(sessionId)
        .digest('base64')
        .replace(/=+$/, '');
      const cookieValue = encodeURIComponent(`s:${sessionId}.${signature}`);
      resolve(`connect.sid=${cookieValue}`);
    });
  });
}

describe('Trips write routes: authentication and authorization', () => {
  test.each(['PUT', 'DELETE'])(
    '%s /api/trips/:id rejects an unauthenticated request with 401',
    async (method) => {
      const response = method === 'PUT'
        ? await request(app)
          .put('/api/trips/alpine-panorama')
          .send({ name: 'Unauthorized edit' })
        : await request(app).delete('/api/trips/alpine-panorama');

      expect(response.status).toBe(401);
      expect(response.body).toEqual({ error: 'Authentication required' });
    }
  );

  test.each(['PUT', 'DELETE'])(
    '%s /api/trips/:id rejects an authenticated non-admin with 403',
    async (method) => {
      const cookie = await signedSessionCookie('customer');
      const response = method === 'PUT'
        ? await request(app)
          .put('/api/trips/alpine-panorama')
          .set('Cookie', cookie)
          .send({ name: 'Customer edit' })
        : await request(app)
          .delete('/api/trips/alpine-panorama')
          .set('Cookie', cookie);

      expect(response.status).toBe(403);
      expect(response.body).toEqual({
        error: 'You do not have permission to do this',
      });
    }
  );
});

describe('PUT /api/trips/:id', () => {
  test('admin update returns the updated trip and persists it in MongoDB', async () => {
    const cookie = await signedSessionCookie('admin');
    const response = await request(app)
      .put('/api/trips/alpine-panorama')
      .set('Cookie', cookie)
      .send({ name: 'Updated Alpine Panorama Express', distance: 181 });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(expect.objectContaining({
      id: 'alpine-panorama',
      name: 'Updated Alpine Panorama Express',
      distance: 181,
    }));

    const persistedTrip = await Trip.findOne({ id: 'alpine-panorama' }).lean();
    expect(persistedTrip).toEqual(expect.objectContaining({
      name: 'Updated Alpine Panorama Express',
      distance: 181,
    }));
  });

  test('admin update returns 404 for a missing trip', async () => {
    const cookie = await signedSessionCookie('admin');
    const response = await request(app)
      .put('/api/trips/no-such-trip')
      .set('Cookie', cookie)
      .send({ name: 'Missing trip' });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Trip not found' });
  });
});

describe('DELETE /api/trips/:id', () => {
  test('admin delete returns success and removes the trip from MongoDB', async () => {
    const cookie = await signedSessionCookie('admin');
    const response = await request(app)
      .delete('/api/trips/alpine-panorama')
      .set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ message: 'Trip deleted successfully' });
    expect(await Trip.findOne({ id: 'alpine-panorama' }).lean()).toBeNull();
  });

  test('admin delete returns 404 for a missing trip', async () => {
    const cookie = await signedSessionCookie('admin');
    const response = await request(app)
      .delete('/api/trips/no-such-trip')
      .set('Cookie', cookie);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Trip not found' });
  });
});
