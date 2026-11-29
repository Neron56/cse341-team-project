
import { Router } from 'express';
import {
    getAllTrips,
    getTripById,
} from '../controllers/trips.js';

const router = Router();

/**
 * @openapi
 * /api/trips:
 *   get:
 *     summary: Get all scenic train trips
 *     tags:
 *       - Trips
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, minimum: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, minimum: 1, maximum: 100 }
 *       - in: query
 *         name: q
 *         schema: { type: string, maxLength: 100 }
 *       - in: query
 *         name: region
 *         schema:
 *           type: string
 *           enum: [central, northern, kansai, hokkaido]
 *       - in: query
 *         name: season
 *         schema:
 *           type: string
 *           enum: [spring, summer, autumn, winter]
 *       - in: query
 *         name: sort
 *         schema: { type: string, enum: [name, region] }
 *       - in: query
 *         name: order
 *         schema: { type: string, enum: [asc, desc] }
 *     responses:
 *       200:
 *         description: Paginated list of trips
 *       400:
 *         description: Invalid page or limit parameter
 *       500:
 *         description: Failed to fetch trips
 */

// Get all trips
router.get('/trips', getAllTrips);

/**
 * @openapi
 * /api/trips/{id}:
 *   get:
 *     summary: Get one trip by ID
 *     tags:
 *       - Trips
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: The trip ID
 *     responses:
 *       200:
 *         description: Trip found
 *       404:
 *         description: Trip not found
 *       500:
 *         description: Failed to fetch trip
 */

// Get one trip by ID
router.get('/trips/:id', getTripById);

export default router;
