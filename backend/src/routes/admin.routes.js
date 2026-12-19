import express from 'express';
import bcrypt from 'bcryptjs';
import db from '../db/db.js';
import { verifyToken, requireRole, logAudit } from '../middleware/auth.js';
import { makeId, sanitizeUser, sendError, getSystemConfig } from '../utils/helpers.js';

const router = express.Router();
const VALID_ROLES = ['VOLUNTEER', 'EVENT_COORDINATOR', 'DEPT_ADMIN', 'SUPER_ADMIN'];

router.use(verifyToken, requireRole('SUPER_ADMIN'));

// 1. User Management (Full CRUD + Activation / Suspension)
router.get('/users', (req, res) => {
  const users = db.find('users');
  const profilesByUser = new Map(db.find('volunteer_profiles').map(vp => [vp.user_id, vp]));
  res.json({
    success: true,
    data: users.map(u => sanitizeUser(u, profilesByUser.get(u.id) || null))
  });
});

router.post('/users', async (req, res) => {
  const { email, password = 'Password@123', full_name, role = 'VOLUNTEER', department_id = null, phone = '', reg_no } = req.body;
  if (!email?.trim() || !full_name?.trim() || !VALID_ROLES.includes(role)) {
    return sendError(res, 400, 'Valid email, full_name, and role are required');
  }

  const existing = await db.getUserByEmail(email.trim());
  if (existing) return sendError(res, 409, 'Email already exists');

  const userId = makeId('usr');
  const created = await db.createUser({
    id: userId,
    email: email.trim().toLowerCase(),
    password_hash: bcrypt.hashSync(password, 10),
    full_name: full_name.trim(),
    phone: phone.trim(),
    role,
    department_id: department_id || null,
    is_active: true
  });

  let profile = null;
  if (role === 'VOLUNTEER') {
    profile = await db.saveVolunteerProfile({
      id: makeId('vp'),
      user_id: userId,
      reg_no: reg_no || '121' + Math.floor(10000 + Math.random() * 90000),
      department_id: department_id || 'dept-scse',
      year_of_study: 2,
      cgpa: 8.5,
      bio: 'LPU student volunteer',
      total_verified_hours: 0,
      average_rating: 5.0,
      total_events_completed: 0
    });
  }

  logAudit(req.user.id, 'ADMIN_CREATE_USER', 'users', userId, {}, { email: created.email, role });
  res.status(201).json({ success: true, data: sanitizeUser(created, profile) });
});

router.patch('/users/:id', (req, res) => {
  const existing = db.findOne('users', u => u.id === req.params.id);
  if (!existing) return sendError(res, 404, 'User not found');

  const updates = {};
  if (req.body.full_name !== undefined) updates.full_name = String(req.body.full_name).trim();
  if (req.body.phone !== undefined) updates.phone = String(req.body.phone).trim();
  if (req.body.department_id !== undefined) updates.department_id = req.body.department_id || null;
  if (req.body.role !== undefined) {
    if (!VALID_ROLES.includes(req.body.role)) return sendError(res, 400, 'Invalid role');
    updates.role = req.body.role;
  }

  const updated = db.update('users', u => u.id === req.params.id, updates);
  logAudit(req.user.id, 'ADMIN_UPDATE_USER', 'users', req.params.id, { role: existing.role }, updates);
  res.json({ success: true, data: sanitizeUser(updated) });
});

router.patch('/users/:id/status', (req, res) => {
  if (req.params.id === req.user.id && req.body.is_active === false) {
    return sendError(res, 400, 'Cannot suspend your own Super Admin account');
  }
  const existing = db.findOne('users', u => u.id === req.params.id);
  if (!existing) return sendError(res, 404, 'User not found');

  const nextState = Boolean(req.body.is_active);
  const updated = db.update('users', u => u.id === req.params.id, { is_active: nextState });
  logAudit(req.user.id, nextState ? 'ACTIVATE_USER' : 'SUSPEND_USER', 'users', req.params.id);
  res.json({ success: true, data: sanitizeUser(updated) });
});

router.delete('/users/:id', (req, res) => {
  if (req.params.id === req.user.id) {
    return sendError(res, 400, 'Cannot delete your own Super Admin account');
  }
  const removed = db.remove('users', u => u.id === req.params.id);
  if (!removed) return sendError(res, 404, 'User not found');
  db.remove('volunteer_profiles', vp => vp.user_id === req.params.id);
  logAudit(req.user.id, 'ADMIN_DELETE_USER', 'users', req.params.id);
  res.json({ success: true, message: 'User deleted' });
});

// 2. Custom Role Permissions
router.get('/permissions', (req, res) => {
  res.json({ success: true, data: getSystemConfig().role_permissions });
});

