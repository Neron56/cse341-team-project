
import { getDb } from '../db/connect.js';

const escapeRegex = (value) =>
    value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * @swagger
 * /api/trips:
 *   get:
 *     summary: Get, search, and filter trips
 *     description: Returns paginated trips with optional region, season, and keyword filters.
 *     tags:
 *       - Trips
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *           maximum: 100
 *       - in: query
 *         name: region
 *         schema:
 *           type: string
 *       - in: query
 *         name: season
 *         schema:
 *           type: string
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Trips with pagination and filter options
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

        const region = typeof req.query.region === 'string'
            ? req.query.region.trim()
            : '';

        const season = typeof req.query.season === 'string'
            ? req.query.season.trim()
            : '';

        const search = typeof req.query.search === 'string'
            ? req.query.search.trim()
            : '';

        const filter = {};

        if (region && region !== 'all') {
            filter.region = region;
        }

        if (season && season !== 'all') {
            filter.bestSeason = season;
        }

        if (search) {
            const pattern = escapeRegex(search);

            filter.$or = [
                { name: { $regex: pattern, $options: 'i' } },
                { description: { $regex: pattern, $options: 'i' } }
            ];
        }

        const db = getDb();
        const collection = db.collection('trips');

        const [totalTrips, regions, seasons] = await Promise.all([
            collection.countDocuments(filter),
            collection.distinct('region'),
            collection.distinct('bestSeason')
        ]);

        const totalPages = Math.ceil(totalTrips / limit);
        const skip = (page - 1) * limit;

        const trips = await collection
            .find(filter)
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
            },
            filters: {
                regions: regions.filter(Boolean).sort(),
                seasons: seasons.filter(Boolean).sort()
            }
        });
    } catch (error) {
        return next(error);
    }
};

export default tripsApi;
