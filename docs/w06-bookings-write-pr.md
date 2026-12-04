# W06 Task 2: booking write, persistence, and ownership tests

Closes #45
Depends on read-test PR #49 and prerequisite API PR #48. This PR targets
`test/w06-bookings-read` so it adds only write coverage and the small regression
fix described below.

Adds 36 tests in `tests/bookings-write.integration.test.js` through the real
Express routes. Each test signs its own temporary fixture account in through
the real login route and resolves valid seeded schedule/class/day values.

## What the tests prove

- POST returns 201/Location and saves schedule-derived trip, both passengers,
  generated public reference/timestamps, and the current account owner.
- Owner PATCH persists class/day/passenger changes and schedule changes derive
  the correct new trip. Owner, reference, and creation date stay unchanged.
- Admins can update/delete another account's booking without taking ownership.
  Owners/admins can delete their own; DB lookup and subsequent GET prove removal.
- Signed-out writes return JSON 401 and another standard user's mutations return
  403. Before/after DB snapshots prove denied requests do not mutate records.
- Invalid passengers, unavailable schedules/days, empty updates, unknown classes,
  owner/reference/timestamp/role/query-operator injection, and missing targets
  produce the specified 400/404 without inserts or partial updates.
- Query failures return generic JSON 500 and leave stored data unchanged.

## Regression found and fixed

The first run had 35 passes and one failure: PATCH with `passengers: [null]`
returned 200 because Mongoose allowed a null embedded-array element on update.
The expected 400 is retained. A three-line guard in the shared booking-input
validator rejects null/non-object passenger entries before mutation. This fixes
incorrect behavior without relaxing the application's valid-passenger rule.

## Verified commands

- `npm test -- tests/bookings-write.integration.test.js`: 36 pass.
- `npm test`: 145 pass across 8 files.
- `npm run lint`: passes.

Every DB assertion uses the existing injected temporary connection. No `.env`
is loaded and no additional database connection system is created. Generated
Mongo IDs come from fresh fixture accounts rather than constants in test files.

## Walkthrough video

Pending: add the student's Task 2 recording (about 2 minutes, maximum 3).
Show a request, its response, the DB assertion, and the failed-then-fixed null
passenger regression. Explain why HTTP status alone does not prove persistence.

This draft awaits recording and prerequisite/integration review. Task 3 is a
separate query-test PR. No Teams post or Canvas submission is claimed.
