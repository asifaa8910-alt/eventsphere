import express from 'express';
import db from '../db/db.js';
import { verifyToken, requireRole, logAudit } from '../middleware/auth.js';
import aiService from '../services/aiService.js';
import { makeId, indexBy, sendError } from '../utils/helpers.js';

const router = express.Router();
const STAFF_ROLES = ['SUPER_ADMIN', 'DEPT_ADMIN', 'EVENT_COORDINATOR'];
const VALID_APP_STATUSES = ['APPLIED', 'SCREENED', 'INTERVIEW_SCHEDULED', 'INTERVIEWED', 'OFFERED', 'WAITLISTED', 'REJECTED', 'CONFIRMED'];

// Volunteer applies to event
router.post('/events/:eventId/apply', verifyToken, requireRole('VOLUNTEER'), async (req, res) => {
  const { preferred_role_id, statement } = req.body;
  const eventId = req.params.eventId;

  const profile = db.findOne('volunteer_profiles', vp => vp.user_id === req.user.id);
  if (!profile) return sendError(res, 400, 'Volunteer profile not found');

  const existing = db.findOne('applications', a => a.event_id === eventId && a.volunteer_profile_id === profile.id && a.status !== 'CANCELLED');
  if (existing) return sendError(res, 409, 'Already applied to this event');

  let aiSkills = [];
  let aiSummary = '';
  if (statement) {
    try {
      const extracted = await aiService.extractSkills(statement);
      aiSkills = extracted.extracted_skills;
      aiSummary = extracted.summary;
    } catch (e) {
      console.warn('AI extraction skipped:', e.message);
    }
  }

  const applicationId = makeId('app');
  const application = db.insert('applications', {
    id: applicationId,
    event_id: eventId,
    volunteer_profile_id: profile.id,
    preferred_role_id: preferred_role_id || null,
    statement: statement || '',
    status: 'APPLIED',
    screening_notes: null,
    ai_extracted_skills: aiSkills,
    ai_summary: aiSummary,
    waitlist_position: null
  });

  logAudit(req.user.id, 'SUBMIT_APPLICATION', 'applications', applicationId);
  res.status(201).json({ success: true, data: application });
});

// Coordinator views event applications
router.get('/events/:eventId/applications', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const eventId = req.params.eventId;
  const applications = db.find('applications', a => a.event_id === eventId);
  const profileMap = indexBy(db.find('volunteer_profiles'));
  const userMap = indexBy(db.find('users'));
  const roleMap = indexBy(db.find('event_roles', r => r.event_id === eventId));
  const skillMap = indexBy(db.find('skills'));
  const interviewMap = indexBy(db.find('interviews'), 'application_id');
  const evalMap = indexBy(db.find('interview_evaluations'), 'interview_id');

  const skillsByProfile = new Map();
  for (const vs of db.find('volunteer_skills')) {
    const list = skillsByProfile.get(vs.volunteer_profile_id) || [];
    list.push({ ...vs, skill: skillMap.get(vs.skill_id) });
    skillsByProfile.set(vs.volunteer_profile_id, list);
  }

  const enriched = applications.map(app => {
    const profile = profileMap.get(app.volunteer_profile_id);
    const user = profile ? userMap.get(profile.user_id) : null;
    const interview = interviewMap.get(app.id);

    return {
      ...app,
      volunteer: {
        id: profile ? profile.id : null,
        name: user ? user.full_name : 'Unknown',
        email: user ? user.email : '',
        phone: user ? user.phone : '',
        reg_no: profile ? profile.reg_no : '',
        year: profile ? profile.year_of_study : null,
        cgpa: profile ? profile.cgpa : null,
        bio: profile ? profile.bio : '',
        verified_hours: profile ? profile.total_verified_hours : 0,
        average_rating: profile ? profile.average_rating : 5.0,
        skills: profile ? (skillsByProfile.get(profile.id) || []) : []
      },
      preferred_role: roleMap.get(app.preferred_role_id),
      interview,
      evaluation: interview ? (evalMap.get(interview.id) || null) : null
    };
  });

  res.json({ success: true, data: enriched });
});

// Update application status (Screen, Select, Waitlist, Reject)
router.patch('/applications/:id/status', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const { status, screening_notes } = req.body;
  if (!VALID_APP_STATUSES.includes(status)) {
    return sendError(res, 400, 'Invalid application status');
  }

  const updates = { status };
  if (screening_notes !== undefined) updates.screening_notes = screening_notes;

  const updated = db.update('applications', a => a.id === req.params.id, updates);
  if (!updated) return sendError(res, 404, 'Application not found');

  logAudit(req.user.id, 'UPDATE_APPLICATION_STATUS', 'applications', req.params.id, {}, { status });
  res.json({ success: true, data: updated });
});

// Schedule Interview (Phase 2)
router.post('/applications/:id/interview', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const { scheduled_at, duration_minutes, location_or_link } = req.body;
  if (!scheduled_at) return sendError(res, 400, 'scheduled_at timestamp required');

  const interview = db.insert('interviews', {
    id: makeId('intv'),
    application_id: req.params.id,
    interviewer_id: req.user.id,
    scheduled_at,
    duration_minutes: duration_minutes || 15,
    location_or_link: location_or_link || 'Block 32 Interview Room 3',
    status: 'SCHEDULED'
  }, false);

  db.update('applications', a => a.id === req.params.id, { status: 'INTERVIEW_SCHEDULED' });
  res.status(201).json({ success: true, data: interview });
});

// Record Interview Evaluation Rubric (Phase 2)
router.post('/interviews/:id/evaluations', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const { communication_score, commitment_score, skill_score, notes, recommendation } = req.body;

  const clampScore = val => Math.min(5, Math.max(1, parseInt(val, 10) || 3));
  const comm = clampScore(communication_score);
  const committ = clampScore(commitment_score);
  const skill = clampScore(skill_score);
  const total = Number(((comm + committ + skill) / 3.0).toFixed(2));

  const evaluation = db.insert('interview_evaluations', {
    id: makeId('eval'),
    interview_id: req.params.id,
    evaluator_id: req.user.id,
    communication_score: comm,
    commitment_score: committ,
    skill_score: skill,
    total_score: total,
    notes: notes || '',
    recommendation: recommendation || (total >= 4.0 ? 'SELECT' : total >= 3.0 ? 'WAITLIST' : 'REJECT')
  }, false);

  const interview = db.findOne('interviews', i => i.id === req.params.id);
  if (interview) {
    db.update('interviews', i => i.id === req.params.id, { status: 'COMPLETED' }, false);
    const statusMap = { SELECT: 'OFFERED', WAITLIST: 'WAITLISTED', REJECT: 'REJECTED' };
    db.update('applications', a => a.id === interview.application_id, { status: statusMap[evaluation.recommendation] || 'REJECTED' }, false);
  }
  db.saveDatabase();

  res.status(201).json({ success: true, data: evaluation });
});

export default router;
