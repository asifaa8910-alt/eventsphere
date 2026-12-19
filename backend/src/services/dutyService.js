import crypto from 'crypto';
import PDFDocument from 'pdfkit';
import db from '../db/db.js';
import { makeId, indexBy, notifyUser } from '../utils/helpers.js';

export class DutyService {
  /**
   * Verifies attendance and generates immutable duty record with verification hash.
   */
  verifyDuty(assignmentId, verifiedHours, coordinatorUserId) {
    const assignment = db.findOne('assignments', a => a.id === assignmentId);
    if (!assignment) throw new Error(`Assignment not found: ${assignmentId}`);

    const shift = db.findOne('shifts', s => s.id === assignment.shift_id);
    const role = shift ? db.findOne('event_roles', r => r.id === shift.event_role_id) : null;
    const event = role ? db.findOne('events', e => e.id === role.event_id) : null;
    const profile = db.findOne('volunteer_profiles', vp => vp.id === assignment.volunteer_profile_id);
    if (!shift || !event || !profile) {
      throw new Error(`Incomplete assignment references for ${assignmentId}`);
    }

    const hours = Number(verifiedHours);
    const now = new Date().toISOString();
    const verificationHash = crypto
      .createHash('sha256')
      .update(`${profile.reg_no}-${event.id}-${shift.id}-${hours}-${now}`)
      .digest('hex');

    const dutyRecord = db.insert('duty_records', {
      id: makeId('duty'),
      assignment_id: assignmentId,
      volunteer_profile_id: profile.id,
      event_id: event.id,
      verified_hours: hours,
      verification_hash: verificationHash,
      verified_by: coordinatorUserId,
      verified_at: now
    }, false);

    const newTotalHours = Number(((profile.total_verified_hours || 0) + hours).toFixed(2));
    db.update('volunteer_profiles', vp => vp.id === profile.id, {
      total_verified_hours: newTotalHours,
      total_events_completed: (profile.total_events_completed || 0) + 1
    }, false);

    this._checkAndAwardBadges(profile, newTotalHours);

    db.update('assignments', a => a.id === assignmentId, { status: 'CHECKED_OUT' }, false);
    db.saveDatabase();

    return {
      duty_record: dutyRecord,
      verification_hash: verificationHash,
      new_total_hours: newTotalHours
    };
  }

  /**
   * Generates official LPU Duty Leave (DL) CSV export format.
   */
  generateDutyLeaveCSV(eventId) {
    const event = db.findOne('events', e => e.id === eventId);
    if (!event) throw new Error(`Event not found: ${eventId}`);

    const duties = db.find('duty_records', d => d.event_id === eventId);
    const profileMap = indexBy(db.find('volunteer_profiles'));
    const userMap = indexBy(db.find('users'));
    const asgMap = indexBy(db.find('assignments'));
    const shiftMap = indexBy(db.find('shifts'));

    const rows = [
      ['LOVELY PROFESSIONAL UNIVERSITY - DUTY LEAVE (DL) VERIFICATION MANIFEST'],
      [`Event: ${event.title}`, `Venue: ${event.venue_name}`, `Date: ${new Date(event.start_date).toLocaleDateString()}`],
      [''],
      ['S.No', 'LPU Reg No', 'Student Full Name', 'Department', 'Shift Title', 'Verified Duty Hours', 'Verification Hash', 'Status']
    ];

    duties.forEach((d, idx) => {
      const p = profileMap.get(d.volunteer_profile_id) || {};
      const u = userMap.get(p.user_id) || {};
      const asg = asgMap.get(d.assignment_id) || {};
      const s = shiftMap.get(asg.shift_id) || {};

      rows.push([
        idx + 1,
        p.reg_no || 'N/A',
        u.full_name || 'Student',
        u.department_id || 'SCSE',
        s.title || 'Event Duty',
        d.verified_hours,
        `${d.verification_hash.substring(0, 16)}...`,
        'VERIFIED'
      ]);
    });

    return rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  }

