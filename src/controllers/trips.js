
import {
  getTripById as findTripById,
  getAllTrips as findAllTrips,
  getPaginatedTrips as findPaginatedTrips,
} from '../models/trips.js';
import {
  PaginationValidationError,
  parsePositiveInteger,
} from '../includes/pagination.js';
import { buildTripFilter, parseTripQuery } from '../includes/trip-query.js';

// API: Get one trip by ID
export async function getTripById(req, res) {
  try {
    const { id } = req.params;

    const trip = await findTripById(id);

    if (!trip) {
      return res.status(404).json({
        error: 'Trip not found',
      });
    }

    return res.status(200).json(trip);
  } catch (error) {
    console.error('Error fetching trip:', error);

    return res.status(500).json({
      error: 'Failed to fetch trip',
    });
  }
}

// API: Get all trips
export async function getAllTrips(req, res) {
  try {
    const page = parsePositiveInteger(req.query.page, 'page', 1, 1000000);
    const limit = parsePositiveInteger(req.query.limit, 'limit', 10, 100);
    const query = parseTripQuery(req.query);
    const filter = buildTripFilter(query);
    const result = await findPaginatedTrips({
      page,
      limit,
      filter,
      sort: query.sort,
      order: query.order,
    });
    return res.status(200).json({
      ...result,
      query: {
        q: query.q,
        region: query.region,
        season: query.season,
        sort: query.sort,
        order: query.order,
      },
    });
  } catch (error) {
    if (error instanceof PaginationValidationError) {
      return res.status(400).json({ error: error.message });
    }
    console.error('Error fetching trips:', error);

    return res.status(500).json({
      error: 'Failed to fetch trips',
    });
  }
}

// EJS: Display the trips list page
export async function listTripsPage(req, res, next) {
  try {
    const trips = await findAllTrips();

    const regions = [...new Set(trips.map((trip) => trip.region))];
    const seasons = [...new Set(trips.map((trip) => trip.bestSeason))];

    return res.render('trips/list', {
      title: 'Scenic Train Trips',
      regions,
      seasons,
    });
  } catch (error) {
    return next(error);
  }
}

// EJS: Display individual trip details
export async function tripDetailsPage(req, res, next) {
  try {
    const { tripId } = req.params;

    const details = await findTripById(tripId);

    if (!details) {
      return res.status(404).render('404', {
        title: 'Trip Not Found',
      });
    }

    return res.render('trips/details', {
      title: 'Trip Details',
      details,
    });
  } catch (error) {
    return next(error);
  }
}
