import express from 'express';
import bcrypt from 'bcryptjs';
import db from '../db/db.js';
import { generateToken, verifyToken, logAudit } from '../middleware/auth.js';
import { makeId, sanitizeUser, sendError } from '../utils/helpers.js';

const router = express.Router();

// User Login - Fetches user from connected database
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return sendError(res, 400, 'Email and password required');
  }

  const user = await db.getUserByEmail(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    if (user) {
      logAudit(user.id, 'LOGIN_FAILED', 'users', user.id, {}, { email });
    }
    return sendError(res, 401, 'Invalid credentials');
  }
  if (user.is_active === false) {
    logAudit(user.id, 'LOGIN_BLOCKED_SUSPENDED', 'users', user.id, {}, { email });
    return sendError(res, 403, 'Account is suspended. Contact Super Admin.');
  }

  const profile = user.role === 'VOLUNTEER' ? await db.getVolunteerProfile(user.id) : null;
  const token = generateToken(user);

  res.json({
    success: true,
    data: { token, user: sanitizeUser(user, profile) }
  });
});

// User Registration - Stores new user & profile into connected database
router.post('/register', async (req, res) => {
  const { email, password, full_name, phone, reg_no, department_id, year_of_study, bio } = req.body;

  if (!email || !password || !full_name) {
    return sendError(res, 400, 'Missing required user fields');
  }

  const existing = await db.getUserByEmail(email);
  if (existing) {
    return sendError(res, 409, 'Email already registered');
  }

  const userId = makeId('usr');
  const deptId = department_id || 'dept-scse';

  const newUser = await db.createUser({
    id: userId,
    email,
    password_hash: bcrypt.hashSync(password, 10),
    full_name,
    phone: phone || '',
    role: 'VOLUNTEER',
    department_id: deptId
  });

  const newProfile = await db.saveVolunteerProfile({
    id: makeId('vp'),
    user_id: userId,
    reg_no: reg_no || '121' + Math.floor(10000 + Math.random() * 90000),
    department_id: deptId,
    year_of_study: parseInt(year_of_study, 10) || 2,
    cgpa: 8.5,
    bio: bio || 'LPU student volunteer',
    total_verified_hours: 0.0,
    average_rating: 5.0,
    total_events_completed: 0
  });

  res.status(201).json({
    success: true,
    data: { token: generateToken(newUser), user: sanitizeUser(newUser, newProfile) }
  });
});

// Current User Profile - Fetches current authenticated user data from database
router.get('/me', verifyToken, async (req, res) => {
  const user = await db.getUserById(req.user.id);
  if (!user) {
    return sendError(res, 404, 'User not found');
  }

  const profile = user.role === 'VOLUNTEER' ? await db.getVolunteerProfile(user.id) : null;
  res.json({ success: true, data: sanitizeUser(user, profile) });
});

// Database Connection & Storage Status Inspection
router.get('/database-status', (req, res) => {
  res.json({ success: true, data: db.getDatabaseStatus() });
});

export default router;
