import express from 'express';
import db from '../db/db.js';
import { verifyToken, requireRole, logAudit } from '../middleware/auth.js';
import { makeId, indexBy, notifyUser, sendError } from '../utils/helpers.js';

const router = express.Router();
const STAFF_ROLES = ['SUPER_ADMIN', 'DEPT_ADMIN', 'EVENT_COORDINATOR'];

// List meetings visible to the current authenticated user
router.get('/', verifyToken, (req, res) => {
  const { event_id, meeting_type } = req.query;
  const eventMap = indexBy(db.find('events'));

  const filtered = db.find('meetings', m => {
    if (event_id && m.event_id !== event_id) return false;
    if (meeting_type && m.meeting_type !== meeting_type) return false;
    if (req.user.role !== 'VOLUNTEER') return true;
    const targets = m.target_roles || [];
    return targets.includes('VOLUNTEER') || targets.includes('ALL') || m.organizer_id === req.user.id;
  })
    .map(m => ({ ...m, event_title: m.event_id ? (eventMap.get(m.event_id)?.title || null) : null }))
    .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));

  res.json({ success: true, data: filtered });
});

// Schedule a new meeting (Available to Student, Coordinator, Dean, Authorities)
router.post('/', verifyToken, async (req, res) => {
  const { title, meeting_type, event_id, scheduled_at, duration_minutes, location_or_link, agenda, target_roles } = req.body;
  if (!title || !scheduled_at) {
    return sendError(res, 400, 'Meeting title and scheduled_at timestamp are required');
  }

  const organizer = await db.getUserById(req.user.id);
  const rolesArray = Array.isArray(target_roles) && target_roles.length > 0
    ? target_roles
    : req.user.role === 'VOLUNTEER'
      ? ['EVENT_COORDINATOR', 'VOLUNTEER']
      : ['VOLUNTEER', 'EVENT_COORDINATOR', 'DEPT_ADMIN', 'SUPER_ADMIN'];

  const meetingId = makeId('mtg');
  const meeting = db.insert('meetings', {
    id: meetingId,
    title: title.trim(),
    meeting_type: meeting_type || 'COORDINATOR_SYNC',
    event_id: event_id || null,
    scheduled_at,
    duration_minutes: parseInt(duration_minutes, 10) || 30,
    location_or_link: (location_or_link || 'Block 32 Seminar Room / Google Meet').trim(),
    agenda: (agenda || '').trim(),
    target_roles: rolesArray,
    organizer_id: req.user.id,
    organizer_name: organizer?.full_name || 'LPU Member',
    organizer_role: req.user.role,
    status: 'SCHEDULED',
    notes: '',
    rsvps: [{
      user_id: req.user.id,
      name: organizer?.full_name || 'Organizer',
      role: req.user.role,
      status: 'ACCEPTED',
      updated_at: new Date().toISOString()
    }]
  }, false);

  for (const u of db.find('users')) {
    if (u.id !== req.user.id && (rolesArray.includes('ALL') || rolesArray.includes(u.role))) {
      notifyUser(u.id, {
        title: `New Meeting: ${meeting.title}`,
        message: `Scheduled by ${meeting.organizer_name} on ${new Date(scheduled_at).toLocaleString()} at ${meeting.location_or_link}.`,
        type: 'MEETING',
        link: '/meetings'
      }, false);
    }
  }
  db.saveDatabase();

  logAudit(req.user.id, 'SCHEDULE_MEETING', 'meetings', meetingId, {}, { title: meeting.title });
  res.status(201).json({ success: true, data: meeting });
});

// Update meeting status, notes/minutes, or reschedule
router.patch('/:id/status', verifyToken, (req, res) => {
  const { status, notes, scheduled_at, location_or_link } = req.body;
  const existing = db.findOne('meetings', m => m.id === req.params.id);
  if (!existing) return sendError(res, 404, 'Meeting not found');

  if (!STAFF_ROLES.includes(req.user.role) && existing.organizer_id !== req.user.id) {
    return sendError(res, 403, 'Not authorized to update this meeting');
  }

  const validStatuses = ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];
  if (status && !validStatuses.includes(status)) {
    return sendError(res, 400, 'Invalid meeting status');
  }

  const updates = {};
  if (status) updates.status = status;
  if (notes !== undefined) updates.notes = notes;
  if (scheduled_at) updates.scheduled_at = scheduled_at;
  if (location_or_link) updates.location_or_link = location_or_link;

  const updated = db.update('meetings', m => m.id === req.params.id, updates);
  logAudit(req.user.id, 'UPDATE_MEETING', 'meetings', req.params.id, {}, updates);
  res.json({ success: true, data: updated });
});

