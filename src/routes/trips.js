import {
    bookingPage,
    processBookingRequest,
    bookingConfirmationPage
} from '../controllers/bookings.js';
import listTripsPage from './list.js';
import tripDetailsPage from './details.js';
import { Router } from 'express';
import { bookingLogin, bookingAccess } from '../middleware/bookings.js';

const router = Router();

// List all trips
router.get('/', listTripsPage);

// Trip details page
router.get('/:tripId', tripDetailsPage);

// Book ticket
router.get('/booking/:scheduleId', bookingLogin(true), bookingPage);
router.post('/book', bookingLogin(true), processBookingRequest);

// Booking confirmation page
router.get('/confirmation/:bookingId', bookingLogin(true), bookingAccess(true), bookingConfirmationPage);

export default router;
