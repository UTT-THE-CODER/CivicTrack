import { Router } from 'express';
import { register, login, me } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
const router = Router();
router.post('/auth/register', register);
router.post('/auth/login', login);
router.get('/users/me', requireAuth, me);
export default router;
