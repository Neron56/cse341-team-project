import { beforeEach, describe, expect, test } from 'vitest';
import user from '../src/models/schemas/users.js';
import role from '../src/models/schemas/roles.js';
import { createTestUser, loginAs } from './helpers.js';

const pad = (n) => String(n).padStart(2, '0');

const members = (from, to) =>
  Array.from({ length: to - from + 1 }, (_, index) => `member${pad(from + index)}`);

async function seedUsers() {
  const admin = await createTestUser({
    username: 'admin-login',
    displayName: 'Login Admin',
    email: 'loginadmin@example.com',
    roleName: 'admin'
  });

  const [adminRole, userRole] = await Promise.all([
    role.findOne({ name: 'admin' }).lean(),
    role.findOne({ name: 'user' }).lean()
  ]);

  const members = Array.from({ length: 24 }, (_, index) => {
    const n = index + 1;
    return {
      displayName: `Person ${pad(n)}`,
      username: `member${pad(n)}`,
      email: `member${pad(n)}@example.com`,
      passwordHash: admin.passwordHash,
      role: n <= 11 ? adminRole._id : userRole._id
    };
  });

  members[4].displayName = 'Jason Duglas';
  members[6].email = 'unique.mail@sample.org';

  await user.insertMany(members);
  return admin;
}

let agent;
let sharedHash;

beforeEach(async () => {
  const admin = await seedUsers();
  sharedHash = admin.passwordHash;
  agent = await loginAs(admin);
});

const getUsers = async (params = {}) => {
    const response = await agent.get('/api/users').query(params);
    const body = JSON.stringify(response.body);

    expect(body).not.toContain('passwordHash');
    expect(body).not.toContain(sharedHash);

    return response;
}

const usernames = (response) => response.body.data.map((entry) => entry.username);
const roleNames = (response) => response.body.data.map((entry) => entry.role.name);

describe('pagination', () => {
    test('returns the first page of 10, sorted by username', async () => {
        const response = await getUsers();

        expect(response.status).toBe(200);
        expect(usernames(response)).toEqual(['admin-login', ...members(1, 9)]);
        expect(response.body.pagination).toMatchObject({
            page: 1,
            limit: 10,
            totalUsers: 25,
            totalPages: 3,
            hasNextPage: true,
            hasPreviousPage: false
        });
    });

    test('returns the middle page', async () => {
    const response = await getUsers({ page: 2 });

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(members(10, 19));
    expect(response.body.pagination).toMatchObject({
      page: 2,
      totalUsers: 25,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true
    });
  });

  test('returns a shorter last page', async () => {
    const response = await getUsers({ page: 3 });

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(members(20, 24));
    expect(response.body.pagination).toMatchObject({
      page: 3,
      totalUsers: 25,
      totalPages: 3,
      hasNextPage: false,
      hasPreviousPage: true
    });
  });

  test('respects a custom limit', async () => {
    const response = await getUsers({ limit: 5 });

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(['admin-login', ...members(1, 4)]);
    expect(response.body.pagination).toMatchObject({
      page: 1,
      limit: 5,
      totalUsers: 25,
      totalPages: 5,
      hasNextPage: true,
      hasPreviousPage: false
    });
  });

  test('returns an empty page past the last page', async () => {
    const response = await getUsers({ page: 4 });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.pagination).toMatchObject({
      page: 4,
      totalUsers: 25,
      totalPages: 3,
      hasNextPage: false,
      hasPreviousPage: true
    });
  });

  test('sorts by username in descending order', async () => {
    const response = await getUsers({ sort: 'username', order: 'desc' });

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(members(15, 24).reverse());
  });

  test('sorts by email in descending order', async () => {
    const response = await getUsers({ sort: 'email', order: 'desc', limit: 50 });
    const emails = response.body.data.map((entry) => entry.email);

    expect(response.status).toBe(200);
    expect(emails).toHaveLength(25);
    expect(emails[0]).toBe('unique.mail@sample.org');
    expect(emails).toEqual([...emails].sort().reverse());
  });
});

