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
  phone: user.phone || '',
  role: user.role,
  department_id: user.department_id,
  is_active: user.is_active !== false,
  profile
});

export const DEFAULT_SYSTEM_CONFIG = {
  global_settings: {
    campus_name: 'Lovely Professional University (LPU)',
    max_weekly_duty_hours: 20,
    allow_self_registration: true,
    require_qr_checkin: false,
    auto_reminders_enabled: true,
    academic_term: '2026-27 Autumn/Spring'
  },
  role_permissions: {
    VOLUNTEER: {
      browse_events: true,
      register_cancel_events: true,
      qr_checkin_pass: true,
      download_certificates: true,
      submit_support_feedback: true
    },
    EVENT_COORDINATOR: {
      create_edit_delete_events: true,
      manage_club_members: true,
      screen_approve_reject: true,
      manage_attendance_qr: true,
      verify_duty_hours: true,
      send_announcements: true,
      request_budgets: true
    },
    DEPT_ADMIN: {
      university_wide_oversight: true,
      approve_major_events: true,
      monitor_policy_compliance: true,
      review_budgets: true,
      export_consolidated_reports: true
    },
    SUPER_ADMIN: {
      full_crud_access: true,
      manage_users_and_suspension: true,
      configure_rbac_permissions: true,
      global_settings_and_integrations: true,
      database_backup_restore: true,
      security_monitoring: true
    }
  },
  integrations: {
    optimizer_url: process.env.OPTIMIZER_URL || 'http://localhost:8000',
    webhook_url: '',
    webhook_enabled: false,
    smtp_relay_host: 'smtp.lpu.in',
    smtp_enabled: false,
    ums_sync_enabled: true,
    last_sync_at: null
  }
};

export const getSystemConfig = () => {
  if (!db.data.system_config) {
    db.data.system_config = structuredClone(DEFAULT_SYSTEM_CONFIG);
    db.saveDatabase();
  }
  return {
    global_settings: { ...DEFAULT_SYSTEM_CONFIG.global_settings, ...(db.data.system_config.global_settings || {}) },
    role_permissions: { ...DEFAULT_SYSTEM_CONFIG.role_permissions, ...(db.data.system_config.role_permissions || {}) },
    integrations: { ...DEFAULT_SYSTEM_CONFIG.integrations, ...(db.data.system_config.integrations || {}) }
  };
};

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
