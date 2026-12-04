# W06 Task 1: booking reads and account access integration tests

Closes #44
Depends on prerequisite PR #48. This PR targets `feat/w06-bookings-api` so
only the read-test file and its notes appear in the diff.

Adds 11 tests in `tests/bookings-read.integration.test.js` through the real
Express application with Supertest. Fixture accounts log in through `/login`;
bookings use actual seeded schedule/class/day data and the real creation API.
No session or authorization middleware is stubbed.

## What the tests prove

- Admin lists/reads include both owners and legacy ownerless bookings.
- Standard users receive only their own bookings and scoped pagination totals;
  another owner's references/passenger email are absent. Passenger email alone
  does not grant access to a booking owned by another account.
- Authorized single-record reads return the correct public reference, owner,
  trip/schedule/class, passengers, and creation date without account credentials.
- Signed-out JSON reads return 401 and booking pages redirect to login.
  Other-owner reads return 403, malformed references 400, missing references 404.
- Owner filtering happens before pagination: 12 own matches return 10/2 even
  when another account has 4 matching bookings.
- Demotion and deletion take effect on existing sessions. Query failures return
  generic JSON 500 without the injected private error detail.

## Verified commands

- `npm test -- tests/bookings-read.integration.test.js`: 11 pass.
- `npm test`: 109 pass across 7 files.
- `npm run lint`: passes.

The shared `tests/setup.js` resets and seeds the injected temporary database
before every test. Fixtures resolve seeded roles/schedules/classes by stable
business values and use fresh account IDs. No `.env` is loaded, no additional
database connection system is created, and no persistent database is touched.

## Walkthrough video

Pending: add the student's Task 1 recording (about 2 minutes, maximum 3).
Explain the real login agent, owner/admin assertions, and the decision to
test identity ownership rather than treating passenger email as ownership.

This is a draft pending recording and prerequisite/integration review. Tasks 2
and 3 are separate issues/PRs; Teams and Canvas submission are not claimed.