describe('role filter', () => {
  test('returns only admins', async () => {
    const response = await getUsers({ role: 'admin' });

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(['admin-login', ...members(1, 9)]);
    expect(new Set(roleNames(response))).toEqual(new Set(['admin']));
    expect(response.body.pagination).toMatchObject({
      totalUsers: 12,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false
    });
  });

  test('pages through the filtered results', async () => {
    const response = await getUsers({ role: 'admin', page: 2 });

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(['member10', 'member11']);
    expect(response.body.pagination).toMatchObject({
      page: 2,
      totalUsers: 12,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true
    });
  });

  test('returns only standard users', async () => {
    const response = await getUsers({ role: 'user' });

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(members(12, 21));
    expect(new Set(roleNames(response))).toEqual(new Set(['user']));
    expect(response.body.pagination).toMatchObject({ totalUsers: 13, totalPages: 2 });
  });

  test('the two role totals add up to all users', async () => {
    const admins = await getUsers({ role: 'admin' });
    const standard = await getUsers({ role: 'user' });
    const everyone = await getUsers();

    expect(admins.body.pagination.totalUsers + standard.body.pagination.totalUsers).toBe(
      everyone.body.pagination.totalUsers
    );
  });

  test('treats the role name case-insensitively', async () => {
    const response = await getUsers({ role: 'ADMIN' });

    expect(response.status).toBe(200);
    expect(response.body.pagination.totalUsers).toBe(12);
  });
});

describe('keyword search', () => {
  test('matches part of a username', async () => {
    const response = await getUsers({ search: 'member1' });

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(members(10, 19));
    expect(response.body.pagination).toMatchObject({
      totalUsers: 10,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false
    });
  });

  test('ignores case', async () => {
    const response = await getUsers({ search: 'MEMBER1' });

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(members(10, 19));
  });

  test('matches part of a display name', async () => {
    const response = await getUsers({ search: 'jason' });

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(['member05']);
    expect(response.body.data[0].displayName).toBe('Jason Duglas');
  });

  test('matches part of an email address', async () => {
    const response = await getUsers({ search: 'sample.org' });

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(['member07']);
    expect(response.body.data[0].email).toBe('unique.mail@sample.org');
  });

  test('reports totals for a search that spans several pages', async () => {
    const response = await getUsers({ search: 'example.com' });

    expect(response.status).toBe(200);
    expect(usernames(response)).not.toContain('member07');
    expect(response.body.pagination).toMatchObject({
      totalUsers: 24,
      totalPages: 3,
      hasNextPage: true
    });
  });

  test('matches a dot literally instead of as a wildcard', async () => {
    const response = await getUsers({ search: 'member.' });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.pagination.totalUsers).toBe(0);
  });

  test('handles a parenthesis without an error', async () => {
    const response = await getUsers({ search: '(' });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
  });

  test('combines a role filter with a search', async () => {
    const response = await getUsers({ role: 'admin', search: 'member' });

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(members(1, 10));
    expect(new Set(roleNames(response))).toEqual(new Set(['admin']));
    expect(response.body.pagination).toMatchObject({ totalUsers: 11, totalPages: 2 });
  });

  test('pages through a role filter combined with a search', async () => {
    const response = await getUsers({ role: 'admin', search: 'member', page: 2 });

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(['member11']);
    expect(response.body.pagination).toMatchObject({
      page: 2,
      totalUsers: 11,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true
    });
  });

  test('combines the standard role with a search', async () => {
    const response = await getUsers({ role: 'user', search: 'member1' });

    expect(response.status).toBe(200);
    expect(usernames(response)).toEqual(members(12, 19));
    expect(new Set(roleNames(response))).toEqual(new Set(['user']));
    expect(response.body.pagination.totalUsers).toBe(8);
  });

  test('returns empty results and zeroed metadata when nothing matches', async () => {
    const response = await getUsers({ search: 'zzzzzz' });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.pagination).toMatchObject({
      page: 1,
      totalUsers: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false
    });
  });
});

describe('invalid query values', () => {
  test.each([
    ['page=0', { page: 0 }, 'pagination'],
    ['page=abc', { page: 'abc' }, 'pagination'],
    ['limit=0', { limit: 0 }, 'pagination'],
    ['limit=51', { limit: 51 }, 'pagination'],
    ['sort=banana', { sort: 'banana' }, 'sort'],
    ['order=banana', { order: 'banana' }, 'order'],
    ['role=banana', { role: 'banana' }, 'role'],
    ['a 101-character search', { search: 'a'.repeat(101) }, 'search']
  ])('rejects %s with a 400', async (_label, params, field) => {
    const response = await getUsers(params);

    expect(response.status).toBe(400);
    expect(response.body.errors[0].field).toBe(field);
  });
});