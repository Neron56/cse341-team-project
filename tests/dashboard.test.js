import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, test, vi } from 'vitest';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { JSDOM } from 'jsdom';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';
import * as dashboardModel from '../src/models/dashboard.js';

const password = 'Dashboard-test-password-42';
const email = 'alex+rail@example.test';
let userId;

beforeAll(async () => {
  await mongoose.connect(inject('MONGODB_TEST_URI'), { dbName: 'kizuna-rail-test' });
});

beforeEach(async () => {
  const db = getDb();
  const userRole = await db.collection('roles').findOne({ name: 'user' });
  const adminRole = await db.collection('roles').findOne({ name: 'admin' });
  const passwordHash = await bcrypt.hash(password, 4);
  const result = await db.collection('users').insertOne({
    displayName: '<img src=x onerror=alert(1)> Alex', username: 'alex', email,
    passwordHash, role: userRole._id
  });
  userId = result.insertedId;
  await db.collection('users').insertOne({
    displayName: 'Admin', username: 'admin', email: 'admin@example.test',
    passwordHash, role: adminRole._id
  });
});

afterEach(() => vi.restoreAllMocks());
afterAll(async () => mongoose.disconnect());

const login = async (account = email, expected = '/dashboard') => {
  const agent = request.agent(app);
  await agent.post('/login').type('form').send({ email: account, password })
    .expect(302).expect('Location', expected);
  return agent;
};

const seedBookings = async () => {
  const base = {
    scheduleId: 11, tripId: 'alpine-panorama', ticketClass: 'standard', selectedDay: 'monday',
    createdAt: new Date('2026-11-20T12:00:00Z'), internalNote: 'private'
  };
  await getDb().collection('bookings').insertMany([
    { ...base, id: 'OWN-1', passengers: [{ email, phone: 'private' }] },
    { ...base, id: 'OWN-2', passengers: [{ email: 'other@example.test' }, { email: '  ALEX+RAIL@EXAMPLE.TEST  ' }] },
    { ...base, id: 'OTHER', passengers: [{ email: 'other@example.test' }] },
    { ...base, id: 'REGEX-TRAP', passengers: [{ email: 'alexxxrail@exampleXtest' }] },
    { ...base, id: 'ADMIN', passengers: [{ email: 'admin@example.test' }] }
  ]);
};

