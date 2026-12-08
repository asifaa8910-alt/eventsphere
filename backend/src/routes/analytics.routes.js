import express from 'express';
import db from '../db/db.js';
import { verifyToken, requireRole } from '../middleware/auth.js';
import { indexBy } from '../utils/helpers.js';

const router = express.Router();
const ACTIVE_STATUSES = new Set(['RECRUITMENT_OPEN', 'STAFFING_FINALIZED', 'IN_PROGRESS']);

// University-wide analytics (Super Admin & Dept Admin)
router.get('/university-overview', verifyToken, requireRole(['SUPER_ADMIN', 'DEPT_ADMIN']), (req, res) => {
  const events = db.find('events');
  const departments = db.find('departments');
  const profiles = db.find('volunteer_profiles');
  const duties = db.find('duty_records');

  const totalVerifiedHours = profiles.reduce((acc, p) => acc + (p.total_verified_hours || 0), 0);
  let activeEvents = 0;
  let completedEvents = 0;
  const eventCountByDept = new Map();
  const deptByEventId = new Map();

  for (const e of events) {
    if (ACTIVE_STATUSES.has(e.status)) activeEvents++;
    if (e.status === 'COMPLETED') completedEvents++;
    eventCountByDept.set(e.department_id, (eventCountByDept.get(e.department_id) || 0) + 1);
    deptByEventId.set(e.id, e.department_id);
  }

  const hoursByDept = new Map();
  for (const dr of duties) {
    const deptId = deptByEventId.get(dr.event_id);
    if (deptId) {
      hoursByDept.set(deptId, (hoursByDept.get(deptId) || 0) + (dr.verified_hours || 0));
    }
  }

  const departmentBreakdown = departments.map(d => ({
    id: d.id,
    name: d.name,
    code: d.code,
    total_events: eventCountByDept.get(d.id) || 0,
    verified_hours: Number((hoursByDept.get(d.id) || 0).toFixed(1))
  }));

  res.json({
    success: true,
    data: {
      university: 'Lovely Professional University',
      metrics: {
        total_registered_volunteers: profiles.length,
        total_departments_active: departments.length,
        active_events: activeEvents,
        completed_events: completedEvents,
        total_verified_duty_hours: Number(totalVerifiedHours.toFixed(1)),
        average_student_rating: 4.8
      },
      departments: departmentBreakdown
    }
  });
});

// Gamification Leaderboard
router.get('/leaderboard', verifyToken, (req, res) => {
  const profiles = db.find('volunteer_profiles');
  const userMap = indexBy(db.find('users'));
  const badgeMap = indexBy(db.find('badges'));
  const badgesByProfile = new Map();

  for (const vb of db.find('volunteer_badges')) {
    const badge = badgeMap.get(vb.badge_id);
    if (!badge) continue;
    const list = badgesByProfile.get(vb.volunteer_profile_id) || [];
    list.push(badge);
    badgesByProfile.set(vb.volunteer_profile_id, list);
  }

  const ranked = profiles
    .map(p => {
      const u = userMap.get(p.user_id) || {};
      return {
        profile_id: p.id,
        name: u.full_name || 'Student Volunteer',
        reg_no: p.reg_no,
        department: p.department_id,
        total_hours: p.total_verified_hours,
        events_completed: p.total_events_completed,
        rating: p.average_rating,
        badges: badgesByProfile.get(p.id) || []
      };
    })
    .sort((a, b) => b.total_hours - a.total_hours)
    .slice(0, 10);

  res.json({ success: true, data: ranked });
});

// Audit Logs (Super Admin)
router.get('/audit-logs', verifyToken, requireRole('SUPER_ADMIN'), (req, res) => {
  const logs = db.find('audit_logs').slice(-50).reverse();
  const userMap = indexBy(db.find('users'));

  const enriched = logs.map(l => {
    const u = userMap.get(l.user_id);
    return {
      ...l,
      user_name: u ? u.full_name : 'System',
      user_email: u ? u.email : ''
    };
  });

  res.json({ success: true, data: enriched });
});

export default router;
