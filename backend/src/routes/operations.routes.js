import express from 'express';
import db from '../db/db.js';
import { verifyToken, requireRole, logAudit } from '../middleware/auth.js';
import matchingService from '../services/matchingEngine.js';
import { makeId, indexBy, notifyUser, sendError } from '../utils/helpers.js';

const router = express.Router();
const STAFF_ROLES = ['SUPER_ADMIN', 'DEPT_ADMIN', 'EVENT_COORDINATOR'];
const ACTIVE_STATUSES = new Set(['ASSIGNED', 'CHECKED_IN', 'CHECKED_OUT']);

// Get live event operational roster
router.get('/events/:eventId/live-roster', verifyToken, (req, res) => {
  const eventId = req.params.eventId;
  const event = db.findOne('events', e => e.id === eventId);
  if (!event) return sendError(res, 404, 'Event not found');

  const roles = db.find('event_roles', r => r.event_id === eventId);
  const roleMap = indexBy(roles);
  const shifts = db.find('shifts', s => roleMap.has(s.event_role_id));
  const shiftIds = new Set(shifts.map(s => s.id));

  const assignments = db.find('assignments', a => shiftIds.has(a.shift_id));
  const attMap = indexBy(db.find('attendance_logs'), 'assignment_id');
  const profileMap = indexBy(db.find('volunteer_profiles'));
  const userMap = indexBy(db.find('users'));

  let totalStaffTarget = 0;
  let activeCheckIns = 0;
  let noShows = 0;
  let assignedHeadcount = 0;

  const rosterShifts = shifts.map(s => {
    totalStaffTarget += s.capacity || 1;
    const role = roleMap.get(s.event_role_id);
    const shiftAssignments = assignments.filter(a => a.shift_id === s.id).map(a => {
      const p = profileMap.get(a.volunteer_profile_id);
      const u = p ? userMap.get(p.user_id) : null;

      if (a.status === 'CHECKED_IN') activeCheckIns++;
      if (a.status === 'NO_SHOW') noShows++;
      if (ACTIVE_STATUSES.has(a.status)) assignedHeadcount++;

      return {
        ...a,
        volunteer_name: u ? u.full_name : 'Unknown',
        reg_no: p ? p.reg_no : '',
        phone: u ? u.phone : '',
        attendance: attMap.get(a.id) || null
      };
    });

    const filledCount = shiftAssignments.filter(a => ACTIVE_STATUSES.has(a.status)).length;

    return {
      ...s,
      role_title: role ? role.title : 'Staff Role',
      role_priority: role ? role.priority : 'MEDIUM',
      capacity: s.capacity,
      assigned_count: filledCount,
      is_understaffed: filledCount < (s.min_capacity || s.capacity),
      assignments: shiftAssignments
    };
  });

  res.json({
    success: true,
    data: {
      event_id: eventId,
      event_title: event.title,
      venue: event.venue_name,
      metrics: {
        total_capacity_target: totalStaffTarget,
        assigned_headcount: assignedHeadcount,
        checked_in_count: activeCheckIns,
        no_show_count: noShows,
        completion_ratio: totalStaffTarget > 0 ? Number((activeCheckIns / totalStaffTarget).toFixed(2)) : 0
      },
      shifts: rosterShifts
    }
  });
});

// Volunteer Check-In
router.post('/assignments/:id/check-in', verifyToken, (req, res) => {
  const { checkin_method } = req.body;
  const updatedAsg = db.update('assignments', a => a.id === req.params.id, { status: 'CHECKED_IN' }, false);
  if (!updatedAsg) return sendError(res, 404, 'Assignment not found');

  const now = new Date().toISOString();
  const method = checkin_method || 'COORDINATOR_TOGGLE';
  const existingLog = db.findOne('attendance_logs', al => al.assignment_id === req.params.id);

  if (existingLog) {
    db.update('attendance_logs', al => al.id === existingLog.id, {
      check_in_time: now,
      checkin_method: method,
      verified_by: req.user.id
    });
  } else {
    db.insert('attendance_logs', {
      id: makeId('att'),
      assignment_id: req.params.id,
      check_in_time: now,
      check_out_time: null,
      checkin_method: method,
      verified_by: req.user.id
    });
  }

  logAudit(req.user.id, 'CHECK_IN_VOLUNTEER', 'assignments', req.params.id);
  res.json({ success: true, data: updatedAsg });
});

