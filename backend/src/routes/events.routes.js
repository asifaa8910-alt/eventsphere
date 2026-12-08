import express from 'express';
import db from '../db/db.js';
import { verifyToken, requireRole, logAudit } from '../middleware/auth.js';
import { makeId, indexBy, sendError } from '../utils/helpers.js';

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
