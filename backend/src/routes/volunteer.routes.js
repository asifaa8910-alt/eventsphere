import express from 'express';
import db from '../db/db.js';
import { verifyToken, requireRole, logAudit } from '../middleware/auth.js';
import { makeId, indexBy, sendError, notifyUser } from '../utils/helpers.js';

const router = express.Router();
const STAFF_ROLES = ['SUPER_ADMIN', 'DEPT_ADMIN', 'EVENT_COORDINATOR'];

// Volunteer's confirmed shifts and schedule
router.get('/schedule', verifyToken, requireRole('VOLUNTEER'), (req, res) => {
  const profile = db.findOne('volunteer_profiles', vp => vp.user_id === req.user.id);
  if (!profile) return sendError(res, 404, 'Profile not found');

  const assignments = db.find('assignments', a => a.volunteer_profile_id === profile.id);
  const shiftMap = indexBy(db.find('shifts'));
  const roleMap = indexBy(db.find('event_roles'));
  const eventMap = indexBy(db.find('events'));
  const attMap = indexBy(db.find('attendance_logs'), 'assignment_id');

  const schedule = assignments.map(a => {
    const shift = shiftMap.get(a.shift_id);
    const role = shift ? roleMap.get(shift.event_role_id) : null;
    const event = role ? eventMap.get(role.event_id) : null;

    return {
      assignment_id: a.id,
      status: a.status,
      score: a.score,
      explanation: a.explanation,
      shift: shift ? {
        id: shift.id,
        title: shift.title,
        start_time: shift.start_time,
        end_time: shift.end_time,
        location: shift.reporting_location
      } : null,
      role_title: role ? role.title : 'Staff',
      event: event ? {
        id: event.id,
        title: event.title,
        venue: event.venue_name,
        banner_url: event.banner_url
      } : null,
      attendance: attMap.get(a.id) || null
    };
  });

  res.json({ success: true, data: schedule });
});

// Volunteer Passport (Full history, badges, and verified DL records)
router.get('/passport', verifyToken, requireRole('VOLUNTEER'), (req, res) => {
  const profile = db.findOne('volunteer_profiles', vp => vp.user_id === req.user.id);
  if (!profile) return sendError(res, 404, 'Profile not found');

  const duties = db.find('duty_records', d => d.volunteer_profile_id === profile.id);
  const eventMap = indexBy(db.find('events'));
  const asgMap = indexBy(db.find('assignments'));
  const shiftMap = indexBy(db.find('shifts'));
  const badgeMap = indexBy(db.find('badges'));

  const verifiedRecords = duties.map(d => {
    const event = eventMap.get(d.event_id);
    const asg = asgMap.get(d.assignment_id);
    const shift = asg ? shiftMap.get(asg.shift_id) : null;
    return {
      id: d.id,
      event_title: event ? event.title : 'University Event',
      venue: event ? event.venue_name : 'LPU Campus',
      shift_title: shift ? shift.title : 'Event Shift',
      verified_hours: d.verified_hours,
      verification_hash: d.verification_hash,
      verified_at: d.verified_at,
      slip_pdf_url: `/api/v1/duty/duty-records/${d.id}/slip.pdf`,
      certificate_pdf_url: `/api/v1/duty/certificates/${d.id}/certificate.pdf`
    };
  });

  const earnedBadges = db.find('volunteer_badges', vb => vb.volunteer_profile_id === profile.id)
    .map(vb => badgeMap.get(vb.badge_id))
    .filter(Boolean);

  res.json({
    success: true,
    data: {
      profile: {
        id: profile.id,
        reg_no: profile.reg_no,
        total_hours: profile.total_verified_hours,
        events_completed: profile.total_events_completed,
        rating: profile.average_rating,
        cgpa: profile.cgpa,
        bio: profile.bio
      },
      badges: earnedBadges,
      verified_duties: verifiedRecords
    }
  });
});

// Update Availability Grid
router.post('/availability', verifyToken, requireRole('VOLUNTEER'), (req, res) => {
  const { slots } = req.body;
  const profile = db.findOne('volunteer_profiles', vp => vp.user_id === req.user.id);
  if (!profile) return sendError(res, 404, 'Profile not found');

  db.data.volunteer_availability = db.find('volunteer_availability', va => va.volunteer_profile_id !== profile.id);

  if (Array.isArray(slots)) {
    slots.forEach(slot => {
      db.insert('volunteer_availability', {
        id: makeId('va'),
        volunteer_profile_id: profile.id,
        day_of_week: slot.day_of_week || 1,
        start_time: slot.start_time || '08:00',
        end_time: slot.end_time || '18:00',
        status: slot.status || 'AVAILABLE'
      }, false);
    });
  }

  db.saveDatabase();
  res.json({ success: true, message: 'Availability schedule updated successfully' });
});

// Get User In-App Notifications
router.get('/notifications', verifyToken, (req, res) => {
  res.json({ success: true, data: db.find('notifications', n => n.user_id === req.user.id).reverse() });
});

// Mark Notification as Read
router.patch('/notifications/:id/read', verifyToken, (req, res) => {
  const updated = db.update('notifications', n => n.id === req.params.id && n.user_id === req.user.id, { is_read: true });
  res.json({ success: true, data: updated });
});

// Volunteer: list own event applications
router.get('/applications', verifyToken, requireRole('VOLUNTEER'), (req, res) => {
  const profile = db.findOne('volunteer_profiles', vp => vp.user_id === req.user.id);
  if (!profile) return sendError(res, 404, 'Profile not found');

  const apps = db.find('applications', a => a.volunteer_profile_id === profile.id);
  const eventMap = indexBy(db.find('events'));
  const roleMap = indexBy(db.find('event_roles'));

  const data = apps.map(a => ({
    ...a,
    event: eventMap.get(a.event_id) || null,
    preferred_role: roleMap.get(a.preferred_role_id) || null
  }));
  res.json({ success: true, data: data.reverse() });
});

