import crypto from 'crypto';
import db from '../db/db.js';

export const makeId = (prefix) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

export const indexBy = (items = [], key = 'id') => {
  const map = new Map();
  for (const item of items) {
    map.set(item[key], item);
  }
  return map;
};

export const sanitizeUser = (user, profile = null) => ({
  id: user.id,
  email: user.email,
  full_name: user.full_name,
  role: user.role,
  department_id: user.department_id,
  profile
});

export const sendError = (res, status, message, extra = {}) =>
  res.status(status).json({ success: false, error: { message, ...extra } });

export const notifyUser = (userId, { title, message, type, link }, save = true) =>
  db.insert(
    'notifications',
    {
      id: makeId('notif'),
      user_id: userId,
      title,
      message,
      type,
      link,
      is_read: false
    },
    save
  );
