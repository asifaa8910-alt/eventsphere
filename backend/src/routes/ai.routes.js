import express from 'express';
import aiService from '../services/aiService.js';
import { verifyToken, requireRole } from '../middleware/auth.js';
import { sendError } from '../utils/helpers.js';

const router = express.Router();
const STAFF_ROLES = ['SUPER_ADMIN', 'DEPT_ADMIN', 'EVENT_COORDINATOR'];

// AI Event Planning Assistant
router.post('/plan-event', verifyToken, requireRole(STAFF_ROLES), async (req, res) => {
  const { event_title, event_type, expected_attendees } = req.body;
  if (!event_title) return sendError(res, 400, 'event_title is required');

  try {
    const plan = await aiService.suggestEventPlan(event_title, event_type || 'Cultural/Tech Fest', expected_attendees || 1000);
    res.json({ success: true, data: plan });
  } catch (err) {
    sendError(res, 500, err.message);
  }
});

// AI Skill Extraction
router.post('/extract-skills', verifyToken, async (req, res) => {
  const { text } = req.body;
  if (!text) return sendError(res, 400, 'text is required');

  try {
    const result = await aiService.extractSkills(text);
    res.json({ success: true, data: result });
  } catch (err) {
    sendError(res, 500, err.message);
  }
});

// Workforce Risk Radar
router.get('/risk-analysis/:eventId', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  try {
    res.json({ success: true, data: aiService.calculateWorkforceRisk(req.params.eventId) });
  } catch (err) {
    sendError(res, 500, err.message);
  }
});

export default router;
