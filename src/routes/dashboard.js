import { Router } from 'express';
import { requireApiLogin, requirePageLogin } from '../middleware/auth.js';
import { dashboardBookings, dashboardPage } from '../controllers/dashboard.js';

const router = Router();
const noStore = (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  return next();
};

router.get('/dashboard', noStore, requirePageLogin(), dashboardPage);
router.get('/api/dashboard/bookings', noStore, requireApiLogin(), dashboardBookings);

export default router;
