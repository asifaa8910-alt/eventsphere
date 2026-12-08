import express from 'express';
import db from '../db/db.js';
import { verifyToken, requireRole, logAudit } from '../middleware/auth.js';
import matchingService from '../services/matchingEngine.js';
import { makeId, indexBy, notifyUser, sendError } from '../utils/helpers.js';

const router = express.Router();
const STAFF_ROLES = ['SUPER_ADMIN', 'DEPT_ADMIN', 'EVENT_COORDINATOR'];

// Generate optimization recommendations
router.post('/events/:eventId/generate', verifyToken, requireRole(STAFF_ROLES), async (req, res) => {
  try {
    const { weights } = req.body;
    const matchResult = await matchingService.matchEventShifts(req.params.eventId, weights);

    const existingMap = new Map();
    for (const a of db.find('assignments')) {
      existingMap.set(`${a.shift_id}:${a.volunteer_profile_id}`, a);
    }

    const storedRecommendations = [];
    for (const item of matchResult.assignments) {
      const existing = existingMap.get(`${item.shift_id}:${item.volunteer_id}`);
      if (existing) {
        db.update('assignments', a => a.id === existing.id, {
          score: item.score,
          score_breakdown: item.score_breakdown,
          explanation: item.explanation
        }, false);
        storedRecommendations.push({ ...existing, ...item });
      } else {
        const asg = db.insert('assignments', {
          id: makeId('asg'),
          shift_id: item.shift_id,
          volunteer_profile_id: item.volunteer_id,
          status: 'RECOMMENDED',
          score: item.score,
          score_breakdown: item.score_breakdown,
          explanation: item.explanation,
          assigned_by: req.user.id
        }, false);
        storedRecommendations.push({
          ...asg,
          volunteer_name: item.volunteer_name,
          reg_no: item.reg_no,
          shift_title: item.shift_title
        });
      }
    }
    db.saveDatabase();

    logAudit(req.user.id, 'GENERATE_MATCHES', 'events', req.params.eventId, {}, {
      source: matchResult.source,
      count: matchResult.assignments.length
    });

    res.json({
      success: true,
      data: {
        source: matchResult.source,
        status: matchResult.status,
        assignments: storedRecommendations,
        unassigned_shifts: matchResult.unassigned_shifts
      }
    });
  } catch (err) {
    console.error('Matching generation failed:', err);
    sendError(res, 500, err.message);
  }
});

// Coordinator confirms and commits proposed recommendations
router.post('/events/:eventId/confirm', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const eventId = req.params.eventId;
  const roleIdSet = new Set(db.find('event_roles', r => r.event_id === eventId).map(r => r.id));
  const shifts = db.find('shifts', s => roleIdSet.has(s.event_role_id));
  const shiftMap = indexBy(shifts);
  const profileMap = indexBy(db.find('volunteer_profiles'));

  const recommended = db.find('assignments', a => shiftMap.has(a.shift_id) && a.status === 'RECOMMENDED');
  const confirmed = [];

  for (const asg of recommended) {
    const updated = db.update('assignments', a => a.id === asg.id, {
      status: 'ASSIGNED',
      assigned_by: req.user.id
    }, false);
    confirmed.push(updated);

    const profile = profileMap.get(asg.volunteer_profile_id);
    const shift = shiftMap.get(asg.shift_id);
    if (profile && shift) {
      notifyUser(profile.user_id, {
        title: 'Duty Assignment Confirmed',
        message: `You have been officially assigned to "${shift.title}". Reporting location: ${shift.reporting_location}.`,
        type: 'ASSIGNMENT',
        link: '/volunteer/schedule'
      }, false);
    }
  }

  db.update('events', e => e.id === eventId, { status: 'STAFFING_FINALIZED' }, false);
  db.saveDatabase();

  logAudit(req.user.id, 'CONFIRM_MATCHES', 'events', eventId, {}, { confirmed_count: confirmed.length });
  res.json({ success: true, data: { confirmed_count: confirmed.length, assignments: confirmed } });
});

// Coordinator manual override with recorded reason
router.post('/assignments/:id/override', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const { replacement_volunteer_profile_id, reason } = req.body;
  if (!replacement_volunteer_profile_id || !reason) {
    return sendError(res, 400, 'replacement_volunteer_profile_id and reason required');
  }

  const assignment = db.findOne('assignments', a => a.id === req.params.id);
  if (!assignment) return sendError(res, 404, 'Assignment not found');

  const updated = db.update('assignments', a => a.id === req.params.id, {
    volunteer_profile_id: replacement_volunteer_profile_id,
    explanation: `Manual coordinator override: ${reason}`,
    assigned_by: req.user.id
  });

  logAudit(
    req.user.id,
    'OVERRIDE_ASSIGNMENT',
    'assignments',
    req.params.id,
    { old_volunteer: assignment.volunteer_profile_id },
    { new_volunteer: replacement_volunteer_profile_id, reason }
  );
  res.json({ success: true, data: updated });
});

export default router;
