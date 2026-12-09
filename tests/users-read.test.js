import { describe, expect, test } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../app.js';
import { createTestUser, loginAs } from './helpers.js';

const unknownId = () => new mongoose.Types.ObjectId().toString();

describe('logged-out visitors', () => {
  test('GET /api/users returns 401', async () => {
    const response = await request(app).get('/api/users');

    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body).toHaveProperty('error');
  });

  test('GET /api/users/:id returns 401', async () => {
    const target = await createTestUser();

    const response = await request(app).get(`/api/users/${target.id}`);

    expect(response.status).toBe(401);
    expect(response.body).toHaveProperty('error');
    expect(JSON.stringify(response.body)).not.toContain(target.email);
  });
});

describe('standard signed-in user', () => {
  test('GET /api/users returns 403', async () => {
    const standard = await createTestUser();
    const agent = await loginAs(standard);

    const response = await agent.get('/api/users');

    expect(response.status).toBe(403);
    expect(response.body).toHaveProperty('error');
    expect(response.body).not.toHaveProperty('data');
  });

  test('GET /api/users/:id returns their own record', async () => {
    const standard = await createTestUser({ displayName: 'Sam Standard' });
    const agent = await loginAs(standard);

    const response = await agent.get(`/api/users/${standard.id}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      _id: standard.id,
      displayName: 'Sam Standard',
      username: standard.username,
      email: standard.email,
      role: { name: 'user' }
    });
  });

  test("GET /api/users/:id for another user returns 403", async () => {
    const standard = await createTestUser();
    const other = await createTestUser();
    const agent = await loginAs(standard);

    const response = await agent.get(`/api/users/${other.id}`);

    expect(response.status).toBe(403);
    expect(response.body).not.toHaveProperty('data');
    expect(JSON.stringify(response.body)).not.toContain(other.email);
    expect(JSON.stringify(response.body)).not.toContain(other.username);
  });
});

describe('administrator', () => {
  test('GET /api/users returns the list and pagination', async () => {
    const admin = await createTestUser({ roleName: 'admin' });
    await createTestUser();
    await createTestUser();
    const agent = await loginAs(admin);

    const response = await agent.get('/api/users');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body.data).toBeInstanceOf(Array);
    expect(response.body.data).toHaveLength(3);
    expect(response.body.pagination).toMatchObject({
      page: 1,
      limit: 10,
      totalUsers: 3,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false
    });
  });

  test("GET /api/users/:id returns another user's record", async () => {
    const admin = await createTestUser({ roleName: 'admin' });
    const target = await createTestUser({ displayName: 'Terry Target' });
    const agent = await loginAs(admin);

    const response = await agent.get(`/api/users/${target.id}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      _id: target.id,
      displayName: 'Terry Target',
      username: target.username,
      email: target.email,
      role: { name: 'user' }
    });
  });

  test('GET /api/users/:id with an unknown id returns 404', async () => {
    const admin = await createTestUser({ roleName: 'admin' });
    const agent = await loginAs(admin);

    const response = await agent.get(`/api/users/${unknownId()}`);

    expect(response.status).toBe(404);
    expect(response.body.errors[0].field).toBe('id');
  });

  test('GET /api/users/:id with a malformed id returns 400', async () => {
    const admin = await createTestUser({ roleName: 'admin' });
    const agent = await loginAs(admin);

    const response = await agent.get('/api/users/not-an-id');

    expect(response.status).toBe(400);
    expect(response.body.errors[0].field).toBe('id');
  });
});

describe('private data is never exposed', () => {
  test('the list response contains no password hash', async () => {
    const admin = await createTestUser({ roleName: 'admin' });
    await createTestUser();
    const agent = await loginAs(admin);

    const response = await agent.get('/api/users');
    const body = JSON.stringify(response.body);

    expect(response.status).toBe(200);
    expect(body).not.toContain('passwordHash');
    expect(body).not.toContain(admin.passwordHash);
    response.body.data.forEach((entry) => {
      expect(Object.keys(entry)).not.toContain('passwordHash');
      expect(Object.keys(entry)).not.toContain('password');
    });
  });

  test('a standard user\'s own record contains no password hash', async () => {
    const standard = await createTestUser();
    const agent = await loginAs(standard);

    const response = await agent.get(`/api/users/${standard.id}`);
    const body = JSON.stringify(response.body);

    expect(response.status).toBe(200);
    expect(body).not.toContain('passwordHash');
    expect(body).not.toContain(standard.passwordHash);
  });

  test('an admin viewing another user sees no password hash', async () => {
    const admin = await createTestUser({ roleName: 'admin' });
    const target = await createTestUser();
    const agent = await loginAs(admin);

    const response = await agent.get(`/api/users/${target.id}`);
    const body = JSON.stringify(response.body);

    expect(response.status).toBe(200);
    expect(body).not.toContain('passwordHash');
    expect(body).not.toContain(target.passwordHash);
  });

  test('responses contain no session or authentication fields', async () => {
    const admin = await createTestUser({ roleName: 'admin' });
    const agent = await loginAs(admin);

    const response = await agent.get(`/api/users/${admin.id}`);
    const body = JSON.stringify(response.body).toLowerCase();

    expect(response.status).toBe(200);
    expect(body).not.toContain('session');
    expect(body).not.toContain('token');
    expect(body).not.toContain('password');
  });
});