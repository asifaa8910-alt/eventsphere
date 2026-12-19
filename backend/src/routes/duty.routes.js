import express from 'express';
import db from '../db/db.js';
import { verifyToken, requireRole, logAudit } from '../middleware/auth.js';
import dutyService from '../services/dutyService.js';
import { sendError } from '../utils/helpers.js';

const router = express.Router();
const STAFF_ROLES = ['SUPER_ADMIN', 'DEPT_ADMIN', 'EVENT_COORDINATOR'];

// Coordinator verifies duty hours and produces verified duty record
router.post('/assignments/:id/verify-duty', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  const { verified_hours, notes } = req.body;
  const hours = Number(verified_hours);
  if (!Number.isFinite(hours) || hours <= 0) {
    return sendError(res, 400, 'verified_hours must be a positive number');
  }

  try {
    const result = dutyService.verifyDuty(req.params.id, hours, req.user.id, notes);
    logAudit(req.user.id, 'VERIFY_DUTY', 'duty_records', result.duty_record.id, {}, { hours });
    res.json({ success: true, data: result });
  } catch (err) {
    sendError(res, 500, err.message);
  }
});

// Export LPU Duty Leave (DL) CSV Manifest
router.get('/events/:eventId/duty-leave/csv', verifyToken, requireRole(STAFF_ROLES), (req, res) => {
  try {
    const csvData = dutyService.generateDutyLeaveCSV(req.params.eventId);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="LPU_Duty_Leave_Manifest_${req.params.eventId}.csv"`);
    res.send(csvData);
  } catch (err) {
    sendError(res, 500, err.message);
  }
});

// Download verified Duty Leave PDF Slip
router.get('/duty-records/:id/slip.pdf', async (req, res) => {
  try {
    const pdfBuffer = await dutyService.generateVerificationSlipPDF(req.params.id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="LPU_Duty_Slip_${req.params.id}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    sendError(res, 404, err.message);
  }
});

// Download Digital Participation Certificate PDF
router.get('/certificates/:id/certificate.pdf', async (req, res) => {
  try {
    const pdfBuffer = await dutyService.generateCertificatePDF(req.params.id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="LPU_Certificate_${req.params.id}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    sendError(res, 404, err.message);
  }
});

// Verify cryptographic hash integrity (Public verification route)
router.get('/verify-hash/:hash', (req, res) => {
  const duty = db.findOne('duty_records', d => d.verification_hash === req.params.hash);
  if (!duty) {
    return res.status(404).json({
      success: false,
      status: 'INVALID',
      message: 'Verification record not found. Hash signature may be invalid or tampered.'
    });
  }

  const profile = db.findOne('volunteer_profiles', vp => vp.id === duty.volunteer_profile_id);
  const user = profile ? db.findOne('users', u => u.id === profile.user_id) : null;
  const event = db.findOne('events', e => e.id === duty.event_id);

  res.json({
    success: true,
    status: 'AUTHENTIC',
    data: {
      student_name: user ? user.full_name : 'Verified Student',
      reg_no: profile ? profile.reg_no : '',
      event_title: event ? event.title : 'University Event',
      verified_hours: duty.verified_hours,
      verified_at: duty.verified_at,
      tamper_seal: 'SHA-256 Validated'
    }
  });
});

export default router;
