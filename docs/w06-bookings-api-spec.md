# Prerequisite: protected booking CRUD for W06 tests

The W06 testing tasks cannot be fully implemented against PR #24: it exposes
a public list and form submission, but no single-booking JSON read, updates,
deletes, or ownership checks. The user explicitly authorized a separate
prerequisite PR after published teammate branches/forks were inspected.

## Integration

Base this isolated integration branch on W05 bookings PR #24 and reuse the
team's core-authentication code from PR #13 (`79e3932`). Keep the existing shared
Mongoose/native database wrapper and server startup so public routes still
work. Resolve the auth dependency before final merge; this is not approval
of PR #13 or a request to merge dependency branches into main.
Tests use only the existing Vitest Memory Server setup. Supply a test-only
session secret and injected URI before importing the app; never load .env.

## Ownership and session contract

Reuse roles `admin` and `user` and the existing login/register/logout routes.
Booking documents gain optional `userId`, an ObjectId reference to the account
that created the booking. The server assigns it from the current session.
It cannot be provided or changed through JSON create/update bodies.
Legacy documents without an owner are visible only to admins until ownership
is deliberately assigned. Passenger email alone does not grant access.

Reload current account/role data for authenticated requests so deletion or
demotion affects existing sessions. Regenerate session IDs on login and destroy
sessions/clear cookies on logout. Keep sessions scoped to safe identity fields;
do not return password hashes. The inherited in-memory session store remains
a deployment dependency to reconcile with the team's final auth baseline.

## Real endpoint contract

| Method and URL | Result |
| --- | --- |
| GET /api/bookings | Admin sees all; standard user sees only own; existing W05 pagination/filter metadata reflects the same scope |
| GET /api/bookings/:id | 200 `{ booking }` for admin/owner, 404 missing, 403 other owner's or legacy unowned booking |
| POST /api/bookings | 201 `{ booking }`, Location header pointing to the JSON read endpoint; assigns server-owned userId/reference/timestamps |
| PATCH /api/bookings/:id | Admin/owner; 200 `{ booking }`; validate merged booking before saving; preserve userId/id/createdAt |
| DELETE /api/bookings/:id | Admin/owner; 200 `{ deletedId }`; 404 missing |

All API routes require authentication (JSON 401). Malformed public references
or bodies return JSON 400; unexpected failures use generic JSON 500. IDs are
the existing public JR references, not MongoDB IDs. Mutable JSON fields are
`scheduleId`, `ticketClass`, `selectedDay`, and `passengers`; PATCH must be a
nonempty subset. Schedule/trip/ticket/day validation uses actual starter data
and the existing booking rules (1-8 passengers and required passenger fields).
Reject owner/reference/timestamp/query-operator fields. Do not accept client
trip IDs; derive the trip from the selected schedule. Missing/inactive schedules
return 404, invalid class/day/passengers return 400. PATCH uses validators and
no upsert. Ownership is checked before mutation.

Protect /bookings, /bookings-admin, /trips/booking/:scheduleId, /trips/book,
and /trips/confirmation/:bookingId with page authentication. Signed-out page
requests redirect to /login. An authenticated form submission retains its
302 confirmation redirect and assigns the current owner. Confirmation pages
allow the owner/admin and deny another account. JSON mutation routes require
application/json; SameSite=Lax cookies plus JSON-only PATCH/POST prevent
cross-site HTML form submissions to these API mutations. GET logout becomes
a confirmation page and POST logout performs the mutation.

## Prerequisite checks before separate test PRs

- Adapt inherited booking tests to authenticate through the real login route;
  preserve all existing validation, date filtering, and metadata expectations.
- Add a small smoke test for actual create/read/update/delete and JSON denial.
- Assert temporary database injection; do not add a second connection system.
- Run the new test file alone, full npm test, and npm run lint.
- Document JSON routes, ownership, body fields, and 400/401/403/404/500 in Swagger.

W06 Tasks 1, 2, and 3 remain separate issues/test PRs after this prerequisite.
