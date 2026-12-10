import bcrypt from 'bcrypt';
import request from 'supertest';
import { expect } from 'vitest';
import app from '../app.js';
import user from '../src/models/schemas/users.js';
import role from '../src/models/schemas/roles.js';

export const TEST_PASSWORD = 'test';

const passwordHash = await bcrypt.hash(TEST_PASSWORD, 4);

let counter = 0;

export async function createTestUser({
  username,
  email,
  displayName,
  roleName = 'user'
} = {}) {
  counter += 1;

  const roleDocument = await role.findOne({ name: roleName });
  if (!roleDocument) {
    throw new Error(`Role "${roleName}" is not seeded in the test database.`);
  }

  const created = await user.create({
    displayName: displayName ?? `Test User ${counter}`,
    username: username ?? `testuser${counter}`,
    email: email ?? `testuser${counter}@example.com`,
    passwordHash,
    role: roleDocument._id
  });

  return {
    id: String(created._id),
    username: created.username,
    email: created.email,
    displayName: created.displayName,
    passwordHash
  };
}

export async function loginAs(testUser) {
  const agent = request.agent(app);

  const response = await agent
    .post('/login')
    .type('form')
    .send({ email: testUser.email, password: TEST_PASSWORD });

  expect(response.status).toBe(302);
  expect(response.headers.location).toBe('/');

  return agent;
}