// QR Token Check-In (Accepts "EVS|<assignment_id>|<reg_no>", "LPU-<reg_no>", or assignment_id)
router.post('/qr-checkin', verifyToken, (req, res) => {
  const { qr_token, assignment_id, event_id } = req.body;
  const rawToken = String(qr_token || '').trim();
  let targetAssignment = assignment_id ? db.findOne('assignments', a => a.id === assignment_id) : null;

  if (!targetAssignment && rawToken.startsWith('EVS|')) {
    const parts = rawToken.split('|');
    if (parts[1]) {
      targetAssignment = db.findOne('assignments', a => a.id === parts[1]);
    }
  }

  if (!targetAssignment && rawToken) {
    const normalizedReg = rawToken.replace(/^LPU-/i, '').trim();
    const vp = db.findOne('volunteer_profiles', p => p.reg_no === normalizedReg);
    if (vp) {
      const candidateAssignments = db.find('assignments', a => a.volunteer_profile_id === vp.id && a.status !== 'CANCELLED');
      if (event_id) {
        const eventRoleIds = new Set(db.find('event_roles', r => r.event_id === event_id).map(r => r.id));
        const eventShiftIds = new Set(db.find('shifts', s => eventRoleIds.has(s.event_role_id)).map(s => s.id));
        targetAssignment = candidateAssignments.find(a => eventShiftIds.has(a.shift_id)) || candidateAssignments[0];
      } else {
        targetAssignment = candidateAssignments[0];
      }
    } else {
      targetAssignment = db.findOne('assignments', a => a.id === rawToken);
    }
  }

  if (!targetAssignment) {
    return sendError(res, 404, 'No matching volunteer shift assignment found for this QR code');
  }

  const updatedAsg = db.update('assignments', a => a.id === targetAssignment.id, { status: 'CHECKED_IN' }, false);
  const now = new Date().toISOString();
  const existingLog = db.findOne('attendance_logs', al => al.assignment_id === targetAssignment.id);

  if (existingLog) {
    db.update('attendance_logs', al => al.id === existingLog.id, {
      check_in_time: now,
      checkin_method: 'QR_SCAN',
      verified_by: req.user.id
    });
  } else {
    db.insert('attendance_logs', {
      id: makeId('att'),
      assignment_id: targetAssignment.id,
      check_in_time: now,
      check_out_time: null,
      checkin_method: 'QR_SCAN',
      verified_by: req.user.id
    });
  }

  const vp = db.findOne('volunteer_profiles', p => p.id === targetAssignment.volunteer_profile_id);
  const user = vp ? db.findOne('users', u => u.id === vp.user_id) : null;
  logAudit(req.user.id, 'QR_CHECK_IN_VOLUNTEER', 'assignments', targetAssignment.id, {}, { qr_token: rawToken });
  res.json({
    success: true,
    data: {
      assignment: updatedAsg,
      volunteer_name: user?.full_name || 'Student Volunteer',
      reg_no: vp?.reg_no || ''
    }
  });
});

// Volunteer Check-Out
router.post('/assignments/:id/check-out', verifyToken, (req, res) => {
  const updatedAsg = db.update('assignments', a => a.id === req.params.id, { status: 'CHECKED_OUT' }, false);
  if (!updatedAsg) return sendError(res, 404, 'Assignment not found');

  db.update('attendance_logs', al => al.assignment_id === req.params.id, {
    check_out_time: new Date().toISOString()
  });

  logAudit(req.user.id, 'CHECK_OUT_VOLUNTEER', 'assignments', req.params.id);
  res.json({ success: true, data: updatedAsg });
});

// Mark Volunteer as No-Show & Trigger Replacement Pipeline
router.post('/assignments/:id/no-show', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const updatedAsg = db.update('assignments', a => a.id === req.params.id, { status: 'NO_SHOW' }, false);
  if (!updatedAsg) return sendError(res, 404, 'Assignment not found');

  const realloc = db.insert('reallocations', {
    id: makeId('realloc'),
    original_assignment_id: req.params.id,
    replacement_assignment_id: null,
    reason: 'NO_SHOW',
    triggered_by: req.user.id,
    status: 'PENDING'
  });

  logAudit(req.user.id, 'MARK_NO_SHOW', 'assignments', req.params.id, {}, { reallocation_id: realloc.id });
  res.json({ success: true, data: { assignment: updatedAsg, reallocation: realloc } });
});

// Get ranked standby replacements for a vacant/no-show shift
router.get('/shifts/:shiftId/reallocation-standbys', verifyToken, requireRole(STAFF_ROLES), async (req, res) => {
  try {
    const standbys = await matchingService.findReallocationStandbys(req.params.shiftId, 3);
    res.json({ success: true, data: standbys });
  } catch (err) {
    sendError(res, 500, err.message);
  }
});

// Commit Reallocation (Replace No-Show with Standby)
router.post('/shifts/:shiftId/reallocate', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const { original_assignment_id, replacement_volunteer_profile_id, reason } = req.body;
  const shiftId = req.params.shiftId;
  if (!replacement_volunteer_profile_id) {
    return sendError(res, 400, 'replacement_volunteer_profile_id required');
  }

  const newAsg = db.insert('assignments', {
    id: makeId('asg'),
    shift_id: shiftId,
    volunteer_profile_id: replacement_volunteer_profile_id,
    status: 'ASSIGNED',
    score: 0.85,
    score_breakdown: { reallocation: true },
    explanation: `Fast-track replacement: ${reason || 'Immediate operational coverage for no-show/drop.'}`,
    assigned_by: req.user.id
  }, false);

  if (original_assignment_id) {
    db.update('reallocations', r => r.original_assignment_id === original_assignment_id, {
      replacement_assignment_id: newAsg.id,
      status: 'APPROVED'
    }, false);
  }

  const profile = db.findOne('volunteer_profiles', vp => vp.id === replacement_volunteer_profile_id);
  const shift = db.findOne('shifts', s => s.id === shiftId);
  if (profile && shift) {
    notifyUser(profile.user_id, {
      title: 'Urgent Duty Allocation',
      message: `You have been selected as an operational standby for "${shift.title}". Report immediately to ${shift.reporting_location}.`,
      type: 'REALLOCATION',
      link: '/volunteer/schedule'
    }, false);
  }
  db.saveDatabase();

  logAudit(req.user.id, 'COMMIT_REALLOCATION', 'shifts', shiftId, { original_assignment_id }, { new_assignment_id: newAsg.id });
  res.json({ success: true, data: newAsg });
});

export default router;