// RSVP to a meeting
router.post('/:id/rsvp', verifyToken, async (req, res) => {
  const { status } = req.body;
  if (!['ACCEPTED', 'DECLINED', 'MAYBE'].includes(status)) {
    return sendError(res, 400, 'Invalid RSVP status');
  }

  const meeting = db.findOne('meetings', m => m.id === req.params.id);
  if (!meeting) return sendError(res, 404, 'Meeting not found');

  const user = await db.getUserById(req.user.id);
  const existingRsvps = Array.isArray(meeting.rsvps) ? [...meeting.rsvps] : [];
  const idx = existingRsvps.findIndex(r => r.user_id === req.user.id);
  const entry = {
    user_id: req.user.id,
    name: user?.full_name || 'LPU User',
    role: req.user.role,
    status,
    updated_at: new Date().toISOString()
  };

  if (idx >= 0) existingRsvps[idx] = entry;
  else existingRsvps.push(entry);

  const updated = db.update('meetings', m => m.id === req.params.id, { rsvps: existingRsvps });
  res.json({ success: true, data: updated });
});

// List interviews (Student sees their own; Coordinator/Dean/Authorities see all)
router.get('/interviews', verifyToken, (req, res) => {
  const { event_id } = req.query;
  const appMap = indexBy(db.find('applications'));
  const evalMap = indexBy(db.find('interview_evaluations'), 'interview_id');
  const profileMap = indexBy(db.find('volunteer_profiles'));
  const userMap = indexBy(db.find('users'));
  const eventMap = indexBy(db.find('events'));
  const roleMap = indexBy(db.find('event_roles'));

  let myProfileId = null;
  if (req.user.role === 'VOLUNTEER') {
    const myProfile = db.findOne('volunteer_profiles', p => p.user_id === req.user.id);
    myProfileId = myProfile ? myProfile.id : '__none__';
  }

  const enriched = db.find('interviews')
    .reduce((acc, intv) => {
      const app = appMap.get(intv.application_id);
      if (!app) return acc;
      if (event_id && app.event_id !== event_id) return acc;
      if (myProfileId && app.volunteer_profile_id !== myProfileId) return acc;

      const profile = profileMap.get(app.volunteer_profile_id);
      const student = profile ? userMap.get(profile.user_id) : null;
      const interviewer = userMap.get(intv.interviewer_id);
      const event = eventMap.get(app.event_id);
      const role = roleMap.get(app.preferred_role_id);

      acc.push({
        ...intv,
        application_status: app.status,
        application_statement: app.statement,
        event: event ? { id: event.id, title: event.title, venue_name: event.venue_name } : null,
        role: role ? { id: role.id, title: role.title } : null,
        volunteer: {
          profile_id: profile?.id || null,
          name: student?.full_name || 'Student Applicant',
          email: student?.email || '',
          reg_no: profile?.reg_no || ''
        },
        interviewer: {
          id: interviewer?.id || intv.interviewer_id,
          name: interviewer?.full_name || 'Coordinator Panel',
          role: interviewer?.role || 'EVENT_COORDINATOR'
        },
        evaluation: evalMap.get(intv.id) || null
      });
      return acc;
    }, [])
    .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));

  res.json({ success: true, data: enriched });
});

// Schedule an interview directly by application_id
router.post('/interviews/direct', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const { application_id, scheduled_at, duration_minutes, location_or_link } = req.body;
  if (!application_id || !scheduled_at) {
    return sendError(res, 400, 'application_id and scheduled_at are required');
  }

  const app = db.findOne('applications', a => a.id === application_id);
  if (!app) return sendError(res, 404, 'Application not found');

  const interviewId = makeId('intv');
  const interview = db.insert('interviews', {
    id: interviewId,
    application_id,
    interviewer_id: req.user.id,
    scheduled_at,
    duration_minutes: parseInt(duration_minutes, 10) || 15,
    location_or_link: (location_or_link || 'Block 32 Interview Cabin 4').trim(),
    status: 'SCHEDULED'
  }, false);

  db.update('applications', a => a.id === application_id, { status: 'INTERVIEW_SCHEDULED' }, false);

  const profile = db.findOne('volunteer_profiles', p => p.id === app.volunteer_profile_id);
  if (profile) {
    notifyUser(profile.user_id, {
      title: 'Interview Scheduled',
      message: `Your volunteer interview is scheduled for ${new Date(scheduled_at).toLocaleString()} at ${interview.location_or_link}.`,
      type: 'INTERVIEW',
      link: '/interviews'
    }, false);
  }
  db.saveDatabase();

  logAudit(req.user.id, 'SCHEDULE_INTERVIEW', 'interviews', interviewId);
  res.status(201).json({ success: true, data: interview });
});

// Update interview status / reschedule
router.patch('/interviews/:id/status', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const { status, scheduled_at, location_or_link } = req.body;
  const existing = db.findOne('interviews', i => i.id === req.params.id);
  if (!existing) return sendError(res, 404, 'Interview not found');

  const updates = {};
  if (status) updates.status = status;
  if (scheduled_at) updates.scheduled_at = scheduled_at;
  if (location_or_link) updates.location_or_link = location_or_link;

  const updated = db.update('interviews', i => i.id === req.params.id, updates);
  logAudit(req.user.id, 'UPDATE_INTERVIEW', 'interviews', req.params.id, {}, updates);
  res.json({ success: true, data: updated });
});

export default router;