// Volunteer: cancel/withdraw own event application
router.patch('/applications/:id/cancel', verifyToken, requireRole('VOLUNTEER'), (req, res) => {
  const profile = db.findOne('volunteer_profiles', vp => vp.user_id === req.user.id);
  if (!profile) return sendError(res, 404, 'Profile not found');

  const app = db.findOne('applications', a => a.id === req.params.id && a.volunteer_profile_id === profile.id);
  if (!app) return sendError(res, 404, 'Application not found');
  if (app.status === 'CANCELLED') return res.json({ success: true, data: app });

  const updated = db.update('applications', a => a.id === app.id, {
    status: 'CANCELLED',
    cancelled_at: new Date().toISOString()
  });

  logAudit(req.user.id, 'CANCEL_APPLICATION', 'applications', app.id, { status: app.status }, { status: 'CANCELLED' });
  res.json({ success: true, data: updated });
});

// Volunteer: sync event & shift reminders into notifications
router.post('/reminders/sync', verifyToken, (req, res) => {
  const existingTitles = new Set(
    db.find('notifications', n => n.user_id === req.user.id).map(n => n.title)
  );
  const created = [];

  if (req.user.role === 'VOLUNTEER') {
    const profile = db.findOne('volunteer_profiles', vp => vp.user_id === req.user.id);
    if (profile) {
      const assignments = db.find('assignments', a => a.volunteer_profile_id === profile.id && a.status === 'CONFIRMED');
      const shiftMap = indexBy(db.find('shifts'));
      const roleMap = indexBy(db.find('event_roles'));
      const eventMap = indexBy(db.find('events'));

      for (const asg of assignments) {
        const shift = shiftMap.get(asg.shift_id);
        const role = shift ? roleMap.get(shift.event_role_id) : null;
        const evt = role ? eventMap.get(role.event_id) : null;
        if (!shift || !evt) continue;

        const title = `Shift Reminder: ${evt.title}`;
        if (!existingTitles.has(title)) {
          created.push(notifyUser(req.user.id, {
            title,
            message: `Upcoming shift "${shift.title}" at ${shift.reporting_location} (${new Date(shift.start_time).toLocaleString()}).`,
            type: 'EVENT_REMINDER',
            link: '/volunteer/schedule'
          }));
          existingTitles.add(title);
        }
      }
    }
  }

  const openEvents = db.find('events', e => e.status === 'RECRUITMENT_OPEN');
  for (const evt of openEvents) {
    const title = `Recruitment Closing Soon: ${evt.title}`;
    if (!existingTitles.has(title)) {
      created.push(notifyUser(req.user.id, {
        title,
        message: `Applications for "${evt.title}" close on ${new Date(evt.registration_deadline).toLocaleDateString()}.`,
        type: 'EVENT_REMINDER',
        link: '/volunteer/events'
      }));
      existingTitles.add(title);
    }
  }

  res.json({ success: true, data: { created_count: created.length, notifications: created } });
});

// Feedback & Assistance Requests
router.get('/support', verifyToken, (req, res) => {
  const isStaff = STAFF_ROLES.includes(req.user.role);
  const items = db.find('feedback_requests', r => isStaff || r.user_id === req.user.id);
  const userMap = indexBy(db.find('users'));
  const eventMap = indexBy(db.find('events'));

  const enriched = items.map(item => ({
    ...item,
    user_name: userMap.get(item.user_id)?.full_name || 'Student',
    event_title: item.event_id ? (eventMap.get(item.event_id)?.title || 'General') : 'General Campus'
  })).reverse();

  res.json({ success: true, data: enriched });
});

router.post('/support', verifyToken, (req, res) => {
  const { type = 'ASSISTANCE', event_id = null, rating = null, subject, message } = req.body;
  if (!subject?.trim() || !message?.trim()) {
    return sendError(res, 400, 'Subject and message are required');
  }

  const record = db.insert('feedback_requests', {
    id: makeId('sup'),
    user_id: req.user.id,
    event_id: event_id || null,
    type: type === 'FEEDBACK' ? 'FEEDBACK' : 'ASSISTANCE',
    rating: type === 'FEEDBACK' && rating ? Math.min(5, Math.max(1, Number(rating))) : null,
    subject: subject.trim(),
    message: message.trim(),
    status: 'OPEN',
    admin_response: ''
  });

  logAudit(req.user.id, 'CREATE_SUPPORT_REQUEST', 'feedback_requests', record.id);
  res.status(201).json({ success: true, data: record });
});

router.patch('/support/:id', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const { status = 'RESOLVED', admin_response = '' } = req.body;
  const updated = db.update('feedback_requests', r => r.id === req.params.id, {
    status: status === 'OPEN' ? 'OPEN' : 'RESOLVED',
    admin_response: String(admin_response || '').trim(),
    resolved_by: req.user.id,
    resolved_at: new Date().toISOString()
  });
  if (!updated) return sendError(res, 404, 'Support request not found');

  notifyUser(updated.user_id, {
    title: `Support Update: ${updated.subject}`,
    message: admin_response ? `Staff response: ${admin_response}` : `Marked as ${updated.status}.`,
    type: 'SUPPORT_RESPONSE',
    link: '/volunteer/support'
  });

  logAudit(req.user.id, 'RESOLVE_SUPPORT_REQUEST', 'feedback_requests', updated.id);
  res.json({ success: true, data: updated });
});

export default router;
