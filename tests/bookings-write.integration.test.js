import { afterEach, describe, expect, test, vi } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import Booking from '../src/models/schemas/bookings.js';
import { getDb } from '../src/db/connect.js';
import { bookingClient, seededBookingInput } from './helpers/bookings-auth.js';

const stored = (id) => getDb().collection('bookings').findOne({ id });
const createFor = async (client) => {
  const input = await seededBookingInput();
  return client.agent.post('/api/bookings').send(input).expect(201);
};
afterEach(() => vi.restoreAllMocks());

describe('W06 real booking writes and persisted results', () => {
  test('JSON create returns 201/Location and saves seeded references, both passengers, and server ownership', async () => {
    const owner = await bookingClient('alice');
    const input = await seededBookingInput();
    input.passengers.push({ firstName: 'Second', lastName: 'Rider', email: 'second@example.test', phone: '+1 202-555-0102' });
    const response = await owner.agent.post('/api/bookings').send(input).expect(201).expect('Content-Type', /json/);
    const booking = response.body.booking;
    expect(booking.id).toMatch(/^JR[0-9A-F]{16}$/);
    expect(response.headers.location).toBe(`/api/bookings/${booking.id}`);
    expect(booking.userId).toBe(owner.userId);
    const document = await stored(booking.id);
    const schedule = await getDb().collection('schedules').findOne({ id: input.scheduleId });
    expect(document).toMatchObject({ id: booking.id, tripId: schedule.tripId, ...input });
    expect(document.userId.toString()).toBe(owner.userId);
    expect(document.createdAt).toBeInstanceOf(Date);
    expect(document.updatedAt).toBeInstanceOf(Date);
    expect(document.passengers).toEqual(input.passengers);
    expect(await getDb().collection('bookings').countDocuments()).toBe(1);
  });

  test('owner PATCH persists new class/day/passengers and preserves identity and creation date', async () => {
    const owner = await bookingClient('alice');
    const created = await createFor(owner);
    const id = created.body.booking.id;
    const before = await stored(id);
    const schedule = await getDb().collection('schedules').findOne({ id: before.scheduleId });
    const ticket = await getDb().collection('ticketClasses').findOne({ class: 'first' });
    const changes = {
      ticketClass: ticket.class, selectedDay: schedule.daysOfWeek[1],
      passengers: [{ firstName: 'Changed', lastName: 'Rider', email: 'changed@example.test', phone: '+1 202-555-0103' }]
    };
    const updated = await owner.agent.patch(created.headers.location).send(changes).expect(200);
    expect(updated.body.booking).toMatchObject({ id, userId: owner.userId, ...changes });
    const after = await stored(id);
    expect(after).toMatchObject(changes);
    expect(after.userId).toEqual(before.userId);
    expect(after.id).toBe(before.id);
    expect(after.createdAt).toEqual(before.createdAt);
    expect(after.updatedAt.getTime()).toBeGreaterThanOrEqual(before.updatedAt.getTime());
  });

  test('changing schedule derives and saves the real trip rather than retaining the previous trip', async () => {
    const owner = await bookingClient('alice');
    const created = await createFor(owner);
    const trip = await getDb().collection('trips').findOne({ id: 'coastal-breeze' });
    const schedule = await getDb().collection('schedules').findOne({ tripId: trip.id, status: true });
    const response = await owner.agent.patch(created.headers.location).send({ scheduleId: schedule.id, selectedDay: schedule.daysOfWeek[0] }).expect(200);
    expect(response.body.booking.tripId).toBe(trip.id);
    expect(await stored(created.body.booking.id)).toMatchObject({ tripId: trip.id, scheduleId: schedule.id });
  });

  test('admin can update and delete another account booking without changing its owner', async () => {
    const owner = await bookingClient('alice');
    const admin = await bookingClient('admin', 'admin');
    const created = await createFor(owner);
    await admin.agent.patch(created.headers.location).send({ ticketClass: 'first' }).expect(200);
    expect((await stored(created.body.booking.id)).userId.toString()).toBe(owner.userId);
    expect((await stored(created.body.booking.id)).ticketClass).toBe('first');
    const removed = await admin.agent.delete(created.headers.location).expect(200).expect('Content-Type', /json/);
    expect(removed.body).toEqual({ deletedId: created.body.booking.id });
    expect(await stored(created.body.booking.id)).toBeNull();
  });

  test.each(['alice', 'admin'])('%s can delete an own booking and a later read confirms it is gone', async (name) => {
    const client = await bookingClient(name, name === 'admin' ? 'admin' : 'user');
    const created = await createFor(client);
    const response = await client.agent.delete(created.headers.location).expect(200);
    expect(response.body.deletedId).toBe(created.body.booking.id);
    expect(await stored(created.body.booking.id)).toBeNull();
    await client.agent.get(created.headers.location).expect(404);
  });

  test.each(['patch', 'delete'])('another standard user cannot %s a booking or change persisted state', async (method) => {
    const owner = await bookingClient('alice');
    const other = await bookingClient('bob');
    const created = await createFor(owner);
    const before = await stored(created.body.booking.id);
    const response = await other.agent[method](created.headers.location).send({ ticketClass: 'first' }).expect(403);
    expect(response.body).toEqual({ error: 'Forbidden' });
    expect(await stored(created.body.booking.id)).toEqual(before);
  });

  test.each(['post', 'patch', 'delete'])('signed-out %s is JSON 401 and cannot create or mutate data', async (method) => {
    const owner = await bookingClient('alice');
    const created = await createFor(owner);
    const before = await getDb().collection('bookings').find({}).toArray();
    const path = method === 'post' ? '/api/bookings' : created.headers.location;
    const response = await request(app)[method](path).send(await seededBookingInput()).expect(401).expect('Content-Type', /json/);
    expect(response.body).toEqual({ error: 'Authentication required' });
    expect(await getDb().collection('bookings').find({}).toArray()).toEqual(before);
  });

  test.each([
    ['missing passengers', { passengers: undefined }], ['empty passengers', { passengers: [] }],
    ['too many passengers', { passengers: Array(9).fill({ firstName: 'Test', lastName: 'Rider', email: 'test@example.test', phone: '123' }) }],
    ['missing name', { passengers: [{ firstName: ' ', lastName: 'Rider', email: 'test@example.test', phone: '123' }] }],
    ['bad email', { passengers: [{ firstName: 'Test', lastName: 'Rider', email: 'invalid', phone: '123' }] }],
    ['null passenger', { passengers: [null] }], ['unknown class', { ticketClass: 'vip' }],
    ['query operator', { scheduleId: { $ne: null } }]
  ])('invalid creation (%s) returns 400 without inserting', async (label, changes) => {
    const owner = await bookingClient('alice');
    await owner.agent.post('/api/bookings').send({ ...await seededBookingInput(), ...changes }).expect(400);
    expect(await getDb().collection('bookings').countDocuments()).toBe(0);
  });

  test('unavailable schedules and unsupported schedule days do not create bookings', async () => {
    const owner = await bookingClient('alice');
    const input = await seededBookingInput();
    const inactive = await getDb().collection('schedules').findOne({ status: false });
    const schedule = await getDb().collection('schedules').findOne({ id: input.scheduleId });
    const unavailableDay = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].find((day) => !schedule.daysOfWeek.includes(day));
    expect(inactive).not.toBeNull();
    expect(unavailableDay).toBeTruthy();
    await owner.agent.post('/api/bookings').send({ ...input, scheduleId: inactive.id }).expect(404);
    await owner.agent.post('/api/bookings').send({ ...input, scheduleId: Number.MAX_SAFE_INTEGER }).expect(404);
    await owner.agent.post('/api/bookings').send({ ...input, selectedDay: unavailableDay }).expect(400);
    expect(await getDb().collection('bookings').countDocuments()).toBe(0);
  });

  test.each(['userId', 'id', 'createdAt', 'tripId', 'role', '$set'])('create/PATCH reject server-owned or unknown %s fields', async (field) => {
    const owner = await bookingClient('alice');
    const other = await bookingClient('bob');
    const input = await seededBookingInput();
    const created = await owner.agent.post('/api/bookings').send(input).expect(201);
    const before = await stored(created.body.booking.id);
    const values = { userId: other.userId, id: 'JRFORGED', createdAt: '2000-01-01', tripId: 'forged-trip', role: 'admin', $set: { userId: other.userId } };
    await owner.agent.post('/api/bookings').send({ ...input, [field]: values[field] }).expect(400);
    await owner.agent.patch(created.headers.location).send({ [field]: values[field] }).expect(400);
    expect(await stored(created.body.booking.id)).toEqual(before);
    expect(await getDb().collection('bookings').countDocuments()).toBe(1);
  });

  test.each([
    {}, { passengers: [] }, { passengers: [null] }, { ticketClass: 'vip' },
    { passengers: [{ firstName: 'Test', lastName: 'Rider', email: 'invalid', phone: '123' }] }
  ].map((changes) => [changes]))('invalid PATCH %j returns 400 without a partial update', async (changes) => {
    const owner = await bookingClient('alice');
    const created = await createFor(owner);
    const before = await stored(created.body.booking.id);
    await owner.agent.patch(created.headers.location).send(changes).expect(400);
    expect(await stored(created.body.booking.id)).toEqual(before);
  });

  test.each(['patch', 'delete'])('%s of a missing booking is 404 and never upserts a document', async (method) => {
    const owner = await bookingClient('alice');
    await owner.agent[method]('/api/bookings/JRMISSINGWRITE').send({ ticketClass: 'first' }).expect(404);
    expect(await getDb().collection('bookings').countDocuments()).toBe(0);
  });

  test.each([
    ['create', 'post', 'create'], ['findOneAndUpdate', 'patch', 'update'], ['findOneAndDelete', 'delete', 'delete']
  ])('%s failure returns generic JSON 500 and leaves the database unchanged', async (modelMethod, method, action) => {
    const owner = await bookingClient('alice');
    const created = await createFor(owner);
    const before = await getDb().collection('bookings').find({}).toArray();
    vi.spyOn(Booking, modelMethod).mockImplementation(() => { throw new Error('private write failure'); });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const path = method === 'post' ? '/api/bookings' : created.headers.location;
    const body = method === 'post' ? await seededBookingInput() : { ticketClass: 'first' };
    const response = await owner.agent[method](path).send(body).expect(500).expect('Content-Type', /json/);
    expect(response.body).toEqual({ error: `Failed to ${action} booking` });
    expect(response.text).not.toContain('private write failure');
    expect(await getDb().collection('bookings').find({}).toArray()).toEqual(before);
  });
});
