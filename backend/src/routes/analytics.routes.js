import express from 'express';
import db from '../db/db.js';
import { verifyToken, requireRole } from '../middleware/auth.js';
import { indexBy } from '../utils/helpers.js';
import { getSystemConfig } from '../utils/helpers.js';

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

// Dean / Overviewer University-Wide Comparison & Policy Compliance
router.get('/dean-overview', verifyToken, requireRole(['SUPER_ADMIN', 'DEPT_ADMIN']), (req, res) => {
  const events = db.find('events');
  const departments = db.find('departments');
  const profiles = db.find('volunteer_profiles');
  const duties = db.find('duty_records');
  const apps = db.find('applications');
  const assignments = db.find('assignments');
  const budgets = db.find('budget_requests');
  const members = db.find('club_members');
  const cfg = getSystemConfig();
  const weeklyCap = Number(cfg.global_settings.max_weekly_duty_hours || 20);

  const deptMap = indexBy(departments);
  const roles = db.find('event_roles');
  const shifts = db.find('shifts');
  const reqSkills = db.find('role_required_skills');

  const clubComparison = departments.map(d => {
    const deptEvents = events.filter(e => e.department_id === d.id);
    const deptEvtIds = new Set(deptEvents.map(e => e.id));
    const deptDuties = duties.filter(dr => deptEvtIds.has(dr.event_id));
    const deptApps = apps.filter(a => deptEvtIds.has(a.event_id));
    const verifiedHours = deptDuties.reduce((acc, dr) => acc + (dr.verified_hours || 0), 0);
    const deptMembers = members.filter(m => m.department_id === d.id).length + profiles.filter(p => p.department_id === d.id).length;
    const completedCount = deptEvents.filter(e => e.status === 'COMPLETED').length;
    const complianceScore = deptEvents.length === 0
      ? 100
      : Math.min(100, Math.round(75 + (deptDuties.length > 0 ? 15 : 0) + (completedCount > 0 ? 10 : 5)));

    return {
      id: d.id,
      name: d.name,
      code: d.code,
      category: d.category || 'Club / Department',
      lead_name: d.lead_name || '',
      total_events: deptEvents.length,
      active_events: deptEvents.filter(e => ACTIVE_STATUSES.has(e.status)).length,
      pending_approval: deptEvents.filter(e => e.status === 'DRAFT').length,
      applications_count: deptApps.length,
      members_count: deptMembers,
      verified_hours: Number(verifiedHours.toFixed(1)),
      compliance_score: complianceScore
    };
  });

  const withinCapCount = profiles.filter(p => (p.total_verified_hours || 0) <= weeklyCap * 4).length;
  const hashCoveredDuties = duties.filter(d => Boolean(d.verification_hash)).length;
  const rolesWithMandatory = new Set(reqSkills.filter(rs => rs.is_mandatory).map(rs => rs.event_role_id));

  const compliance = {
    max_weekly_hours_policy: weeklyCap,
    weekly_cap_compliance_pct: profiles.length ? Math.round((withinCapCount / profiles.length) * 100) : 100,
    sha256_hash_coverage_pct: duties.length ? Math.round((hashCoveredDuties / duties.length) * 100) : 100,
    mandatory_skill_defined_pct: roles.length ? Math.round((rolesWithMandatory.size / roles.length) * 100) : 100,
    pending_event_approvals: events.filter(e => e.status === 'DRAFT').length,
    pending_budget_requests: budgets.filter(b => b.status === 'PENDING').length,
    total_shifts_monitored: shifts.length,
    total_assignments_monitored: assignments.length
  };

  res.json({
    success: true,
    data: {
      all_events: events.map(e => ({ ...e, department: deptMap.get(e.department_id) || null })),
      club_comparison: clubComparison,
      compliance
    }
  });
});

// Consolidated CSV Report (Dean & Super Admin)
router.get('/consolidated-report.csv', verifyToken, requireRole(['SUPER_ADMIN', 'DEPT_ADMIN']), (req, res) => {
  const departments = db.find('departments');
  const events = db.find('events');
  const duties = db.find('duty_records');
  const apps = db.find('applications');

  const rows = [
    ['LOVELY PROFESSIONAL UNIVERSITY - CONSOLIDATED DEAN & GOVERNANCE REPORT'],
    [`Generated At: ${new Date().toISOString()}`],
    [''],
    ['Unit / Club Name', 'Code', 'Category', 'Total Events', 'Pending Approval', 'Applications', 'Verified Duty Hours']
  ];

  for (const d of departments) {
    const deptEvents = events.filter(e => e.department_id === d.id);
    const deptEvtIds = new Set(deptEvents.map(e => e.id));
    const hours = duties.filter(dr => deptEvtIds.has(dr.event_id)).reduce((s, dr) => s + (dr.verified_hours || 0), 0);
    const appCount = apps.filter(a => deptEvtIds.has(a.event_id)).length;
    rows.push([
      d.name,
      d.code,
      d.category || 'Department',
      deptEvents.length,
      deptEvents.filter(e => e.status === 'DRAFT').length,
      appCount,
      hours.toFixed(1)
    ]);
  }

  const csv = rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="LPU_Consolidated_Event_Report.csv"');
  res.send(csv);
});

export default router;
