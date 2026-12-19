import express from 'express';
import db from '../db/db.js';
import { verifyToken, requireRole, logAudit } from '../middleware/auth.js';
import { makeId, indexBy, sendError, notifyUser } from '../utils/helpers.js';

const router = express.Router();
const STAFF_ROLES = ['SUPER_ADMIN', 'DEPT_ADMIN', 'EVENT_COORDINATOR'];
const VALID_EVENT_STATUSES = ['DRAFT', 'RECRUITMENT_OPEN', 'RECRUITMENT_CLOSED', 'STAFFING_FINALIZED', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED'];

// List events (with optional department/status filter)
router.get('/', (req, res) => {
  const { department_id, status } = req.query;
  const events = db.find('events', e =>
    (!department_id || e.department_id === department_id) &&
    (!status || e.status === status)
  );
  const deptMap = indexBy(db.find('departments'));

  res.json({
    success: true,
    data: events.map(e => ({ ...e, department: deptMap.get(e.department_id) }))
  });
});

// Get single event with roles, shifts, and requirements
router.get('/:id', (req, res) => {
  const event = db.findOne('events', e => e.id === req.params.id);
  if (!event) return sendError(res, 404, 'Event not found');

  const department = db.findOne('departments', d => d.id === event.department_id);
  const roles = db.find('event_roles', r => r.event_id === event.id);
  const roleIdSet = new Set(roles.map(r => r.id));
  const shifts = db.find('shifts', s => roleIdSet.has(s.event_role_id));
  const roleSkills = db.find('role_required_skills', rs => roleIdSet.has(rs.event_role_id));
  const skillMap = indexBy(db.find('skills'));

  const enrichedRoles = roles.map(r => ({
    ...r,
    required_skills: roleSkills
      .filter(rs => rs.event_role_id === r.id)
      .map(rs => ({ ...rs, skill: skillMap.get(rs.skill_id) })),
    shifts: shifts.filter(s => s.event_role_id === r.id)
  }));

  res.json({ success: true, data: { ...event, department, roles: enrichedRoles } });
});

// Create new event
router.post('/', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const { title, description, banner_url, venue_name, start_date, end_date, registration_deadline, department_id } = req.body;
  if (!title || !venue_name || !start_date || !end_date) {
    return sendError(res, 400, 'Missing required event fields');
  }

  const eventId = makeId('evt');
  const newEvent = db.insert('events', {
    id: eventId,
    department_id: department_id || req.user.department_id || 'dept-scse',
    created_by: req.user.id,
    title,
    description: description || '',
    banner_url: banner_url || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&q=80',
    venue_name,
    start_date,
    end_date,
    registration_deadline: registration_deadline || start_date,
    status: 'DRAFT',
    risk_score: 0.20
  });

  logAudit(req.user.id, 'CREATE_EVENT', 'events', eventId, {}, newEvent);
  res.status(201).json({ success: true, data: newEvent });
});

// Update event status
router.patch('/:id/status', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const { status } = req.body;
  if (!VALID_EVENT_STATUSES.includes(status)) {
    return sendError(res, 400, 'Invalid status');
  }

  const updated = db.update('events', e => e.id === req.params.id, { status });
  if (!updated) return sendError(res, 404, 'Event not found');

  logAudit(req.user.id, 'UPDATE_EVENT_STATUS', 'events', req.params.id, {}, { status });
  res.json({ success: true, data: updated });
});

// Edit event details
router.patch('/:id', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const existing = db.findOne('events', e => e.id === req.params.id);
  if (!existing) return sendError(res, 404, 'Event not found');

  const allowedFields = ['title', 'description', 'banner_url', 'venue_name', 'start_date', 'end_date', 'registration_deadline', 'department_id', 'status'];
  const updates = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      if (field === 'status' && !VALID_EVENT_STATUSES.includes(req.body.status)) {
        return sendError(res, 400, 'Invalid event status');
      }
      updates[field] = req.body[field];
    }
  }

  const updated = db.update('events', e => e.id === req.params.id, updates);
  logAudit(req.user.id, 'UPDATE_EVENT', 'events', req.params.id, existing, updates);
  res.json({ success: true, data: updated });
});

// Delete event and dependent roles/shifts/applications
router.delete('/:id', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const existing = db.findOne('events', e => e.id === req.params.id);
  if (!existing) return sendError(res, 404, 'Event not found');

  const roles = db.find('event_roles', r => r.event_id === req.params.id);
  const roleIdSet = new Set(roles.map(r => r.id));

  db.data.events = db.find('events', e => e.id !== req.params.id);
  db.data.event_roles = db.find('event_roles', r => r.event_id !== req.params.id);
  db.data.shifts = db.find('shifts', s => !roleIdSet.has(s.event_role_id));
  db.data.applications = db.find('applications', a => a.event_id !== req.params.id);
  db.saveDatabase();

  logAudit(req.user.id, 'DELETE_EVENT', 'events', req.params.id, existing, {});
  res.json({ success: true, message: 'Event deleted successfully' });
});

// Edit Role capacity/priority
router.patch('/roles/:roleId', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const updates = {};
  if (req.body.title !== undefined) updates.title = req.body.title;
  if (req.body.description !== undefined) updates.description = req.body.description;
  if (req.body.priority !== undefined) updates.priority = req.body.priority;
  if (req.body.capacity !== undefined) updates.capacity = Math.max(1, parseInt(req.body.capacity, 10) || 1);

  const updated = db.update('event_roles', r => r.id === req.params.roleId, updates);
  if (!updated) return sendError(res, 404, 'Role not found');
  res.json({ success: true, data: updated });
});

