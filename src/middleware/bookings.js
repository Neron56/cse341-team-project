import { getBookingById } from '../models/bookings.js';

export const bookingLogin = (page = false) => (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!req.user) {
    return page ? res.redirect('/login') : res.status(401).json({ error: 'Authentication required' });
  }
  return next();
};

export const bookingAccess = (page = false) => async (req, res, next) => {
  const id = req.params.id || req.params.bookingId;
  if (!/^JR[A-Z0-9]{1,32}$/.test(id)) {
    if (page) return next(Object.assign(new Error('Invalid booking reference'), { status: 400 }));
    return res.status(400).json({ error: 'Invalid booking reference' });
  }
  try {
    const booking = await getBookingById(id);
    if (!booking) {
      if (page) return next(Object.assign(new Error('Booking not found'), { status: 404 }));
      return res.status(404).json({ error: 'Booking not found' });
    }
    if (req.user.role !== 'admin' && booking.userId?.toString() !== req.user.id) {
      return page ? res.status(403).render('errors/403', { title: 'Forbidden' }) : res.status(403).json({ error: 'Forbidden' });
    }
    req.booking = booking;
    return next();
  } catch (error) {
    return next(error);
  }
};

export function bookingJson(req, res, next) {
  if (!req.is('application/json')) {
    return res.status(400).json({ error: 'A JSON request body is required' });
  }
  return next();
}
