# Supply the missing protected booking API before the W06 testing PRs

Closes #47
Unblocks #44, #45, and #46.

Inspection of the published team branches found no complete protected booking
read/update/delete implementation. PR #37 only exposes a dashboard booking list;
issue #27 has no linked CRUD implementation. The user explicitly authorized a
separate prerequisite PR rather than weakening the assignment's tests.

## Contract

- Signed-in admins list/read all bookings; standard users only their immutable
  account-owned bookings. Legacy bookings without `userId` are admin-only.
- `GET /api/bookings/:id`: 200 `{ booking }`, 400 malformed public JR reference,
  401 signed out, 403 another owner, 404 missing.
- `POST /api/bookings`: JSON, 201 `{ booking }` plus Location; server derives
  owner, reference, trip, and timestamps. Resolve schedule/class/day against
  actual starter data, and validate passengers with Mongoose.
- `PATCH /api/bookings/:id`: owner/admin, JSON-only allowed booking fields,
  merged-data validation, preserve owner/reference/creation date, return updated
  `{ booking }`. `DELETE` returns `{ deletedId }` after removal.
- All list/filter counts use the same ownership scope. API failures return safe
  JSON. Booking pages, form, and confirmations require sign-in; confirmation is
  owner/admin only. Form creation retains its 302 redirect.

## Authentication and integration

This branch combines W05 booking PR #24 and the team's core-auth code from
PR #13 (`79e3932`). The PR targets `feat/w05-bookings-filters` and includes
the auth prerequisite while it remains unmerged. This is not approval of
PR #13. Reconcile the team's accepted baseline and retarget before final merge.

Preserve the shared Mongoose/native connection and server startup. Reload
account/role data before authorization, regenerate login sessions, destroy them
on POST logout, and use HttpOnly/SameSite=Lax cookies with Secure in production.
GET logout only renders a confirmation form. The inherited in-memory session
store still requires reconciliation with the final deployment/auth design.

Tests use the existing injected Memory Server URI, set test-only environment
values before app import, and sign fixture accounts in through the real login
route. Existing booking tests were adapted to authenticate without relaxing
their data/validation expectations. No `.env` file or deployed DB was used.

## Verified checks

- `npm test -- tests/bookings-api.smoke.test.js`: 4 passing.
- `npm test`: 98 passing across 6 files, including the existing booking flow,
  query/DOM/migration tests and train regressions.
- `npm run lint`: passes.
- Swagger parser recognizes GET/POST collection and GET/PATCH/DELETE record
  routes, ownership/session requirements, JSON fields, and errors.
- Smoke tests verify real owned CRUD and persisted DB effects, another user's
  denial, admin read, signed-out rejection, and JSON-only API creation.

The three assignment testing tasks remain separate PRs and each will have its
own short walkthrough. This prerequisite is a draft pending team integration
review. No deployment, Teams post, or Canvas submission is claimed.
