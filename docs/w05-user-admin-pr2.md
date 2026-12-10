# Feature Set 2, PR 2: Role Filter and Keyword Search

## Summary
Adds a role filter and keyword search to the admin user list. Both work together
with the existing pagination and sorting, and the `/users` page sends them to
`GET /api/users` with client-side JavaScript.

## What changed
- `src/controllers/users.js`: `createUsersList` now accepts `role` and `search`, validates them, and builds one `filter` object for the model. Added `normalizeRole`, `normalizeSearch`, and `escapeRegex` helpers, plus an `order` check (400 unless `asc` or `desc`)
- `src/models/users.js`: `getRoleByName` looks up a role document so the role name can be turned into the `_id` users store
- `src/views/users/list.ejs`: role dropdown, search box, Search and Clear buttons
- `src/views/users/list.ejs`: tracks the current role and search, sends them with every request, resets to page 1 when they change, and supports Clear
- `swagger.json`: regenerated with the new `role` and `search` parameters

## Notable decisions
- `role` takes the role name (`admin` or `user`), and the server converts it to the role's `_id`. This keeps URLs readable and matches what the page displays
- Search is a partial, case-insensitive match on display name, username, or email. Special characters are escaped before the pattern is built, so typing `(` or `.` can't cause an error or match everything
- Role and search combine, so a user must match both. Total counts and page numbers reflect the filtered results
- Invalid values (unknown role, search over 100 characters, bad `order`) return a 400 before any database call. A search with no matches is a normal 200 with an empty list
- `getPaginatedUsers` was not changed, because it already applies the filter to both the query and the count

## How to test
See `walkthrough.md`. It includes a step for creating enough test users.

## Notes for reviewers
- You need more than 10 users, with a few admins, to see filtered paging
- Regenerate Swagger and restart the server to see the updated docs at `/api-docs`
- If the role filter returns an error page, the roles probably haven't been seeded on your database