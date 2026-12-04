import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';
import { bookingClient, seededBookingInput } from './helpers/bookings-auth.js';

describe('protected booking API prerequisite smoke checks', () => {
  test('signed-out JSON read and mutation endpoints all return 401', async () => {
    for (const [method, path] of [
      ['get', '/api/bookings'], ['get', '/api/bookings/JRFFFFFFFFFFFFFFFF'],
      ['post', '/api/bookings'], ['patch', '/api/bookings/JRFFFFFFFFFFFFFFFF'],
      ['delete', '/api/bookings/JRFFFFFFFFFFFFFFFF']
    ]) {
      const response = await request(app)[method](path).send({});
      expect(response.status).toBe(401);
      expect(response.body).toEqual({ error: 'Authentication required' });
    }
  });

  test('a real signed-in account can create, read, update, and delete an owned booking', async () => {
    const { agent, userId } = await bookingClient('alice');
    const input = await seededBookingInput();
    const creation = await agent.post('/api/bookings').send(input).expect(201);
    const { booking } = creation.body;
    expect(booking.userId).toBe(userId);
    expect(creation.headers.location).toBe(`/api/bookings/${booking.id}`);
    expect((await getDb().collection('bookings').findOne({ id: booking.id })).userId.toString()).toBe(userId);
    const read = await agent.get(creation.headers.location).expect(200);
    expect(read.body.booking.id).toBe(booking.id);
    const changed = await agent.patch(creation.headers.location).send({ ticketClass: 'first' }).expect(200);
    expect(changed.body.booking.ticketClass).toBe('first');
    expect((await getDb().collection('bookings').findOne({ id: booking.id })).ticketClass).toBe('first');
    await agent.delete(creation.headers.location).expect(200);
    expect(await getDb().collection('bookings').findOne({ id: booking.id })).toBeNull();
  });

  test('another account cannot see or mutate a booking, while the admin can read it', async () => {
    const owner = await bookingClient('alice');
    const other = await bookingClient('bob');
    const admin = await bookingClient('admin', 'admin');
    const creation = await owner.agent.post('/api/bookings').send(await seededBookingInput()).expect(201);
    const path = creation.headers.location;
    expect((await other.agent.get('/api/bookings')).body.pagination.totalItems).toBe(0);
    await other.agent.get(path).expect(403);
    await other.agent.patch(path).send({ ticketClass: 'first' }).expect(403);
    await other.agent.delete(path).expect(403);
    await admin.agent.get(path).expect(200);
    expect((await admin.agent.get('/api/bookings')).body.pagination.totalItems).toBe(1);
  });

  test('JSON creation rejects a cross-site form-compatible content type without a write', async () => {
    const { agent } = await bookingClient('alice');
    await agent.post('/api/bookings').type('form').send({ scheduleId: 1 }).expect(400);
    expect(await getDb().collection('bookings').countDocuments()).toBe(0);
  });
});
