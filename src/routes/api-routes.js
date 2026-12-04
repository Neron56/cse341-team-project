import { Router } from 'express';
import { getAllBookings, getBooking, createBookingApi, updateBookingApi, deleteBookingApi } from '../controllers/bookings.js';
import { bookingLogin, bookingAccess, bookingJson } from '../middleware/bookings.js';
import { trainsApi } from './trains.js';

const router = Router();

router.get('/trains', trainsApi);

/**
 * @swagger
 * components:
 *   securitySchemes:
 *     bookingSession:
 *       type: apiKey
 *       in: cookie
 *       name: connect.sid
 *   schemas:
 *     Passenger:
 *       type: object
 *       required: [firstName, lastName, email, phone]
 *       properties:
 *         firstName:
 *           type: string
 *         lastName:
 *           type: string
 *         email:
 *           type: string
 *           format: email
 *         phone:
 *           type: string
 *     Booking:
 *       type: object
 *       required: [id, scheduleId, tripId, ticketClass, selectedDay, passengers, createdAt]
 *       properties:
 *         id:
 *           type: string
 *           example: JR0123456789ABCDEF
 *         userId:
 *           type: string
 *           readOnly: true
 *           description: Server-assigned account owner; legacy ownerless records are admin-only
 *         scheduleId:
 *           type: integer
 *           minimum: 1
 *         tripId:
 *           type: string
 *           example: alpine-panorama
 *         ticketClass:
 *           type: string
 *           example: premium
 *         selectedDay:
 *           type: string
 *           enum: [monday, tuesday, wednesday, thursday, friday, saturday, sunday]
 *         passengers:
 *           type: array
 *           minItems: 1
 *           maxItems: 8
 *           items:
 *             $ref: '#/components/schemas/Passenger'
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 * /api/bookings:
 *   get:
 *     summary: Return a booking-date-sorted page; admins see all, standard users see only their own
 *     tags: [Bookings]
 *     security:
 *       - bookingSession: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Positive safe integer; out-of-range pages return an empty array
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 10
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *         description: Sort createdAt and _id in the same direction for stable ties
 *       - in: query
 *         name: ticketClass
 *         schema:
 *           type: string
 *           enum: [standard, premium, first]
 *         description: Match one ticket class; combine with date bounds using AND
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date
 *         description: Inclusive booking createdAt date, YYYY-MM-DD at midnight UTC
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date
 *         description: Inclusive booking createdAt date, YYYY-MM-DD through the full UTC day; must not precede startDate
 *     responses:
 *       '200':
 *         description: Bookings returned successfully (array may be empty)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [bookings, pagination, sort, filters]
 *               properties:
 *                 bookings:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Booking'
 *                 pagination:
 *                   type: object
 *                   required: [page, limit, totalItems, totalPages, hasPreviousPage, hasNextPage]
 *                   properties:
 *                     page:
 *                       type: integer
 *                       minimum: 1
 *                     limit:
 *                       type: integer
 *                       minimum: 1
 *                       maximum: 100
 *                     totalItems:
 *                       type: integer
 *                       minimum: 0
 *                     totalPages:
 *                       type: integer
 *                       minimum: 0
 *                     hasPreviousPage:
 *                       type: boolean
 *                     hasNextPage:
 *                       type: boolean
 *                 sort:
 *                   type: object
 *                   required: [by, order]
 *                   properties:
 *                     by:
 *                       type: string
 *                       enum: [createdAt]
 *                     order:
 *                       type: string
 *                       enum: [asc, desc]
 *                 filters:
 *                   type: object
 *                   additionalProperties: false
 *                   required: [ticketClass, startDate, endDate]
 *                   description: Normalized filters; omitted parameters are null and all pagination totals describe matching bookings only
 *                   properties:
 *                     ticketClass:
 *                       type: string
 *                       nullable: true
 *                     startDate:
 *                       type: string
 *                       format: date
 *                       nullable: true
 *                     endDate:
 *                       type: string
 *                       format: date
 *                       nullable: true
 *       '400':
 *         description: Invalid, repeated, structured, or unknown query parameter
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [error]
 *               properties:
 *                 error:
 *                   type: string
 *       '401':
 *         description: Authentication required (JSON error)
 *       '500':
 *         description: Failed to fetch bookings
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [error]
 *               properties:
 *                 error:
 *                   type: string
 *                   example: Failed to fetch bookings
 */
