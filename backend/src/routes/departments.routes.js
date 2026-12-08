import express from 'express';
import db from '../db/db.js';
import { makeId, sendError } from '../utils/helpers.js';

const router = express.Router();

// List all departments & clubs
router.get('/', (req, res) => {
  const departments = db.find('departments');
  const eventCounts = new Map();
  const volCounts = new Map();

  for (const e of db.find('events')) {
    eventCounts.set(e.department_id, (eventCounts.get(e.department_id) || 0) + 1);
  }
  for (const p of db.find('volunteer_profiles')) {
    volCounts.set(p.department_id, (volCounts.get(p.department_id) || 0) + 1);
  }

  res.json({
    success: true,
    data: departments.map(d => ({
      ...d,
      events_count: eventCounts.get(d.id) || 0,
      volunteers_count: volCounts.get(d.id) || 0
    }))
  });
});

// Add a new Club / Organization to LPU EventSphere
router.post('/', (req, res) => {
  const { name, code, description, contact_email, category, logo_url, lead_name } = req.body;
  if (!name || !code) {
    return sendError(res, 400, 'Club name and unique code are required');
  }

  const cleanCode = code.toUpperCase().trim().replace(/\s+/g, '_');
  if (db.findOne('departments', d => d.code === cleanCode)) {
    return sendError(res, 409, `A club or department with code "${cleanCode}" already exists`);
  }

  const slug = cleanCode.toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const newDept = db.insert('departments', {
    id: slug ? `dept-${slug}` : makeId('dept'),
    name: name.trim(),
    code: cleanCode,
    description: description?.trim() || 'Official student organization at Lovely Professional University.',
    contact_email: contact_email?.trim() || `${cleanCode.toLowerCase()}@lpu.in`,
    category: category || 'Student Club',
    logo_url: logo_url || '',
    lead_name: lead_name || '',
    is_active: true,
    created_at: new Date().toISOString()
  });

  res.status(201).json({
    success: true,
    message: `Club "${newDept.name}" registered successfully under LPU EventSphere.`,
    data: newDept
  });
});

export default router;
