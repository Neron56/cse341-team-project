# Walkthrough: Pagination, Role Filter, and Search Tests

video walkthrough link: https://youtu.be/zejMRwB3jg0

## Setup
1. Pull the branch and run `npm install`.
2. No `.env` values are needed to run the tests. They use an in-memory MongoDB and dummy values from `vitest.config.js`.

## Run the tests
1. Run the new file by itself:
```bash
npx vitest run tests/users-pagination.test.js
```
2. Run the whole suite:
```bash
npm test
```
3. All 31 tests in this file should pass, along with the train, user read, and user write tests.
4. Confirm the tests never use the `.env` database by searching the `tests` folder for `MONGODB_URI`. It should return nothing.

## Read the results
- Each test name describes one row of the tables in `spec.md`
- The expected numbers all come from the 25-user dataset, so you can check any assertion by hand. For example, `role=admin` returns 12 users because the login admin and `member01` to `member11` are admins

## Check a result by hand (optional)
1. Run the app, log in as an admin, and create enough users to have more than one page.
2. Open `/users` and try a role filter, a search, and a combination.
3. Open `/api/users?role=admin&search=member&page=2` and compare the metadata with what you see on the page.

## Try breaking it (optional)
To see that the tests catch real problems:
1. Temporarily remove the `escapeRegex` call from the search code, then rerun. The `member.` test should fail.
2. Temporarily remove `.select('-passwordHash')` from `getPaginatedUsers`, then rerun. The hash check should fail every test in the file.
3. Undo both changes.