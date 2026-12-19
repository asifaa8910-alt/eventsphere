import express from 'express';
import db from '../db/db.js';
import { verifyToken, requireRole, logAudit } from '../middleware/auth.js';
import { makeId, indexBy, sendError, notifyUser } from '../utils/helpers.js';

const router = express.Router();
const STAFF_ROLES = ['SUPER_ADMIN', 'DEPT_ADMIN', 'EVENT_COORDINATOR'];

// List budget & resource requests
router.get('/budgets', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const isOverviewer = ['SUPER_ADMIN', 'DEPT_ADMIN'].includes(req.user.role);
  const requests = db.find('budget_requests', b => isOverviewer || b.requested_by === req.user.id || !req.user.department_id || b.department_id === req.user.department_id);
  const eventMap = indexBy(db.find('events'));
  const deptMap = indexBy(db.find('departments'));
  const userMap = indexBy(db.find('users'));

  const data = requests.map(b => ({
    ...b,
    event_title: eventMap.get(b.event_id)?.title || 'General Campus Event',
    department_name: deptMap.get(b.department_id)?.name || 'Department',
    requester_name: userMap.get(b.requested_by)?.full_name || 'Coordinator'
  })).reverse();

  res.json({ success: true, data });
});

// Submit event budget / resource request (Coordinator & Staff)
router.post('/budgets', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const { event_id, title, category = 'LOGISTICS', amount, resources = '', justification } = req.body;
  const numAmount = Number(amount);
  if (!event_id || !title?.trim() || !Number.isFinite(numAmount) || numAmount < 0) {
    return sendError(res, 400, 'event_id, title, and valid non-negative amount are required');
  }

  const event = db.findOne('events', e => e.id === event_id);
  if (!event) return sendError(res, 404, 'Event not found');

  const record = db.insert('budget_requests', {
    id: makeId('bdg'),
    event_id: event.id,
    department_id: event.department_id,
    requested_by: req.user.id,
    title: title.trim(),
    category,
    amount: numAmount,
    resources: String(resources || '').trim(),
    justification: String(justification || '').trim(),
    status: 'PENDING',
    reviewed_by: null,
    review_notes: ''
  });

  logAudit(req.user.id, 'CREATE_BUDGET_REQUEST', 'budget_requests', record.id, {}, { amount: numAmount });
  res.status(201).json({ success: true, data: record });
});

// Approve or Reject budget / resource request (Dean & Super Admin)
router.patch('/budgets/:id', verifyToken, requireRole(['SUPER_ADMIN', 'DEPT_ADMIN']), (req, res) => {
  const { status, review_notes = '' } = req.body;
  if (!['APPROVED', 'REJECTED', 'PENDING'].includes(status)) {
    return sendError(res, 400, 'Invalid budget status');
  }

  const updated = db.update('budget_requests', b => b.id === req.params.id, {
    status,
    reviewed_by: req.user.id,
    review_notes: String(review_notes || '').trim(),
    reviewed_at: new Date().toISOString()
  });
  if (!updated) return sendError(res, 404, 'Budget request not found');

  notifyUser(updated.requested_by, {
    title: `Budget Request ${status}: ${updated.title}`,
    message: review_notes ? `Reviewer note: ${review_notes}` : `Status updated to ${status}.`,
    type: 'BUDGET_REVIEW',
    link: '/coordinator/budgets'
  });

  logAudit(req.user.id, 'REVIEW_BUDGET_REQUEST', 'budget_requests', updated.id, {}, { status });
  res.json({ success: true, data: updated });
});

export default router;
