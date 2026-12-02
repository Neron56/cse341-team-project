import railTripsRouter from './trips.js';
import { trainsApi, trainsPage } from './trains.js';
import { Router } from 'express';
import { homePage, aboutPage, testErrorPage } from './index.js';
import tripsApi from './trips-api.js';
import stationsApi, { stationByIdApi } from './stations.js';
import tripStationsApi from './trip-stations.js';

const router = Router();

// Home page
router.get('/', homePage);

// About page
router.get('/about', aboutPage);

// Trains page
router.get('/trains', trainsPage);

// Trips API
router.get('/api/trips', tripsApi);

// Trains API
router.get('/api/trains', trainsApi);

// Rail trips
router.use('/trips', railTripsRouter);

// Test 500 error page
router.get('/500', testErrorPage);

// Stations API
router.get('/api/stations', stationsApi);

router.get('/api/stations/:stationId', stationByIdApi);

router.get('/api/trips/:tripId/stations', tripStationsApi);

export default router;