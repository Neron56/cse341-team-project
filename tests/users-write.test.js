import { describe, expect, test } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import app from '../app.js';
import user from '../src/models/schemas/users.js';
import { createTestUser, loginAs } from './helpers.js';

const unknownId = () => new mongoose.Types.ObjectId().toString();
const findStored = (id) => user.findById(id).lean();

describe('registration (POST /register)', () => {
  test('creates a user with the default role and a hashed password', async () => {
    const response = await request(app).post('/register').type('form').send({
      displayName: 'New Person',
      username: 'newperson',
      email: 'newperson@example.com',
      password: 'a-good-password'
    });

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/');

    const stored = await user.findOne({ email: 'newperson@example.com' }).populate('role').lean();
    expect(stored).not.toBeNull();
    expect(stored.username).toBe('newperson');
    expect(stored.displayName).toBe('New Person');
    expect(stored.role.name).toBe('user');
    expect(stored.passwordHash).not.toBe('a-good-password');
    expect(await bcrypt.compare('a-good-password', stored.passwordHash)).toBe(true);
  });

  test('rejects a duplicate username', async () => {
    await createTestUser({ username: 'taken', email: 'first@example.com' });

    const response = await request(app).post('/register').type('form').send({
      username: 'taken',
      email: 'second@example.com',
      password: 'a-good-password'
    });

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/register');
    expect(await user.countDocuments({ username: 'taken' })).toBe(1);
    expect(await user.countDocuments({ email: 'second@example.com' })).toBe(0);
  });

  test('rejects a duplicate email', async () => {
    await createTestUser({ username: 'first', email: 'shared@example.com' });

    const response = await request(app).post('/register').type('form').send({
      username: 'second',
      email: 'shared@example.com',
      password: 'a-good-password'
    });

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/register');
    expect(await user.countDocuments({ email: 'shared@example.com' })).toBe(1);
    expect(await user.countDocuments({ username: 'second' })).toBe(0);
  });

  test('rejects a registration with missing fields', async () => {
    const response = await request(app).post('/register').type('form').send({
      username: 'nopassword',
      email: 'nopassword@example.com'
    });

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/register');
    expect(await user.countDocuments({ username: 'nopassword' })).toBe(0);
  });
});

describe('update (PATCH /api/users/:id)', () => {
  test('returns 401 when logged out', async () => {
    const target = await createTestUser({ displayName: 'Original' });

    const response = await request(app)
      .patch(`/api/users/${target.id}`)
      .send({ displayName: 'Changed' });

    expect(response.status).toBe(401);
    expect((await findStored(target.id)).displayName).toBe('Original');
  });

  test('lets a standard user update their own record', async () => {
    const standard = await createTestUser({ displayName: 'Before' });
    const agent = await loginAs(standard);

    const response = await agent
      .patch(`/api/users/${standard.id}`)
      .send({ displayName: 'After', email: 'after@example.com' });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      _id: standard.id,
      displayName: 'After',
      email: 'after@example.com'
    });
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
    expect(JSON.stringify(response.body)).not.toContain(standard.passwordHash);

    const stored = await findStored(standard.id);
    expect(stored.displayName).toBe('After');
    expect(stored.email).toBe('after@example.com');
  });

  test("returns 403 when a standard user updates someone else's record", async () => {
    const standard = await createTestUser();
    const other = await createTestUser({ displayName: 'Untouched' });
    const agent = await loginAs(standard);

    const response = await agent
      .patch(`/api/users/${other.id}`)
      .send({ displayName: 'Hacked' });

    expect(response.status).toBe(403);
    expect((await findStored(other.id)).displayName).toBe('Untouched');
  });

  test("lets an admin update another user's record", async () => {
    const admin = await createTestUser({ roleName: 'admin' });
    const target = await createTestUser({ displayName: 'Old Name' });
    const agent = await loginAs(admin);

    const response = await agent
      .patch(`/api/users/${target.id}`)
      .send({ displayName: 'New Name' });

    expect(response.status).toBe(200);
    expect(response.body.data.displayName).toBe('New Name');
    expect(JSON.stringify(response.body)).not.toContain(target.passwordHash);
    expect((await findStored(target.id)).displayName).toBe('New Name');
  });

  test('rejects a role field and leaves the record unchanged', async () => {
    const admin = await createTestUser({ roleName: 'admin' });
    const target = await createTestUser();
    const before = await findStored(target.id);
    const agent = await loginAs(admin);

    const response = await agent
      .patch(`/api/users/${target.id}`)
      .send({ displayName: 'Whatever', role: 'admin' });

    expect(response.status).toBe(400);
    expect(response.body.errors.map((e) => e.field)).toContain('role');
    expect(await findStored(target.id)).toEqual(before);
  });

  test('rejects a password field and leaves the record unchanged', async () => {
    const standard = await createTestUser();
    const before = await findStored(standard.id);
    const agent = await loginAs(standard);

    const response = await agent
      .patch(`/api/users/${standard.id}`)
      .send({ password: 'new-password' });

    expect(response.status).toBe(400);
    expect(response.body.errors.map((e) => e.field)).toContain('password');
    expect(await findStored(standard.id)).toEqual(before);
  });

  test('rejects an invalid email', async () => {
    const standard = await createTestUser();
    const before = await findStored(standard.id);
    const agent = await loginAs(standard);

    const response = await agent
      .patch(`/api/users/${standard.id}`)
      .send({ email: 'not-an-email' });

    expect(response.status).toBe(400);
    expect(response.body.errors[0].field).toBe('email');
    expect(await findStored(standard.id)).toEqual(before);
  });

  test('rejects a blank display name', async () => {
    const standard = await createTestUser();
    const before = await findStored(standard.id);
    const agent = await loginAs(standard);

    const response = await agent
      .patch(`/api/users/${standard.id}`)
      .send({ displayName: '   ' });

    expect(response.status).toBe(400);
    expect(response.body.errors[0].field).toBe('displayName');
    expect(await findStored(standard.id)).toEqual(before);
  });

  test('rejects an empty body', async () => {
    const standard = await createTestUser();
    const agent = await loginAs(standard);

    const response = await agent.patch(`/api/users/${standard.id}`).send({});

    expect(response.status).toBe(400);
    expect(response.body.errors[0].field).toBe('body');
  });

  test('returns 409 for an email that belongs to another user', async () => {
    const standard = await createTestUser({ email: 'mine@example.com' });
    await createTestUser({ email: 'theirs@example.com' });
    const agent = await loginAs(standard);

    const response = await agent
      .patch(`/api/users/${standard.id}`)
      .send({ email: 'theirs@example.com' });

    expect(response.status).toBe(409);
    expect(response.body.errors[0].field).toBe('email');
    expect((await findStored(standard.id)).email).toBe('mine@example.com');
  });

  test('returns 404 for an unknown id', async () => {
    const admin = await createTestUser({ roleName: 'admin' });
    const agent = await loginAs(admin);

    const response = await agent
      .patch(`/api/users/${unknownId()}`)
      .send({ displayName: 'Nobody' });

    expect(response.status).toBe(404);
    expect(response.body.errors[0].field).toBe('id');
  });

  test('returns 400 for a malformed id', async () => {
    const admin = await createTestUser({ roleName: 'admin' });
    const agent = await loginAs(admin);

    const response = await agent
      .patch('/api/users/not-an-id')
      .send({ displayName: 'Nobody' });

    expect(response.status).toBe(400);
    expect(response.body.errors[0].field).toBe('id');
  });

  test('stores the email in lowercase', async () => {
    const standard = await createTestUser();
    const agent = await loginAs(standard);

    const response = await agent
      .patch(`/api/users/${standard.id}`)
      .send({ email: '  Mixed.Case@Example.COM ' });

    expect(response.status).toBe(200);
    expect((await findStored(standard.id)).email).toBe('mixed.case@example.com');
  });
});

