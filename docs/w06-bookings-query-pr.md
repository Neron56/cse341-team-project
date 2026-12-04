# W06 Task 3: booking pagination and filter endpoint tests

Closes #46
Depends on write-test PR #50, read-test PR #49, and API prerequisite PR #48.
This PR targets `test/w06-bookings-write` and adds only query integration tests,
their fixture helper, and these notes.

Adds 12 tests in `tests/bookings-query.integration.test.js` against the real
Express `/api/bookings` endpoint with Supertest. Admin and standard fixture
accounts log in through the actual authentication route. The helper resolves
the seeded Alpine trip, active schedule, and real ticket classes by stable
business values, then inserts deterministic booking-date fixtures through the
existing temporary connection. Generated account IDs are never copied into
test source.

## What the tests prove

- 31 records form four pages (10/10/10/1) with no duplicate/missing references,
  newest-first order, complete metadata, and normalized filter/sort values.
- 26 premium matches plus records in other classes form filtered pages 10/10/6;
  the returned IDs and totals describe only the matching class.
- Start midnight and the final millisecond of an end day are included; records
  immediately outside the UTC day are excluded. Matching results span pages.
- Combined class/date conditions, ascending sort, and custom page size are
  applied before pagination. No matches and beyond-last-page results retain
  accurate metadata and the requested API page.
- A standard user with 12 matching records sees pages 10/2 even when another
  account has 4 records matching the same class/dates.
- Invalid queries return JSON 400 and leave a before/after DB snapshot unchanged.

## Safety and independence

Reuse `tests/setup.js`, global Memory Server, and per-test reset/seeding.
A guard checks the injected loopback URI, actual Mongoose host/port, and test
database name before this file's fixture writes. No `.env` is loaded and no
second Mongo connection system is introduced. Every case creates its own data
and can run alone or within the suite. Ownerless fixtures intentionally model
legacy data and are queried with the real admin agent.

## Verified commands

- `npm test -- tests/bookings-query.integration.test.js`: 12 pass.
- `npm test`: 157 pass across 9 files.
- `npm run lint`: passes.

## Walkthrough video

Pending: add the student's Task 3 recording (about 2 minutes, maximum 3).
Show multi-page ID/metadata assertions and the UTC boundary fixtures; explain
why a 200 response alone would miss incorrect counts or excluded end-day data.

This draft awaits recording and prerequisite/integration review. The three
numbered tasks have separate PRs. Teams and Canvas remain student actions.
