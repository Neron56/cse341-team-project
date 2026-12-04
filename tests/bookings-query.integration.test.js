import { beforeAll, beforeEach, describe, expect, inject, test } from 'vitest';
import mongoose from 'mongoose';
import { getDb } from '../src/db/connect.js';
import { bookingReference, insertBookingRecords } from './helpers/booking-records.js';
import { adminClient, bookingClient } from './helpers/bookings-auth.js';

let browser;
beforeEach(async () => { browser = await adminClient(); });

beforeAll(() => {
  // Guard the actual shared connection before any of this file's fixture writes.
  const uri = inject('MONGODB_TEST_URI');
  expect(uri).toMatch(/^mongodb:\/\/127\.0\.0\.1:/);
  expect(mongoose.connection.host).toBe('127.0.0.1');
  expect(mongoose.connection.port).toBe(Number(new URL(uri).port));
  expect(getDb().databaseName).toBe('kizuna-rail-test');
});

const ids = (response) => response.body.bookings.map((booking) => booking.id);
const expectPage = (body, page, totalItems, limit = 10) => {
  expect(body.pagination).toEqual({
    page, limit, totalItems, totalPages: Math.ceil(totalItems / limit),
    hasPreviousPage: totalItems > 0 && page > 1,
    hasNextPage: page < Math.ceil(totalItems / limit)
  });
};

