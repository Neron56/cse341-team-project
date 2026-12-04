import { Router } from 'express';
import apiRoutes from './api-routes.js';
import ejsRoutes from './ejs-routes.js';
import { loginPage, registerPage } from './users.js';
import { processLoginForm, processLogout, processUserRegistrationForm } from '../controllers/users.js';
import { adminPage } from './admin.js';
import { requirePageLogin, requirePageRole } from '../middleware/auth.js';

const router = Router();

router.get('/login', loginPage);
router.post('/login', processLoginForm);
router.get('/register', registerPage);
router.post('/register', processUserRegistrationForm);
router.get('/adminDashboard', requirePageRole('admin'), adminPage);
router.get('/logout', requirePageLogin(), (req, res) => res.render('logout', { title: 'Log out' }));
router.post('/logout', requirePageLogin(), processLogout);

router.use('/api', apiRoutes);
router.use('/', ejsRoutes);

export default router;