router.put('/permissions', (req, res) => {
  const cfg = getSystemConfig();
  const nextPermissions = { ...cfg.role_permissions, ...(req.body || {}) };
  db.data.system_config = { ...cfg, role_permissions: nextPermissions };
  db.saveDatabase();
  logAudit(req.user.id, 'UPDATE_ROLE_PERMISSIONS', 'system_config', 'role_permissions');
  res.json({ success: true, data: nextPermissions });
});

// 3. Global Settings
router.get('/settings', (req, res) => {
  res.json({ success: true, data: getSystemConfig().global_settings });
});

router.put('/settings', (req, res) => {
  const cfg = getSystemConfig();
  const nextSettings = { ...cfg.global_settings, ...(req.body || {}) };
  db.data.system_config = { ...cfg, global_settings: nextSettings };
  db.saveDatabase();
  logAudit(req.user.id, 'UPDATE_GLOBAL_SETTINGS', 'system_config', 'global_settings', cfg.global_settings, nextSettings);
  res.json({ success: true, data: nextSettings });
});

// 4. Database Backup & Recovery
router.get('/backup', (req, res) => {
  logAudit(req.user.id, 'DATABASE_BACKUP_EXPORT', 'database', 'snapshot');
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="eventsphere_backup_${new Date().toISOString().slice(0, 10)}.json"`);
  res.send(JSON.stringify({
    exported_at: new Date().toISOString(),
    exported_by: req.user.email,
    data: db.data
  }, null, 2));
});

router.post('/restore', (req, res) => {
  const snapshot = req.body?.data || req.body;
  if (!snapshot || !Array.isArray(snapshot.users) || !Array.isArray(snapshot.events) || !Array.isArray(snapshot.departments)) {
    return sendError(res, 400, 'Invalid backup snapshot format. Expected { users, events, departments } arrays.');
  }
  db.saveDatabase(snapshot);
  logAudit(req.user.id, 'DATABASE_RESTORE', 'database', 'snapshot', {}, { users: snapshot.users.length, events: snapshot.events.length });
  res.json({ success: true, message: 'Database snapshot restored successfully', counts: db.getDatabaseStatus().data_counts });
});

// 5. System Security Monitoring
router.get('/security-summary', (req, res) => {
  const users = db.find('users');
  const logs = db.find('audit_logs');
  const duties = db.find('duty_records');
  const failedLogins = logs.filter(l => l.action === 'LOGIN_FAILED' || l.action === 'LOGIN_BLOCKED_SUSPENDED');

  res.json({
    success: true,
    data: {
      total_users: users.length,
      active_users: users.filter(u => u.is_active !== false).length,
      suspended_users: users.filter(u => u.is_active === false).length,
      failed_login_events: failedLogins.length,
      total_audit_events: logs.length,
      verified_duty_hashes: duties.filter(d => Boolean(d.verification_hash)).length,
      recent_security_events: logs.slice(-20).reverse(),
      jwt_expiry_policy: '7d',
      hash_algorithm: 'SHA-256 + bcrypt'
    }
  });
});

// 6. Third-Party Integrations
router.get('/integrations', (req, res) => {
  res.json({ success: true, data: getSystemConfig().integrations });
});

router.put('/integrations', (req, res) => {
  const cfg = getSystemConfig();
  const nextIntegrations = { ...cfg.integrations, ...(req.body || {}) };
  db.data.system_config = { ...cfg, integrations: nextIntegrations };
  db.saveDatabase();
  logAudit(req.user.id, 'UPDATE_INTEGRATIONS', 'system_config', 'integrations');
  res.json({ success: true, data: nextIntegrations });
});

router.post('/integrations/test', async (req, res) => {
  const cfg = getSystemConfig();
  const optimizerUrl = cfg.integrations.optimizer_url || 'http://localhost:8000';
  let optimizerStatus = 'offline (using local JS solver fallback)';

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const resp = await fetch(`${optimizerUrl}/health`, { signal: controller.signal });
    clearTimeout(timer);
    if (resp.ok) optimizerStatus = 'connected (OR-Tools CP-SAT healthy)';
  } catch {
    // fallback message already set
  }

  db.data.system_config = {
    ...cfg,
    integrations: { ...cfg.integrations, last_sync_at: new Date().toISOString() }
  };
  db.saveDatabase();

  res.json({
    success: true,
    data: {
      optimizer_status: optimizerStatus,
      database_status: db.getDatabaseStatus().database_type,
      webhook_configured: Boolean(cfg.integrations.webhook_url),
      tested_at: new Date().toISOString()
    }
  });
});

export default router;