  /**
   * Generates a printable PDF verification slip buffer.
   */
  async generateVerificationSlipPDF(dutyRecordId) {
    return new Promise((resolve, reject) => {
      try {
        const duty = db.findOne('duty_records', d => d.id === dutyRecordId);
        if (!duty) return reject(new Error('Duty record not found'));

        const profile = db.findOne('volunteer_profiles', vp => vp.id === duty.volunteer_profile_id);
        const user = profile ? db.findOne('users', u => u.id === profile.user_id) : null;
        const event = db.findOne('events', e => e.id === duty.event_id);
        const asg = db.findOne('assignments', a => a.id === duty.assignment_id);
        const shift = asg ? db.findOne('shifts', s => s.id === asg.shift_id) : null;
        const coordinator = db.findOne('users', u => u.id === duty.verified_by);
        const dept = profile?.department_id ? db.findOne('departments', d => d.id === profile.department_id) : null;

        const doc = new PDFDocument({ size: 'A4', margin: 40 });
        const buffers = [];

        doc.on('data', buffers.push.bind(buffers));
        doc.on('end', () => resolve(Buffer.concat(buffers)));

        doc.fontSize(20).font('Helvetica-Bold').text('LOVELY PROFESSIONAL UNIVERSITY', { align: 'center' });
        doc.fontSize(12).font('Helvetica').text('EventSphere — Official Duty Leave (DL) Verification Slip', { align: 'center' });
        doc.moveDown(0.5);
        doc.fontSize(9).text('Accredited by NAAC A++ | Jalandhar-Delhi G.T. Road, Phagwara, Punjab', { align: 'center' });
        doc.moveDown();
        doc.strokeColor('#2563eb').lineWidth(2).moveTo(40, doc.y).lineTo(555, doc.y).stroke();
        doc.moveDown(1.5);

        doc.fontSize(14).font('Helvetica-Bold').fillColor('#1e293b').text('VOLUNTEER DUTY CREDENTIAL', { underline: true });
        doc.moveDown(0.8);

        doc.fontSize(11).font('Helvetica');
        doc.text('Student Name: ', { continued: true }).font('Helvetica-Bold').text(user?.full_name || 'Verified Student');
        doc.font('Helvetica').text('Registration Number: ', { continued: true }).font('Helvetica-Bold').text(profile?.reg_no || 'N/A');
        doc.font('Helvetica').text('Department/School: ', { continued: true }).font('Helvetica-Bold').text(dept?.name || 'School of Computer Science & Engineering (SCSE)');
        doc.moveDown(0.5);

        doc.font('Helvetica').text('Event Name: ', { continued: true }).font('Helvetica-Bold').text(event?.title || 'University Event');
        doc.font('Helvetica').text('Assigned Shift: ', { continued: true }).font('Helvetica-Bold').text(shift ? shift.title : 'Official Workforce Duty');
        doc.font('Helvetica').text('Venue: ', { continued: true }).font('Helvetica-Bold').text(event?.venue_name || 'LPU Campus');
        doc.font('Helvetica').text('Verified Duty Hours: ', { continued: true }).font('Helvetica-Bold').fillColor('#15803d').text(`${duty.verified_hours} Hours`);
        doc.fillColor('#1e293b');
        doc.moveDown(1);

        doc.rect(40, doc.y, 515, 60).fillAndStroke('#f8fafc', '#cbd5e1');
        doc.fillColor('#0f172a').fontSize(9).font('Helvetica-Bold').text('Cryptographic Verification Hash (SHA-256):', 50, doc.y - 50);
        doc.font('Courier').fontSize(8).text(duty.verification_hash, 50, doc.y - 35);
        doc.font('Helvetica').fontSize(8).text(`Verified by: ${coordinator ? coordinator.full_name : 'Event Authority'} on ${new Date(duty.verified_at).toLocaleString()}`, 50, doc.y - 20);

        doc.moveDown(3);
        doc.fontSize(10).font('Helvetica-Oblique').fillColor('#64748b').text(
          'Note: This document certifies verified duty hours performed on behalf of Lovely Professional University. Valid for submission to Head of Department / UMS DL portal.',
          40,
          doc.y
        );

        doc.end();
      } catch (err) {
        reject(err);
      }
    });
  }

