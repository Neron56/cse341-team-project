import { findDashboardBookings } from '../models/dashboard.js';

export const dashboardPage = (req, res) => {
  return res.render('dashboard', { title: 'My Dashboard' });
};

export const dashboardBookings = async (req, res) => {
  if (Object.keys(req.query).length) {
    return res.status(400).json({ error: 'Query parameters are not supported.' });
  }

  try {
    const bookings = await findDashboardBookings(req.session.user._id);
    if (bookings === null) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    return res.json({ bookings });
  } catch {
    return res.status(500).json({ error: 'Unable to load your bookings.' });
  }
};
