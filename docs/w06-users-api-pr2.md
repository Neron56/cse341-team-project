# Users API: update and delete endpoints, and write tests

Closes #60

## Summary
Adds `PATCH /api/users/:id` and `DELETE /api/users/:id`, then adds automated tests for user
registration, updating users, and deleting users. The tests verify authorized and unauthorized
behavior, response status codes, and the resulting records in the temporary database.

## What changed
- `src/models/users.js`: `updateUserById` and `deleteUserById`
- `src/controllers/users.js`: `updateUser` and `deleteUser`
- `src/routes/api-routes.js`: `PATCH /api/users/:id` (`requireApiLogin()`, then `requireSelfOrAdmin()`) and `DELETE /api/users/:id` (`requireApiRole('admin')`), with Swagger docs
- `tests/setup.js`: rebuilds the user model's unique indexes after each database reset
- `tests/users-write.test.js`: 24 tests (4 registration, 13 update, 7 delete)
- `swagger.json`: regenerated

## Rules implemented
- A standard user can update only their own `displayName` and `email`
- An admin can update the `displayName` and `email` of any user
- Nobody can change `role` or the password through this route
- Only an admin can delete users, including their own account
- Deleting your own account ends the session, so the next request is logged out

## Notable decisions
- **Forbidden fields return 400.** A body containing `role`, `password`, or `passwordHash` is rejected and names the field, instead of being silently ignored. A request can't quietly promote itself to admin, and the tests can verify it
- **Only validated values reach the model.** The controller trims and validates `displayName` and `email`, lowercases the email, and passes only those two fields to the update
- **Duplicate emails return 409.** The unique index rejects the duplicate, and the controller turns that database error (code 11000) into a 409 instead of a 500
- **The session is destroyed only after a successful self-delete,** and the response waits for the session to be gone. A failed or not-found delete never logs anyone out
- **The session's display name is refreshed** when a user renames themselves, so the header updates without logging in again
- **The unique indexes are rebuilt in the test setup.** `dropDatabase()` before each test removes the indexes Mongoose created at startup, so without `syncIndexes()` the database would accept duplicate usernames and emails and the duplicate tests would fail for the wrong reason
- **Write tests check the database directly.** Each one reads the record back through the user model. The "unchanged" tests compare the whole stored record before and after the request

## How to test
See `walkthrough.md`.

## Notes for reviewers
- `npm test` runs everything, including the earlier train and user read tests
- Regenerate Swagger and restart the server to see `PATCH` and `DELETE` for `/api/users/{id}` at `/api-docs`
- Registration is a form route that redirects on success and failure, so those tests assert the database state as well as the redirect