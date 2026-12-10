# Walkthrough: Role Filter and Keyword Search

video walkthrough link:

## Setup
1. Pull the branch and run `npm install`.
2. Make sure `.env` has `MONGODB_URI` and `SESSION_SECRET`.
3. Run the seed script so the `user` and `admin` roles exist.
4. Start the server.

## Create test users
The filters need enough users to show paging, so create about 25.

**Option A: register them (simplest).**
1. Go to `/register` and create 20 or more accounts. Use names like `testuser1` to `testuser25` with emails like `testuser1@example.com`, and vary the display names (for example "Alice Anderson") so you can tell what a search matched.
2. In Atlas or Compass, open the `roles` collection and copy the `_id` of the `admin` role.
3. In the `users` collection, change the `role` of at least 12 of the test users to that `_id`. Leave the rest on the `user` role. Make sure each filter has more than 10 matches, or you won't see paging inside a filter.
4. Keep one account as your admin login.

**Option B: paste documents in Compass.**
1. Register one account, and copy its `passwordHash` value from Atlas.
2. In Compass, choose Add Data > Insert Document, switch to the JSON view, and paste an array of users in this shape. Replace `<USER_ROLE_ID>` with the `user` role's `_id` and `<COPIED_HASH>` with the hash from step 1:
```json
[
  {
    "displayName": "Alice Anderson",
    "username": "testuser1",
    "email": "testuser1@example.com",
    "passwordHash": "<COPIED_HASH>",
    "role": { "$oid": "<USER_ROLE_ID>" }
  }
]
```
3. Repeat the object with new names, usernames, and emails until you have 25. Each username and email must be unique. Keep the `{ "$oid": ... }` form for the role, or the role will be stored as plain text and won't display.
4. Change the role of at least 12 to the admin role's `_id`, as in Option A.

These accounts are for local testing only, so don't create them on a deployed database.

## Test the page
1. Log in as an admin and open `/users`. You should see 10 users, sorted by username.
2. Type part of a username, display name, or email and press Enter. Only matching users should appear.
3. Search in uppercase and lowercase, and confirm the results are the same.
4. Clear the search, choose **Admin** in the role dropdown, and confirm only admins appear. Repeat for **User**.
5. Combine a role with a search term.
6. With a filter that has more than 10 results, click Next, and confirm the filter holds on page 2.
7. Change a filter while on page 2, and confirm you land on page 1.
8. Click **Clear**, and confirm the full list returns and the controls reset.
9. Search for something that matches nobody, such as `zzzzzz`. "No users found." should appear.
10. Search for `(` or `.`. The page should keep working.

## Test the API
1. Open `/api/users?role=admin` while logged in as an admin. `totalUsers` should match the number of admins in Atlas.
2. Open `/api/users?search=test&role=user&limit=5&page=2` and check `totalPages` against the number of matches.
3. Confirm `passwordHash` never appears in any response.
4. Try the bad values below. Each should return a 400 with the matching `field`:
   - `?role=banana`
   - `?order=banana`
   - `?search=` followed by 101 or more characters
   - `?sort=banana`
   - `?page=0` and `?limit=51`

## Test access control
1. Log out and open `/users`. You should be redirected to login.
2. Log out and open `/api/users?role=admin`. You should get a 401 JSON response.
3. Log in as a regular user. `/users` should show the 403 page, and `/api/users?role=admin` should return 403 JSON.

## Swagger
Run the Swagger generator script, restart the server, and open `/api-docs`. Expand `GET /api/users`. You should see `role` and `search` listed with the other parameters. Use Try it out while logged in as an admin to confirm a filtered request matches what the page shows.