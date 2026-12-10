# Walkthrough: Single-User Endpoint and Read Tests

Video Walkthrough Link: https://youtu.be/YcVXsb56ZOE

## Setup
1. Pull the branch and run `npm install`.
2. Make sure `.env` has `MONGODB_URI` and `SESSION_SECRET` (needed only to run the app by hand, not for the tests).
3. Run the seed script so the `user` and `admin` roles exist.

## Run the tests
1. Run the new file by itself:
```bash
npx vitest run tests/users-read.test.js
```
2. Run the whole suite:
```bash
npm test
```
3. All 13 read tests should pass, along with the existing train tests.
4. The tests use an in-memory MongoDB created by `global-setup.js`, so nothing touches the `.env` database. You can confirm this by searching the tests and helper for `MONGODB_URI`, which should return nothing.

## Try the endpoint by hand
1. Start the server and log in as an admin.
2. Open `/api/users` and copy a user's `_id` value (the plain 24-character string).
3. Open `/api/users/<that id>`. You should get a 200 with that user's data and no `passwordHash`.
4. Try an id that doesn't exist, such as one with its last character changed, and expect a 404. Try `/api/users/abc` and expect a 400.
5. Log out, and try the same URL. You should get a 401.
6. Log in as a standard user:
   - Open `/api/users/<your own id>` and expect a 200.
   - Open `/api/users/<someone else's id>` and expect a 403.

## Swagger
Run the Swagger generator script, restart the server, and open `/api-docs`. Find `GET /api/users/{id}`, and use Try it out while logged in to confirm the same results as above.