  /**
   * Generates a digital Certificate of Participation PDF buffer.
   */
  async generateCertificatePDF(dutyRecordId) {
    return new Promise((resolve, reject) => {
      try {
        const duty = db.findOne('duty_records', d => d.id === dutyRecordId);
        if (!duty) return reject(new Error('Duty record not found'));

        const profile = db.findOne('volunteer_profiles', vp => vp.id === duty.volunteer_profile_id);
        const user = profile ? db.findOne('users', u => u.id === profile.user_id) : null;
        const event = db.findOne('events', e => e.id === duty.event_id);
        const asg = db.findOne('assignments', a => a.id === duty.assignment_id);
        const shift = asg ? db.findOne('shifts', s => s.id === asg.shift_id) : null;
        const coordinator = db.findOne('users', u => u.id === duty.verified_by);

        const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 48 });
        const buffers = [];

        doc.on('data', buffers.push.bind(buffers));
        doc.on('end', () => resolve(Buffer.concat(buffers)));

        // Decorative border
        doc.rect(24, 24, doc.page.width - 48, doc.page.height - 48).lineWidth(3).strokeColor('#ff6b1a').stroke();
        doc.rect(32, 32, doc.page.width - 64, doc.page.height - 64).lineWidth(1).strokeColor('#171717').stroke();

        doc.moveDown(1);
        doc.fontSize(12).font('Helvetica-Bold').fillColor('#ff6b1a').text('LOVELY PROFESSIONAL UNIVERSITY • EVENTSPHERE', { align: 'center' });
        doc.moveDown(0.4);
        doc.fontSize(28).font('Helvetica-Bold').fillColor('#171717').text('CERTIFICATE OF PARTICIPATION', { align: 'center' });
        doc.moveDown(0.6);
        doc.fontSize(12).font('Helvetica').fillColor('#525252').text('THIS CREDENTIAL IS PROUDLY PRESENTED TO', { align: 'center' });
        doc.moveDown(0.8);

        doc.fontSize(24).font('Helvetica-Bold').fillColor('#171717').text(user?.full_name || 'Verified Student Volunteer', { align: 'center' });
        doc.fontSize(11).font('Helvetica').fillColor('#737373').text(`LPU Registration No: ${profile?.reg_no || 'N/A'}`, { align: 'center' });
        doc.moveDown(1);

        doc.fontSize(13).font('Helvetica').fillColor('#171717').text(
          `In recognition of dedicated volunteer service as ${shift ? shift.title : 'Event Operations Volunteer'} during "${event?.title || 'University Event'}" held at ${event?.venue_name || 'LPU Campus'}, contributing ${duty.verified_hours} verified service hours.`,
          90,
          doc.y,
          { align: 'center', width: doc.page.width - 180, lineGap: 4 }
        );

        doc.moveDown(2.2);
        const ySig = doc.y;
        doc.fontSize(10).font('Helvetica-Bold').fillColor('#171717').text(coordinator?.full_name || 'Event Coordinator', 90, ySig);
        doc.fontSize(9).font('Helvetica').fillColor('#737373').text('Authorized Signatory • EventSphere LPU', 90, ySig + 14);

        doc.fontSize(9).font('Helvetica-Bold').fillColor('#171717').text(`Issued: ${new Date(duty.verified_at).toLocaleDateString()}`, doc.page.width - 280, ySig, { width: 190, align: 'right' });
        doc.fontSize(8).font('Courier').fillColor('#737373').text(`SHA-256: ${duty.verification_hash.slice(0, 24)}...`, doc.page.width - 280, ySig + 14, { width: 190, align: 'right' });

        doc.end();
      } catch (err) {
        reject(err);
      }
    });
  }

  _checkAndAwardBadges(profile, totalHours) {
    const existingBadgeIds = new Set(
      db.find('volunteer_badges', vb => vb.volunteer_profile_id === profile.id).map(b => b.badge_id)
    );

    for (const badge of db.find('badges')) {
      if (!existingBadgeIds.has(badge.id) && totalHours >= badge.required_hours) {
        db.insert('volunteer_badges', {
          id: makeId('vb'),
          volunteer_profile_id: profile.id,
          badge_id: badge.id,
          awarded_at: new Date().toISOString()
        }, false);

        notifyUser(profile.user_id, {
          title: `Badge Unlocked: ${badge.name}!`,
          message: `Congratulations! You unlocked the "${badge.name}" badge for reaching ${badge.required_hours} verified hours.`,
          type: 'BADGE_AWARDED',
          link: '/volunteer/passport'
        }, false);
      }
    }
  }
}

export const dutyService = new DutyService();
export default dutyService;