router.use('/bookings', bookingLogin());
router.get('/bookings', getAllBookings);
router.get('/bookings/:id', bookingAccess(), getBooking);
router.post('/bookings', bookingJson, createBookingApi);
router.patch('/bookings/:id', bookingAccess(), bookingJson, updateBookingApi);
router.delete('/bookings/:id', bookingAccess(), deleteBookingApi);

/**
 * @swagger
 * components:
 *   schemas:
 *     BookingFields:
 *       type: object
 *       additionalProperties: false
 *       properties:
 *         scheduleId:
 *           type: integer
 *           minimum: 1
 *         ticketClass:
 *           type: string
 *           enum: [standard, premium, first]
 *         selectedDay:
 *           type: string
 *           enum: [monday, tuesday, wednesday, thursday, friday, saturday, sunday]
 *         passengers:
 *           type: array
 *           minItems: 1
 *           maxItems: 8
 *           items:
 *             $ref: '#/components/schemas/Passenger'
 *   responses:
 *     BookingResult:
 *       description: Booking returned successfully; no account credentials are exposed
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [booking]
 *             properties:
 *               booking:
 *                 $ref: '#/components/schemas/Booking'
 *     BookingRejection:
 *       description: JSON error for invalid input (400), signed-out access (401), forbidden target (403), missing booking/schedule (404), or unexpected failure (500)
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [error]
 *             properties:
 *               error:
 *                 type: string
 * /api/bookings:
 *   post:
 *     summary: Create an owned booking; owner, trip, reference, and timestamps come from the server
 *     tags: [Bookings]
 *     security:
 *       - bookingSession: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             allOf:
 *               - $ref: '#/components/schemas/BookingFields'
 *               - required: [scheduleId, ticketClass, selectedDay, passengers]
 *     responses:
 *       '201':
 *         description: Created booking; Location contains /api/bookings/{publicReference}
 *         headers:
 *           Location:
 *             schema:
 *               type: string
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [booking]
 *               properties:
 *                 booking:
 *                   $ref: '#/components/schemas/Booking'
 *       '400':
 *         $ref: '#/components/responses/BookingRejection'
 *       '401':
 *         $ref: '#/components/responses/BookingRejection'
 *       '404':
 *         $ref: '#/components/responses/BookingRejection'
 *       '500':
 *         $ref: '#/components/responses/BookingRejection'
 * /api/bookings/{id}:
 *   parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       description: Public JR booking reference, not a MongoDB ObjectId
 *       schema:
 *         type: string
 *         pattern: '^JR[A-Z0-9]{1,32}$'
 *   get:
 *     summary: Read a booking as its owner or an admin
 *     tags: [Bookings]
 *     security:
 *       - bookingSession: []
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/BookingResult'
 *       '400':
 *         $ref: '#/components/responses/BookingRejection'
 *       '401':
 *         $ref: '#/components/responses/BookingRejection'
 *       '403':
 *         $ref: '#/components/responses/BookingRejection'
 *       '404':
 *         $ref: '#/components/responses/BookingRejection'
 *       '500':
 *         $ref: '#/components/responses/BookingRejection'
 *   patch:
 *     summary: Update booking fields as owner/admin; ownership, reference, and creation date are immutable
 *     tags: [Bookings]
 *     security:
 *       - bookingSession: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             allOf:
 *               - $ref: '#/components/schemas/BookingFields'
 *               - minProperties: 1
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/BookingResult'
 *       '400':
 *         $ref: '#/components/responses/BookingRejection'
 *       '401':
 *         $ref: '#/components/responses/BookingRejection'
 *       '403':
 *         $ref: '#/components/responses/BookingRejection'
 *       '404':
 *         $ref: '#/components/responses/BookingRejection'
 *       '500':
 *         $ref: '#/components/responses/BookingRejection'
 *   delete:
 *     summary: Delete a booking as owner/admin
 *     tags: [Bookings]
 *     security:
 *       - bookingSession: []
 *     responses:
 *       '200':
 *         description: The booking was removed
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [deletedId]
 *               properties:
 *                 deletedId:
 *                   type: string
 *       '400':
 *         $ref: '#/components/responses/BookingRejection'
 *       '401':
 *         $ref: '#/components/responses/BookingRejection'
 *       '403':
 *         $ref: '#/components/responses/BookingRejection'
 *       '404':
 *         $ref: '#/components/responses/BookingRejection'
 *       '500':
 *         $ref: '#/components/responses/BookingRejection'
 */

export default router;