describe('user dashboard integration', () => {
  test('protects the page and API with the existing session guards', async () => {
    await request(app).get('/dashboard').expect(302).expect('Location', '/login')
      .expect('Cache-Control', 'no-store');
    const response = await request(app).get('/api/dashboard/bookings').expect(401);
    expect(response.body).toEqual({ error: 'Authentication required' });
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.headers['cache-control']).toBe('no-store');
  });

  test('shows signed-out navigation and rejects an incorrect password', async () => {
    const agent = request.agent(app);
    const page = await agent.get('/login').expect(200);
    const dom = new JSDOM(page.text);
    const links = [...dom.window.document.querySelectorAll('header a')].map((link) => link.getAttribute('href'));
    expect(links).toContain('/login');
    expect(links).toContain('/register');
    expect(links).not.toContain('/logout');
    expect(links).not.toContain('/dashboard');
    expect(links).not.toContain('/adminDashboard');
    dom.window.close();
    await agent.post('/login').type('form').send({ email, password: 'wrong' }).expect(302).expect('Location', '/login');
    await agent.get('/api/dashboard/bookings').expect(401);
  });

  test('renders an escaped welcome, management links, and a data-free shell after user login', async () => {
    await seedBookings();
    const agent = await login();
    const page = await agent.get('/dashboard').expect(200).expect('Cache-Control', 'no-store');
    const dom = new JSDOM(page.text);
    const doc = dom.window.document;
    expect(doc.querySelector('h1').textContent).toContain('<img src=x onerror=alert(1)> Alex');
    expect(doc.querySelector('h1 img')).toBeNull();
    expect(doc.querySelector('a[href="/bookings-admin"]')).not.toBeNull();
    expect(doc.querySelector('a[href="/admin/users"]')).not.toBeNull();
    expect(doc.querySelector('header a[href="/dashboard"]')).not.toBeNull();
    expect(doc.querySelector('header a[href="/logout"]')).not.toBeNull();
    expect(doc.querySelector('header a[href="/login"]')).toBeNull();
    expect(doc.querySelector('header a[href="/register"]')).toBeNull();
    expect(doc.querySelector('header a[href="/adminDashboard"]')).toBeNull();
    expect(doc.querySelector('#dashboard-bookings').children).toHaveLength(0);
    expect(doc.querySelector('script[src="/js/dashboard.js"]')).not.toBeNull();
    expect(page.text).not.toContain('OWN-1');
    dom.window.close();
  });

  test('returns every matching booking, including secondary passengers, without contact or internal fields', async () => {
    await seedBookings();
    const agent = await login();
    const response = await agent.get('/api/dashboard/bookings').expect(200).expect('Cache-Control', 'no-store');
    expect(response.body.bookings.map((booking) => booking.id).sort()).toEqual(['OWN-1', 'OWN-2']);
    expect(response.body.bookings[0]).toEqual({
      id: 'OWN-2', scheduleId: 11, tripId: 'alpine-panorama', ticketClass: 'standard',
      selectedDay: 'monday', createdAt: '2026-11-20T12:00:00.000Z'
    });
  });

  test('redirects admins to their dashboard and still scopes the personal API to their email', async () => {
    await seedBookings();
    const agent = await login('admin@example.test', '/adminDashboard');
    const page = await agent.get('/adminDashboard').expect(200);
    const dom = new JSDOM(page.text);
    expect(dom.window.document.querySelector('header a[href="/adminDashboard"]')).not.toBeNull();
    expect(dom.window.document.querySelector('header a[href="/dashboard"]')).toBeNull();
    expect(dom.window.document.querySelector('header a[href="/login"]')).toBeNull();
    expect(dom.window.document.querySelector('header a[href="/register"]')).toBeNull();
    dom.window.close();
    const response = await agent.get('/api/dashboard/bookings').expect(200);
    expect(response.body.bookings.map((booking) => booking.id)).toEqual(['ADMIN']);
  });

  test('returns an empty list when no bookings match', async () => {
    const agent = await login();
    expect((await agent.get('/api/dashboard/bookings').expect(200)).body).toEqual({ bookings: [] });
  });

  test('rejects identity and role query overrides', async () => {
    const agent = await login();
    for (const query of ['email=other@example.test', 'role=admin', 'userId=other', 'email[$ne]=x']) {
      await agent.get(`/api/dashboard/bookings?${query}`).expect(400);
    }
  });

  test('uses the current database email after an account changes', async () => {
    await seedBookings();
    const agent = await login();
    await getDb().collection('users').updateOne({ _id: userId }, { $set: { email: 'updated@example.test' } });
    const response = await agent.get('/api/dashboard/bookings').expect(200);
    expect(response.body.bookings).toEqual([]);
  });

  test('denies a session whose user has been deleted', async () => {
    const agent = await login();
    await getDb().collection('users').deleteOne({ _id: userId });
    await agent.get('/api/dashboard/bookings').expect(401);
  });

  test('returns a generic JSON error when the database query fails', async () => {
    const agent = await login();
    vi.spyOn(dashboardModel, 'findDashboardBookings').mockRejectedValueOnce(new Error('private connection details'));
    const response = await agent.get('/api/dashboard/bookings').expect(500);
    expect(response.body).toEqual({ error: 'Unable to load your bookings.' });
  });

  test('logout removes access and ordinary users cannot open the admin dashboard', async () => {
    const agent = await login();
    await agent.get('/adminDashboard').expect(403);
    await agent.get('/logout').expect(302).expect('Location', '/login');
    await agent.get('/dashboard').expect(302).expect('Location', '/login');
    await agent.get('/api/dashboard/bookings').expect(401);
  });
});
