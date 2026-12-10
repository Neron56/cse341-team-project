# Spec: Single-User Endpoint and Read Tests

## Requirements checklist
| Requirement | Where it's met |
|---|---|
| Test the endpoint that returns users | `GET /api/users` tests in `tests/users-read.test.js` |
| Test the endpoint that returns one user | `GET /api/users/:id` (new) and its tests |
| Verify behavior for an administrator and a standard signed-in user | Separate groups of tests for each role, plus logged-out visitors |
| Confirm responses don't expose password hashes or private authentication data | "private data is never exposed" tests |

## API: `GET /api/users/:id`
Requires login. A standard user can request only their own id, and an admin can request any id.

| Request | Status | Body |
|---|---|---|
| Logged out | 401 | `{ error }` |
| Standard user, own id | 200 | `{ data: user }` |
| Standard user, another user's id | 403 | `{ error }`, with no user data |
| Admin, existing id | 200 | `{ data: user }` |
| Admin, valid but unknown id | 404 | `{ errors: [{ field: 'id', message }] }` |
| Any logged-in user, malformed id | 400 (for an admin) | `{ errors: [{ field: 'id', message }] }` |

`user` contains `_id`, `displayName`, `username`, `email`, and `role: { _id, name }`. It never
contains `passwordHash`.

## Files
- Model: `findUserById(id)`
- Controller: `getUserById`
- Middleware: `requireSelfOrAdmin()`
- Route: `GET /api/users/:id` in `src/routes/api-routes.js`
- Tests: `tests/users-read.test.js`
- Test helpers: `tests/helpers.js` (`createTestUser`, `loginAs`)
- Test config: `vitest.config.js`

## Test design
- Every test creates its own users, because `setup.js` drops and reseeds the database before each test
- Roles are looked up by name, since each reseed gives them new `_id` values
- `loginAs` posts to `/login` as a form, asserts the 302 redirect, and returns a supertest agent that keeps the session cookie
- All test users share one precomputed hash, so hash-exposure tests can look for that exact value in responses
- The 403 tests also check that the other user's email and username are absent from the response

## Test cases (13)
**Logged out:** list returns 401; single user returns 401.
**Standard user:** list returns 403; own record returns 200; another user's record returns 403 with no data.
**Administrator:** list returns 200 with `data` and `pagination`; another user's record returns 200; unknown id returns 404; malformed id returns 400.
**Private data:** the list, a user's own record, and an admin's view of another user contain no `passwordHash` (by field or by value); no response contains session or authentication fields.