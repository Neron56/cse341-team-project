# Spec: Role Filter and Keyword Search

## Requirements checklist
| Requirement | Where it's met |
|---|---|
| Role filter | `role` parameter in `createUsersList`, `getRoleByName`, role dropdown in `list.ejs` |
| Keyword search on display name, username, or email | `search` parameter, `$or` condition in `createUsersList`, search box in `list.ejs` |
| Results are paginated | Filter is passed to `getPaginatedUsers`, which applies it to both the query and the count |
| List updates through client-side JS | `public/js/users.js` |

## API: `GET /api/users`
Admin only (`requireApiRole('admin')`). All parameters are optional.

| Query param | Default | Rules |
|---|---|---|
| `page` | 1 | positive integer |
| `limit` | 10 | positive integer, max 50 |
| `sort` | `username` | `displayName`, `username`, or `email` |
| `order` | `asc` | `asc` or `desc` |
| `role` | none | `admin` or `user` (case-insensitive, trimmed) |
| `search` | none | trimmed, max 100 characters, partial and case-insensitive match on display name, username, or email |

**Success (200):** the same shape as PR 1. `data` holds the users (role populated, no `passwordHash`), and `pagination` holds `page`, `limit`, `totalUsers`, `totalPages`, `hasNextPage`, and `hasPreviousPage`. All counts are for the filtered results. No matches returns an empty `data` array with `totalUsers: 0`.

**Errors:** 400 for any invalid parameter, with `{ errors: [{ field, message }] }`; 401 if not logged in; 403 if not an admin. A valid role name missing from the database is passed to the error handler (500), because it means the roles weren't seeded.

## Behavior
- Role and search are combined with "and"
- Blank or whitespace-only values for `role` and `search` mean no filter
- Special characters in `search` are escaped, so they're matched literally
- On the page: Search (or Enter) applies both filters, changing either returns to page 1, Previous and Next keep the filters, and Clear resets everything
- A filter with no matches shows "No users found."

## Files
- Controller: `createUsersList`, `normalizeRole`, `normalizeSearch`, `escapeRegex`, `allowedRoleFields`, `allowedOrders`
- Model: `getRoleByName(roleName)`, plus the unchanged `getPaginatedUsers`
- View: `src/views/users/list.ejs`
- Client script: `src/views/users/list.ejs`
- Swagger comment: `/api/users` block in `src/routes/api-routes.js`