describe('W06 bookings pagination and filter endpoint integration', () => {
  test('standard-user combined-filter totals exclude another owner even across pages', async () => {
    const owner = await bookingClient('alice');
    const other = await bookingClient('bob');
    const own = await insertBookingRecords(Array.from({ length: 12 }, (_, index) => ({
      createdAt: new Date(Date.UTC(2026, 11, 4, 0, index)), ticketClass: 'premium'
    })), { userId: owner.userId });
    await insertBookingRecords(Array.from({ length: 4 }, (_, index) => ({
      createdAt: new Date(Date.UTC(2026, 11, 4, 0, index)), ticketClass: 'premium'
    })), { userId: other.userId, startIndex: 100 });
    const query = 'ticketClass=premium&startDate=2026-12-04&endDate=2026-12-04';
    const first = await owner.agent.get(`/api/bookings?${query}`).expect(200);
    const second = await owner.agent.get(`/api/bookings?${query}&page=2`).expect(200);
    expectPage(first.body, 1, 12);
    expectPage(second.body, 2, 12);
    expect([first.body.bookings.length, second.body.bookings.length]).toEqual([10, 2]);
    const actual = [...first.body.bookings, ...second.body.bookings];
    expect(new Set(actual.map((booking) => booking.id))).toEqual(new Set(own.map((booking) => booking.id)));
    expect(actual.every((booking) => booking.userId === owner.userId)).toBe(true);
  });

  test('default pages return every booking exactly once in newest-first order with complete metadata', async () => {
    await insertBookingRecords(Array.from({ length: 31 }, (_, index) => ({ createdAt: new Date(Date.UTC(2026, 11, 1, index)) })));
    const actual = [];
    for (const page of [1, 2, 3, 4]) {
      const response = await browser.get(`/api/bookings?page=${page}`).expect(200).expect('Content-Type', /json/);
      expect(response.body.bookings).toHaveLength(page === 4 ? 1 : 10);
      expectPage(response.body, page, 31);
      expect(response.body.sort).toEqual({ by: 'createdAt', order: 'desc' });
      expect(response.body.filters).toEqual({ ticketClass: null, startDate: null, endDate: null });
      actual.push(...ids(response));
    }
    expect(actual).toEqual(Array.from({ length: 31 }, (_, index) => bookingReference(30 - index)));
    expect(new Set(actual).size).toBe(31);
  });

  test('ticket-class filtering keeps correct records and totals across three pages', async () => {
    const records = Array.from({ length: 34 }, (_, index) => ({
      createdAt: new Date(Date.UTC(2026, 11, 1, 0, index)),
      ticketClass: index < 26 ? 'premium' : index < 31 ? 'standard' : 'first'
    }));
    await insertBookingRecords(records);
    const actual = [];
    for (const page of [1, 2, 3]) {
      const response = await browser.get(`/api/bookings?ticketClass=premium&page=${page}`).expect(200);
      expectPage(response.body, page, 26);
      expect(response.body.bookings).toHaveLength(page === 3 ? 6 : 10);
      expect(response.body.bookings.every((booking) => booking.ticketClass === 'premium')).toBe(true);
      expect(response.body.filters).toEqual({ ticketClass: 'premium', startDate: null, endDate: null });
      actual.push(...ids(response));
    }
    expect(actual).toEqual(Array.from({ length: 26 }, (_, index) => bookingReference(25 - index)));
    expect(await getDb().collection('bookings').countDocuments()).toBe(34);
  });

  test('booking-date filters include the full UTC day and paginate only the matching boundary records', async () => {
    await insertBookingRecords([
      { createdAt: '2026-12-03T23:59:59.999Z' },
      { createdAt: '2026-12-04T00:00:00.000Z' },
      { createdAt: '2026-12-04T12:00:00.000Z' },
      { createdAt: '2026-12-04T23:59:59.999Z' },
      { createdAt: '2026-12-05T00:00:00.000Z' }
    ]);
    const query = 'startDate=2026-12-04&endDate=2026-12-04&limit=2';
    const first = await browser.get(`/api/bookings?${query}`).expect(200);
    const second = await browser.get(`/api/bookings?${query}&page=2`).expect(200);
    expect(ids(first)).toEqual([bookingReference(3), bookingReference(2)]);
    expect(ids(second)).toEqual([bookingReference(1)]);
    expectPage(first.body, 1, 3, 2);
    expectPage(second.body, 2, 3, 2);
    expect(second.body.filters).toEqual({ ticketClass: null, startDate: '2026-12-04', endDate: '2026-12-04' });
  });

  test('combines class, date bounds, and ascending sort before applying the page limit', async () => {
    await insertBookingRecords([
      { createdAt: '2026-12-01T12:00:00Z' },
      { createdAt: '2026-12-02T00:00:00Z' },
      { createdAt: '2026-12-02T09:00:00Z', ticketClass: 'first' },
      { createdAt: '2026-12-02T12:00:00Z' },
      { createdAt: '2026-12-03T12:00:00Z', ticketClass: 'standard' },
      { createdAt: '2026-12-03T23:59:59.999Z' },
      { createdAt: '2026-12-04T00:00:00Z' }
    ]);
    const query = 'ticketClass=premium&startDate=2026-12-02&endDate=2026-12-03&sort=asc&limit=2';
    const first = await browser.get(`/api/bookings?${query}`).expect(200);
    const second = await browser.get(`/api/bookings?${query}&page=2`).expect(200);
    expect(ids(first)).toEqual([bookingReference(1), bookingReference(3)]);
    expect(ids(second)).toEqual([bookingReference(5)]);
    expectPage(first.body, 1, 3, 2);
    expectPage(second.body, 2, 3, 2);
    expect(first.body.sort).toEqual({ by: 'createdAt', order: 'asc' });
    expect(second.body.filters).toEqual({ ticketClass: 'premium', startDate: '2026-12-02', endDate: '2026-12-03' });
  });

  test('no matching filters return zero metadata even though other bookings exist', async () => {
    await insertBookingRecords([{ createdAt: '2026-12-04T12:00:00Z' }]);
    const response = await browser.get('/api/bookings?ticketClass=first&startDate=2027-01-01').expect(200);
    expect(response.body.bookings).toEqual([]);
    expectPage(response.body, 1, 0);
    expect(response.body.filters).toEqual({ ticketClass: 'first', startDate: '2027-01-01', endDate: null });
    expect(await getDb().collection('bookings').countDocuments()).toBe(1);
  });

  test('an out-of-range filtered page keeps the requested page and accurate matching totals', async () => {
    await insertBookingRecords([{ createdAt: '2026-12-04T12:00:00Z', ticketClass: 'first' }]);
    const response = await browser.get('/api/bookings?ticketClass=first&page=2').expect(200);
    expect(response.body.bookings).toEqual([]);
    expectPage(response.body, 2, 1);
  });

  test.each(['page=0', 'limit=101', 'ticketClass=vip', 'startDate=2026-02-30', 'startDate=2026-12-05&endDate=2026-12-04'])
  ('invalid query %s returns JSON 400 and leaves booking data unchanged', async (query) => {
    await insertBookingRecords([{ createdAt: '2026-12-04T12:00:00Z' }]);
    const before = await getDb().collection('bookings').find({}).toArray();
    const response = await browser.get(`/api/bookings?${query}`).expect(400).expect('Content-Type', /json/);
    expect(response.body.error).toEqual(expect.any(String));
    expect(await getDb().collection('bookings').find({}).toArray()).toEqual(before);
  });
});
