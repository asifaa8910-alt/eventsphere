import express from 'express';
import db from '../db/db.js';
import { verifyToken, requireRole, logAudit } from '../middleware/auth.js';
import { makeId, sendError } from '../utils/helpers.js';

const router = express.Router();
const STAFF_ROLES = ['SUPER_ADMIN', 'DEPT_ADMIN', 'EVENT_COORDINATOR'];

// List all departments & clubs
router.get('/', (req, res) => {
  const departments = db.find('departments');
  const eventCounts = new Map();
  const volCounts = new Map();

  for (const e of db.find('events')) {
    eventCounts.set(e.department_id, (eventCounts.get(e.department_id) || 0) + 1);
  }
  for (const p of db.find('volunteer_profiles')) {
    volCounts.set(p.department_id, (volCounts.get(p.department_id) || 0) + 1);
  }

  res.json({
    success: true,
    data: departments.map(d => ({
      ...d,
      events_count: eventCounts.get(d.id) || 0,
      volunteers_count: volCounts.get(d.id) || 0
    }))
  });
});

// Add a new Club / Organization to LPU EventSphere
router.post('/', (req, res) => {
  const { name, code, description, contact_email, category, logo_url, lead_name } = req.body;
  if (!name || !code) {
    return sendError(res, 400, 'Club name and unique code are required');
  }

  const cleanCode = code.toUpperCase().trim().replace(/\s+/g, '_');
  if (db.findOne('departments', d => d.code === cleanCode)) {
    return sendError(res, 409, `A club or department with code "${cleanCode}" already exists`);
  }

  const slug = cleanCode.toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const newDept = db.insert('departments', {
    id: slug ? `dept-${slug}` : makeId('dept'),
    name: name.trim(),
    code: cleanCode,
    description: description?.trim() || 'Official student organization at Lovely Professional University.',
    contact_email: contact_email?.trim() || `${cleanCode.toLowerCase()}@lpu.in`,
    category: category || 'Student Club',
    logo_url: logo_url || '',
    lead_name: lead_name || '',
    is_active: true,
    created_at: new Date().toISOString()
  });

  res.status(201).json({
    success: true,
    message: `Club "${newDept.name}" registered successfully under LPU EventSphere.`,
    data: newDept
  });
});

// Update Club / Department
router.patch('/:id', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const allowed = ['name', 'code', 'description', 'contact_email', 'category', 'logo_url', 'lead_name', 'is_active'];
  const updates = {};
  for (const field of allowed) {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  }
  const updated = db.update('departments', d => d.id === req.params.id, updates);
  if (!updated) return sendError(res, 404, 'Club / department not found');
  logAudit(req.user.id, 'UPDATE_DEPARTMENT', 'departments', req.params.id, {}, updates);
  res.json({ success: true, data: updated });
});

// Delete Club / Department
router.delete('/:id', verifyToken, requireRole(['SUPER_ADMIN', 'DEPT_ADMIN']), (req, res) => {
  const removed = db.remove('departments', d => d.id === req.params.id);
  if (!removed) return sendError(res, 404, 'Club / department not found');
  db.data.club_members = db.find('club_members', m => m.department_id !== req.params.id);
  db.saveDatabase();
  logAudit(req.user.id, 'DELETE_DEPARTMENT', 'departments', req.params.id);
  res.json({ success: true, message: 'Club / department deleted' });
});

// List Club Members (explicit members + student profiles linked to this dept)
router.get('/:id/members', verifyToken, (req, res) => {
  const explicit = db.find('club_members', m => m.department_id === req.params.id);
  const profiles = db.find('volunteer_profiles', vp => vp.department_id === req.params.id);
  const usersById = new Map(db.find('users').map(u => [u.id, u]));

  const seenEmails = new Set(explicit.map(m => (m.email || '').toLowerCase()));
  const profileMembers = profiles
    .map(vp => {
      const u = usersById.get(vp.user_id);
      if (!u || seenEmails.has(u.email.toLowerCase())) return null;
      return {
        id: `vp-mem-${vp.id}`,
        department_id: req.params.id,
        user_id: u.id,
        full_name: u.full_name,
        email: u.email,
        reg_no: vp.reg_no,
        member_role: 'Registered Student Volunteer',
        is_profile_linked: true
      };
    })
    .filter(Boolean);

  res.json({ success: true, data: [...explicit, ...profileMembers] });
});

// Add Club Member
router.post('/:id/members', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const dept = db.findOne('departments', d => d.id === req.params.id);
  if (!dept) return sendError(res, 404, 'Club / department not found');

  const { full_name, email, reg_no, member_role = 'Member' } = req.body;
  if (!full_name?.trim() || !email?.trim()) {
    return sendError(res, 400, 'Member full name and email are required');
  }

  const member = db.insert('club_members', {
    id: makeId('mem'),
    department_id: dept.id,
    full_name: full_name.trim(),
    email: email.trim(),
    reg_no: (reg_no || '').trim(),
    member_role: member_role.trim() || 'Member',
    added_by: req.user.id
  });

  logAudit(req.user.id, 'ADD_CLUB_MEMBER', 'club_members', member.id, {}, { department_id: dept.id });
  res.status(201).json({ success: true, data: member });
});

// Remove Club Member
router.delete('/:id/members/:memberId', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const removed = db.remove('club_members', m => m.id === req.params.memberId && m.department_id === req.params.id);
  if (!removed) return sendError(res, 404, 'Club member not found or is a linked volunteer profile');
  logAudit(req.user.id, 'REMOVE_CLUB_MEMBER', 'club_members', req.params.memberId);
  res.json({ success: true, message: 'Member removed from club' });
});

export default router;
