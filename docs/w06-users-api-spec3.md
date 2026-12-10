# Spec: Pagination, Role Filter, and Search Tests

## Requirements checklist
| Requirement | Where it's met |
|---|---|
| Test user pagination | "pagination" tests in `tests/users-pagination.test.js` |
| Test role filtering | "role filter" tests |
| Test keyword search across display names, usernames, or email addresses | "keyword search" tests |
| Verify result data and pagination metadata | Every test checks the returned users and the `pagination` object |
| Include a request that returns no matches | `search=zzzzzz` test, with full metadata checked |

## Endpoint under test: `GET /api/users`
Admin only. All parameters are optional.

| Query param | Default | Rules |
|---|---|---|
| `page` | 1 | positive integer |
| `limit` | 10 | positive integer, max 50 |
| `sort` | `username` | `displayName`, `username`, or `email` |
| `order` | `asc` | `asc` or `desc` |
| `role` | none | `admin` or `user` (case-insensitive) |
| `search` | none | max 100 characters, partial, case-insensitive match on display name, username, or email |

Response: `{ data: [users], pagination: { page, limit, totalUsers, totalPages, hasNextPage, hasPreviousPage } }`.

## Test data (25 users, recreated before every test)
| Group | Users | Role |
|---|---|---|
| Login admin | `admin-login` | admin |
| `member01` to `member11` | display name `Person NN`, email `memberNN@example.com` | admin |
| `member12` to `member24` | same pattern | user |

Overrides: `member05` display name `Jason Duglas`, and `member07` email `unique.mail@sample.org`.

## Expected results
**Pagination**
| Request | Expected |
|---|---|
| no parameters | `admin-login` and `member01` to `member09`; totals 25 and 3 pages; next true, previous false |
| `page=2` | `member10` to `member19`; next and previous both true |
| `page=3` | `member20` to `member24`; next false, previous true |
| `limit=5` | 5 users, 5 pages |
| `page=4` | 200, empty `data`, totals still 25 and 3 |
| `sort=username&order=desc` | starts at `member24` |
| `sort=email&order=desc` | emails in descending order, `unique.mail@sample.org` first |

**Role filter**
| Request | Expected |
|---|---|
| `role=admin` | 12 users over 2 pages, every role `admin` |
| `role=admin&page=2` | `member10` and `member11` |
| `role=user` | 13 users over 2 pages, every role `user` |
| both role totals | add up to 25 |
| `role=ADMIN` | same as `admin` |

**Search**
| Request | Expected |
|---|---|
| `search=member1` | `member10` to `member19` |
| `search=MEMBER1` | same result (case-insensitive) |
| `search=jason` | `member05` (display name match) |
| `search=sample.org` | `member07` (email match) |
| `search=example.com` | 24 users, not `member07` |
| `search=member.` | 0 users (the dot is literal) |
| `search=(` | 200, 0 users, no error |
| `role=admin&search=member` | 11 users over 2 pages, and `member11` on page 2 |
| `role=user&search=member1` | `member12` to `member19` |
| `search=zzzzzz` | 200, empty `data`, `totalUsers` 0, `totalPages` 0, both flags false |

**Invalid values (400 with `errors[0].field`)**
| Query | `field` |
|---|---|
| `page=0`, `page=abc`, `limit=0`, `limit=51` | `pagination` |
| `sort=banana` | `sort` |
| `order=banana` | `order` |
| `role=banana` | `role` |
| a 101-character `search` | `search` |

## Files
- Tests: `tests/users-pagination.test.js`
- Shared helpers: `tests/helpers.js` (`createTestUser`, `loginAs`)

## Test design
- The seed runs in a file-level `beforeEach`, after the reset in `setup.js`
- The login admin counts toward every total, so counts include it
- All requests go through one helper that fails on any response containing the password hash

## Test cases (31)
**Pagination (7):** first page, middle page, last page, custom limit, page past the end, username sort descending, email sort descending.
**Role filter (5):** admins, paging through admins, standard users, totals add up, case-insensitive role name.
**Search (11):** username fragment, case-insensitive, display name, email, a search spanning several pages, literal dot, parenthesis, role plus search, paging through role plus search, standard role plus search, no matches.
**Invalid values (8):** `page=0`, `page=abc`, `limit=0`, `limit=51`, `sort=banana`, `order=banana`, `role=banana`, and a 101-character search.