// Edit Shift capacity/location/times
router.patch('/shifts/:shiftId', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const updates = {};
  if (req.body.title !== undefined) updates.title = req.body.title;
  if (req.body.reporting_location !== undefined) updates.reporting_location = req.body.reporting_location;
  if (req.body.start_time !== undefined) updates.start_time = req.body.start_time;
  if (req.body.end_time !== undefined) updates.end_time = req.body.end_time;
  if (req.body.capacity !== undefined) updates.capacity = Math.max(1, parseInt(req.body.capacity, 10) || 1);
  if (req.body.min_capacity !== undefined) updates.min_capacity = Math.max(1, parseInt(req.body.min_capacity, 10) || 1);

  const updated = db.update('shifts', s => s.id === req.params.shiftId, updates);
  if (!updated) return sendError(res, 404, 'Shift not found');
  res.json({ success: true, data: updated });
});

// Event Announcements
router.get('/:id/announcements', verifyToken, (req, res) => {
  const list = db.find('announcements', a => a.event_id === req.params.id).reverse();
  res.json({ success: true, data: list });
});

router.post('/:id/announcements', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const event = db.findOne('events', e => e.id === req.params.id);
  if (!event) return sendError(res, 404, 'Event not found');

  const { title, message, audience = 'EVENT_PARTICIPANTS' } = req.body;
  if (!title?.trim() || !message?.trim()) {
    return sendError(res, 400, 'Announcement title and message are required');
  }

  let recipientUserIds = new Set();
  if (audience === 'ALL_VOLUNTEERS') {
    db.find('users', u => u.role === 'VOLUNTEER' && u.is_active !== false).forEach(u => recipientUserIds.add(u.id));
  } else {
    const profileMap = indexBy(db.find('volunteer_profiles'));
    const apps = db.find('applications', a => a.event_id === event.id && a.status !== 'REJECTED' && a.status !== 'CANCELLED');
    apps.forEach(a => {
      const vp = profileMap.get(a.volunteer_profile_id);
      if (vp?.user_id) recipientUserIds.add(vp.user_id);
    });
    const roleIds = new Set(db.find('event_roles', r => r.event_id === event.id).map(r => r.id));
    const shiftIds = new Set(db.find('shifts', s => roleIds.has(s.event_role_id)).map(s => s.id));
    db.find('assignments', asg => shiftIds.has(asg.shift_id)).forEach(asg => {
      const vp = profileMap.get(asg.volunteer_profile_id);
      if (vp?.user_id) recipientUserIds.add(vp.user_id);
    });
  }

  recipientUserIds.forEach(uid => {
    notifyUser(uid, {
      title: `[${event.title}] ${title.trim()}`,
      message: message.trim(),
      type: 'EVENT_ANNOUNCEMENT',
      link: '/volunteer/events'
    }, false);
  });

  const announcement = db.insert('announcements', {
    id: makeId('ann'),
    event_id: event.id,
    title: title.trim(),
    message: message.trim(),
    audience,
    recipients_count: recipientUserIds.size,
    sent_by: req.user.id,
    sender_name: req.user.full_name
  }, false);

  db.saveDatabase();
  logAudit(req.user.id, 'SEND_ANNOUNCEMENT', 'events', event.id, {}, { title, recipients_count: recipientUserIds.size });
  res.status(201).json({ success: true, data: announcement });
});

// Add Role to Event
router.post('/:id/roles', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const { title, description, capacity, priority, required_skills } = req.body;
  if (!title || !capacity) {
    return sendError(res, 400, 'Role title and capacity required');
  }

  const roleId = makeId('role');
  const hasSkills = Array.isArray(required_skills) && required_skills.length > 0;
  const role = db.insert('event_roles', {
    id: roleId,
    event_id: req.params.id,
    title,
    description: description || '',
    capacity: parseInt(capacity, 10),
    priority: priority || 'MEDIUM'
  }, !hasSkills);

  if (hasSkills) {
    required_skills.forEach(rs => {
      db.insert('role_required_skills', {
        id: makeId('rrs'),
        event_role_id: roleId,
        skill_id: rs.skill_id,
        min_proficiency: rs.min_proficiency || 1,
        is_mandatory: rs.is_mandatory !== false
      }, false);
    });
    db.saveDatabase();
  }

  res.status(201).json({ success: true, data: role });
});

// Add Shift to Role
router.post('/roles/:roleId/shifts', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const { title, start_time, end_time, reporting_location, capacity, min_capacity } = req.body;
  if (!title || !start_time || !end_time) {
    return sendError(res, 400, 'Shift title, start_time and end_time required');
  }

  const shift = db.insert('shifts', {
    id: makeId('shift'),
    event_role_id: req.params.roleId,
    title,
    start_time,
    end_time,
    reporting_location: reporting_location || 'Main Auditorium Foyer',
    capacity: parseInt(capacity, 10) || 1,
    min_capacity: parseInt(min_capacity, 10) || 1,
    status: 'SCHEDULED'
  });

  res.status(201).json({ success: true, data: shift });
});

export default router;
