
import { getDb } from '../db/connect.js';

/**
 * @swagger
 * /api/trips:
 *   get:
 *     summary: Get paginated trips
 *     description: Returns trips in paginated results.
 *     tags:
 *       - Trips
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *           minimum: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *           minimum: 1
 *           maximum: 100
 *         description: Number of trips per page
 *     responses:
 *       200:
 *         description: Paginated list of trips
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 trips:
 *                   type: array
 *                   items:
 *                     type: object
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     currentPage:
 *                       type: integer
 *                     totalPages:
 *                       type: integer
 *                     totalTrips:
 *                       type: integer
 *                     limit:
 *                       type: integer
 *       400:
 *         description: Invalid pagination parameters
 *       500:
 *         description: Server error
 */
const tripsApi = async (req, res, next) => {
    try {
        const page = req.query.page === undefined ? 1 : Number(req.query.page);
        const limit = req.query.limit === undefined ? 10 : Number(req.query.limit);

        if (
            !Number.isInteger(page) ||
            !Number.isInteger(limit) ||
            page < 1 ||
            limit < 1 ||
            limit > 100
        ) {
            return res.status(400).json({
                error: 'Page must be a positive integer and limit must be between 1 and 100.'
            });
        }

        const db = getDb();
        const totalTrips = await db.collection('trips').countDocuments({});
        const totalPages = Math.ceil(totalTrips / limit);
        const skip = (page - 1) * limit;

        const trips = await db.collection('trips')
            .find({})
            .skip(skip)
            .limit(limit)
            .toArray();

        return res.status(200).json({
            trips,
            pagination: {
                currentPage: page,
                totalPages,
                totalTrips,
                limit
            }
        });
    } catch (error) {
        return next(error);
    }
};

export default tripsApi;
