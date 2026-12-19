import jwt from 'jsonwebtoken';
import db from '../db/db.js';
import { makeId } from '../utils/helpers.js';

const JWT_SECRET = process.env.JWT_SECRET || 'lpu-eventsphere-super-secret-jwt-key-2026';

export const generateToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      department_id: user.department_id,
      full_name: user.full_name
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

export const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Authentication token required' }
    });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Invalid or expired token' }
      });
    }
    const dbUser = db.findOne('users', u => u.id === decoded.id);
    if (dbUser && dbUser.is_active === false) {
      return res.status(403).json({
        success: false,
        error: { code: 'ACCOUNT_SUSPENDED', message: 'Your account is suspended. Contact Super Admin.' }
      });
    }
    req.user = decoded;
    next();
  });
};

export const requireRole = (allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' }
      });
    }

    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Access denied. Requires one of roles: ${roles.join(', ')}`
        }
      });
    }
    next();
  };
};

export const logAudit = (userId, action, entityType, entityId, oldValues = {}, newValues = {}) => {
  try {
    db.insert('audit_logs', {
      id: makeId('aud'),
      user_id: userId,
      action,
      entity_type: entityType,
      entity_id: entityId,
      old_values: oldValues,
      new_values: newValues,
      created_at: new Date().toISOString()
    });
  } catch (err) {
    console.error('Failed to log audit event:', err);
  }
};

