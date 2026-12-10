# Users API tests: pagination, role filter, and search

Closes #61

## Summary
Adds automated tests for `GET /api/users` pagination, role filtering, and keyword search across
display names, usernames, and email addresses. The tests verify the returned users and the
pagination metadata, including a request that returns no matches. No application code changed.

## What changed
- `tests/users-pagination.test.js`: 31 tests (7 pagination, 5 role filter, 11 search, 8 invalid values)

## Test data
Each test starts with the same 25 users, created fresh because `setup.js` resets the database
before every test:
- 1 admin used to log in (`admin-login`, display name `Login Admin`)
- `member01` to `member11`: admin role
- `member12` to `member24`: standard user role
- Two records are overridden so searches have something unique to find: `member05` has the display name `Jason Duglas`, and `member07` has the email `unique.mail@sample.org`

That gives 25 users, 12 admins, and 13 standard users, so a default page has 10 users, there are
3 pages in total, and the role filter spans 2 pages.

## Notable decisions
- **The expected values come from the data, not from the endpoint.** Totals, page contents, and page counts are worked out from the dataset above, so a change in behavior fails a test instead of being copied into it
- **Padded usernames** (`member01`, `member02`, ...) keep the sort order predictable
- **The seed uses `insertMany` with one shared password hash,** so creating 24 users per test stays fast
- **Every response is checked for the password hash.** All requests go through one helper that fails if a response contains `passwordHash` or the stored hash value, so no test can skip the check
- **The dot test proves search text is escaped.** Searching `member.` returns nothing because the dot is matched literally. An unescaped pattern would match every member
- **A page past the end is a 200 with an empty list,** with the totals still correct, instead of an error
- **No-match searches check the full metadata,** including `totalPages` 0 and both `has...` flags false, not just an empty array
- **Role and search are tested together,** including paging through the combined result, since the filter and the count must agree

## How to test
See `walkthrough.md`.

## Notes for reviewers
- `npm test` runs everything, including the train, user read, and user write tests
- The tests use an in-memory MongoDB from `global-setup.js`. Nothing touches the `.env` database