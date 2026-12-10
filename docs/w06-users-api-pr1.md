# Users API: single-user endpoint and read tests

Closes #59

## Summary
Adds `GET /api/users/:id` so a user can read their own record and an admin can read any
record. Adds automated tests for the read endpoints, covering logged-out visitors, a standard
signed-in user, and an administrator, and confirming that no response exposes password
hashes or other private authentication data.

## What changed
- `src/models/users.js`: `findUserById` returns one user with the role name populated and `passwordHash` excluded
- `src/controllers/users.js`: `getUserById` validates the id and returns 400, 404, or 200
- `src/middleware/auth.js`: `requireSelfOrAdmin()` allows the request when the session user's id matches `:id` or the user is an admin
- `src/routes/api-routes.js`: `GET /api/users/:id` (`requireApiLogin()`, then `requireSelfOrAdmin()`, then the controller), with Swagger docs
- `src/db/connect.js`: `connectToDb` now also connects Mongoose (with an explicit `dbName`), and `closeDb` disconnects it, so Mongoose models work against the test database
- `tests/helpers.js`: `createTestUser` and `loginAs` helpers shared by the user tests
- `tests/users-read.test.js`: 13 tests for the read endpoints
- `vitest.config.js`: dummy `NODE_ENV` and `SESSION_SECRET` values for the test environment
- `swagger.json`: regenerated

## Notable decisions
- **Ownership:** a standard user can read only their own record, and an admin can read any record
- **403 before lookup:** the ownership check runs before the database query, so a standard user asking for someone else's id gets a 403 whether or not that id exists. They can't use 404 versus 403 to learn which ids are real
- **Validation before the query:** a malformed id returns 400 instead of a Mongoose cast error (500)
- **Hash checks run two ways:** each response is checked for the field name `passwordHash`, and for the stored hash value itself, so a leak under a different key still fails the test
- **Mongoose connects inside `connectToDb`** with the same database name the driver uses, so the test setup that seeds roles and the models read the same database
- **One shared test hash at a low cost factor:** creating users in tests stays fast, while production registration still hashes at cost 12
- **Tests never use the `.env` database:** the in-memory server's connection string comes from `global-setup.js`, and the environment values in `vitest.config.js` are dummies

## How to test
See `walkthrough.md`.

## Notes for reviewers
- `npm test` runs everything, including the existing `trains.test.js`
- Regenerate Swagger and restart the server to see `GET /api/users/{id}` at `/api-docs`