describe('delete (DELETE /api/users/:id)', () => {
  test('returns 401 when logged out', async () => {
    const target = await createTestUser();

    const response = await request(app).delete(`/api/users/${target.id}`);

    expect(response.status).toBe(401);
    expect(await findStored(target.id)).not.toBeNull();
  });

  test('returns 403 when a standard user deletes their own record', async () => {
    const standard = await createTestUser();
    const agent = await loginAs(standard);

    const response = await agent.delete(`/api/users/${standard.id}`);

    expect(response.status).toBe(403);
    expect(await findStored(standard.id)).not.toBeNull();
  });

  test("returns 403 when a standard user deletes someone else's record", async () => {
    const standard = await createTestUser();
    const other = await createTestUser();
    const agent = await loginAs(standard);

    const response = await agent.delete(`/api/users/${other.id}`);

    expect(response.status).toBe(403);
    expect(await findStored(other.id)).not.toBeNull();
  });

  test("lets an admin delete another user's record", async () => {
    const admin = await createTestUser({ roleName: 'admin' });
    const target = await createTestUser();
    const bystander = await createTestUser();
    const agent = await loginAs(admin);

    const response = await agent.delete(`/api/users/${target.id}`);

    expect(response.status).toBe(200);
    expect(await findStored(target.id)).toBeNull();
    expect(await findStored(bystander.id)).not.toBeNull();
    expect(await findStored(admin.id)).not.toBeNull();

    expect((await agent.get('/api/users')).status).toBe(200);
  });

  test('deletes an admin who deletes their own account and ends the session', async () => {
    const admin = await createTestUser({ roleName: 'admin' });
    const other = await createTestUser();
    const agent = await loginAs(admin);

    const response = await agent.delete(`/api/users/${admin.id}`);

    expect(response.status).toBe(200);
    expect(await findStored(admin.id)).toBeNull();
    expect(await findStored(other.id)).not.toBeNull();

    expect((await agent.get('/api/users')).status).toBe(401);
  });

  test('returns 404 for an unknown id and leaves other records alone', async () => {
    const admin = await createTestUser({ roleName: 'admin' });
    const other = await createTestUser();
    const agent = await loginAs(admin);

    const response = await agent.delete(`/api/users/${unknownId()}`);

    expect(response.status).toBe(404);
    expect(await findStored(other.id)).not.toBeNull();
    expect((await agent.get('/api/users')).status).toBe(200);
  });

  test('returns 400 for a malformed id', async () => {
    const admin = await createTestUser({ roleName: 'admin' });
    const other = await createTestUser();
    const agent = await loginAs(admin);

    const response = await agent.delete('/api/users/not-an-id');

    expect(response.status).toBe(400);
    expect(response.body.errors[0].field).toBe('id');
    expect(await findStored(other.id)).not.toBeNull();
  });
});