import { Router } from 'express';
import { createUsersList, deleteUser, getUserById, updateUser } from '../controllers/users.js';
import { requireApiLogin, requireApiRole, requireSelfOrAdmin } from '../middleware/auth.js';

const router = Router();

/**
 * @openapi
 * /api/users:
 *   get:
 *     summary: Get a paginated list of users, sorted by username by default
 *     tags:
 *       - users
 *     parameters:
 *       - in: query
 *         name: page
 *         required: false
 *         description: The page number of the list (default 1)
 *         schema:
 *           type: integer
 *           minimum: 1
 *       - in: query
 *         name: limit
 *         required: false
 *         description: How many rows to display per page (default 10)
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *       - in: query
 *         name: sort
 *         required: false
 *         description: Which field to sort by (default username)
 *         schema:
 *           type: string
 *           enum: [displayName, username, email]
 *       - in: query
 *         name: order
 *         required: false
 *         description: Sort direction (default asc)
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *       - in: query
 *         name: role
 *         required: false
 *         description: Only return users with this role
 *         schema:
 *           type: string
 *           enum: [admin, user]
 *       - in: query
 *         name: search
 *         required: false
 *         description: Case-insensitive partial match on display name, username, or email
 *         schema:
 *           type: string
 *           maxLength: 100
 *     responses:
 *       200:
 *         description: Users returned successfully. An empty data array means nothing matched.
 *       400:
 *         description: Invalid page, limit, order, sort, role, or search value
 *       401:
 *         description: Not authenticated
 *       403:
 *         description: Authenticated but not an admin
 *       500:
 *         description: Unable to retrieve users
 */
router.get('/users', requireApiRole('admin'), createUsersList)

/**
 * @openapi
 * /api/users/{id}:
 *   get:
 *     summary: Get one user by id (the user themselves, or an admin)
 *     tags:
 *       - users
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: The user's id
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: User returned successfully
 *       400:
 *         description: Invalid user id
 *       401:
 *         description: Not authenticated
 *       403:
 *         description: Not the user's own record and not an admin
 *       404:
 *         description: User not found
 *       500:
 *         description: Unable to retrieve user
 */
router.get('/users/:id', requireApiLogin(), requireSelfOrAdmin(), getUserById);

/**
 * @openapi
 * /api/users/{id}:
 *   patch:
 *     summary: Update a user's display name or email (the user themselves, or an admin)
 *     tags:
 *       - users
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: The user's id
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       description: At least one of displayName or email. Role and password cannot be changed here.
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             minProperties: 1
 *             properties:
 *               displayName:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 50
 *                 example: Alex Rivera
 *               email:
 *                 type: string
 *                 format: email
 *                 example: alex@example.com
 *     responses:
 *       200:
 *         description: User updated, returns the updated user without the password hash
 *       400:
 *         description: Invalid id, invalid field value, empty body, or a role or password field was sent
 *       401:
 *         description: Not authenticated
 *       403:
 *         description: Not the user's own record and not an admin
 *       404:
 *         description: User not found
 *       409:
 *         description: Email is already in use by another user
 *       500:
 *         description: Unable to update user
 */
router.patch('/users/:id', requireApiLogin(), requireSelfOrAdmin(), updateUser);

/**
 * @openapi
 * /api/users/{id}:
 *   delete:
 *     summary: Delete a user (admin only, including the admin's own account)
 *     tags:
 *       - users
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: The user's id
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: User deleted. If an admin deleted their own account, the session is also ended.
 *       400:
 *         description: Invalid user id
 *       401:
 *         description: Not authenticated
 *       403:
 *         description: Authenticated but not an admin
 *       404:
 *         description: User not found
 *       500:
 *         description: Unable to delete user
 */
router.delete('/users/:id', requireApiRole('admin'), deleteUser);

export default router;