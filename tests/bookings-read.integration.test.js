import { afterEach, describe, expect, test, vi } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import Booking from '../src/models/schemas/bookings.js';
import User from '../src/models/schemas/users.js';
import Role from '../src/models/schemas/roles.js';
import { createBooking } from '../src/models/bookings.js';
import { bookingClient, seededBookingInput } from './helpers/bookings-auth.js';

const createFor = async (client, changes = {}) => {
  const input = await seededBookingInput();
  input.passengers[0].email = client.email;
  const response = await client.agent.post('/api/bookings').send({ ...input, ...changes }).expect(201);
  return response.body.booking;
};

afterEach(() => vi.restoreAllMocks());

describe('W06 booking reads and account access', () => {
  test('admin list includes bookings from both owners and legacy ownerless records', async () => {
    const alice = await bookingClient('alice');
    const bob = await bookingClient('bob');
    const admin = await bookingClient('admin', 'admin');
    const first = await createFor(alice);
    const second = await createFor(bob);
    const legacy = await createBooking({ ...await seededBookingInput(), tripId: first.tripId });
    const response = await admin.agent.get('/api/bookings').expect(200).expect('Content-Type', /json/);
    expect(new Set(response.body.bookings.map((booking) => booking.id))).toEqual(new Set([first.id, second.id, legacy.id]));
    expect(response.body.pagination.totalItems).toBe(3);
    expect(response.body.bookings.find((booking) => booking.id === first.id).userId).toBe(alice.userId);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
  });

  test('standard-user list omits another owner and legacy records, including their passenger data', async () => {
    const alice = await bookingClient('alice');
    const bob = await bookingClient('bob');
    const own = await createFor(alice);
    const foreign = await createFor(bob);
    await createBooking({ ...await seededBookingInput(), tripId: own.tripId });
    const response = await alice.agent.get('/api/bookings').expect(200);
    expect(response.body.bookings.map((booking) => booking.id)).toEqual([own.id]);
    expect(response.body.pagination).toMatchObject({ totalItems: 1, totalPages: 1 });
    expect(JSON.stringify(response.body)).not.toContain(foreign.id);
    expect(JSON.stringify(response.body)).not.toContain(bob.email);
  });

  test('passenger email matching another account does not grant ownership', async () => {
    const alice = await bookingClient('alice');
    const bob = await bookingClient('bob');
    const input = await seededBookingInput();
    input.passengers[0].email = bob.email;
    const creation = await alice.agent.post('/api/bookings').send(input).expect(201);
    expect((await bob.agent.get('/api/bookings')).body.bookings).toEqual([]);
    await bob.agent.get(creation.headers.location).expect(403);
  });

  test('owner retrieves one correct booking by its public reference with safe fields', async () => {
    const owner = await bookingClient('alice');
    const booking = await createFor(owner);
    const response = await owner.agent.get(`/api/bookings/${booking.id}`).expect(200).expect('Content-Type', /json/);
    expect(response.body.booking).toMatchObject({
      id: booking.id, userId: owner.userId, tripId: booking.tripId,
      scheduleId: booking.scheduleId, ticketClass: booking.ticketClass,
      selectedDay: booking.selectedDay, passengers: booking.passengers
    });
    expect(response.body.booking.createdAt).toBe(booking.createdAt);
    expect(response.body.booking).not.toHaveProperty('passwordHash');
    expect(response.body.booking).not.toHaveProperty('session');
  });

  test('admin can retrieve another account booking while a different standard user gets JSON 403', async () => {
    const owner = await bookingClient('alice');
    const other = await bookingClient('bob');
    const admin = await bookingClient('admin', 'admin');
    const booking = await createFor(owner);
    const path = `/api/bookings/${booking.id}`;
    expect((await admin.agent.get(path).expect(200)).body.booking.id).toBe(booking.id);
    const forbidden = await other.agent.get(path).expect(403).expect('Content-Type', /json/);
    expect(forbidden.body).toEqual({ error: 'Forbidden' });
    await other.agent.get(`/trips/confirmation/${booking.id}`).expect(403);
  });

  test('signed-out collection, single-booking, and page reads are rejected before disclosing data', async () => {
    const owner = await bookingClient('alice');
    const booking = await createFor(owner);
    for (const path of ['/api/bookings', `/api/bookings/${booking.id}`]) {
      const response = await request(app).get(path).expect(401).expect('Content-Type', /json/);
      expect(response.body).toEqual({ error: 'Authentication required' });
    }
    for (const path of ['/bookings', `/trips/confirmation/${booking.id}`]) {
      const response = await request(app).get(path).expect(302);
      expect(response.headers.location).toBe('/login');
    }
  });

  test('malformed references return JSON 400 and missing valid references return JSON 404', async () => {
    const owner = await bookingClient('alice');
    const malformed = await owner.agent.get('/api/bookings/not-a-JR-reference').expect(400);
    expect(malformed.body).toEqual({ error: 'Invalid booking reference' });
    const missing = await owner.agent.get('/api/bookings/JRFFFFFFFFFFFFFFFF').expect(404);
    expect(missing.body).toEqual({ error: 'Booking not found' });
  });

  test('ownership scope applies before pagination and filtering across multiple pages', async () => {
    const alice = await bookingClient('alice');
    const bob = await bookingClient('bob');
    const expected = [];
    for (let index = 0; index < 12; index++) expected.push((await createFor(alice)).id);
    for (let index = 0; index < 4; index++) await createFor(bob);
    const first = await alice.agent.get('/api/bookings?ticketClass=premium').expect(200);
    const second = await alice.agent.get('/api/bookings?ticketClass=premium&page=2').expect(200);
    expect(first.body.pagination).toMatchObject({ totalItems: 12, totalPages: 2, hasNextPage: true });
    expect(second.body.pagination).toMatchObject({ totalItems: 12, totalPages: 2, hasNextPage: false });
    expect([first.body.bookings.length, second.body.bookings.length]).toEqual([10, 2]);
    const actual = [...first.body.bookings, ...second.body.bookings];
    expect(new Set(actual.map((booking) => booking.id))).toEqual(new Set(expected));
    expect(actual.every((booking) => booking.userId === alice.userId)).toBe(true);
  });

  test('role demotion immediately removes the ability to read other accounts bookings', async () => {
    const owner = await bookingClient('alice');
    const admin = await bookingClient('admin', 'admin');
    const booking = await createFor(owner);
    const userRole = await Role.findOne({ name: 'user' });
    await User.updateOne({ _id: admin.userId }, { role: userRole._id });
    expect((await admin.agent.get('/api/bookings')).body.pagination.totalItems).toBe(0);
    await admin.agent.get(`/api/bookings/${booking.id}`).expect(403);
  });

  test('deleting an account revokes booking reads through its existing cookie', async () => {
    const owner = await bookingClient('alice');
    const booking = await createFor(owner);
    await User.deleteOne({ _id: owner.userId });
    await owner.agent.get('/api/bookings').expect(401);
    await owner.agent.get(`/api/bookings/${booking.id}`).expect(401);
  });

  test('a single-record query failure returns a generic JSON 500 without private details', async () => {
    const owner = await bookingClient('alice');
    vi.spyOn(Booking, 'findOne').mockImplementation(() => { throw new Error('private read failure'); });
    const response = await owner.agent.get('/api/bookings/JRFFFFFFFFFFFFFFFF').expect(500).expect('Content-Type', /json/);
    expect(response.body).toEqual({ error: 'Unable to complete request' });
    expect(response.text).not.toContain('private read failure');
  });
});
