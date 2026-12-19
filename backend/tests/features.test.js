import fs from 'fs';
import path from 'path';
import http from 'http';
import app from '../src/app.js';

const DB_PATH = path.resolve('backend/data/database.json');
const backup = fs.readFileSync(DB_PATH, 'utf8');
const server = http.createServer(app);

async function reqJson(base, url, method = 'GET', token = null, body = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${base}${url}`, {
    method,
    headers,
    ...(body !== null ? { body: JSON.stringify(body) } : {})
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function run() {
  await new Promise(resolve => server.listen(5097, '127.0.0.1', resolve));
  const BASE = 'http://127.0.0.1:5097';
  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  [FAIL] ${name}:`, err.message);
      failed++;
    }
  }

  const tokens = {};
  for (const [role, email, password] of [
    ['VOLUNTEER', 'rahul.12109845@lpu.in', 'Volunteer@123'],
    ['EVENT_COORDINATOR', 'coordinator.techfest@lpu.in', 'Admin@123'],
    ['DEPT_ADMIN', 'scse.head@lpu.in', 'Admin@123'],
    ['SUPER_ADMIN', 'admin@lpu.in', 'Admin@123']
  ]) {
    const { json } = await reqJson(BASE, '/api/v1/auth/login', 'POST', null, { email, password });
    tokens[role] = json.data.token;
  }

  // 1. Student features: Cancel registration, QR check-in, reminders, support, certificate PDF
  await test('Student: apply, cancel registration, re-apply, sync reminders, submit feedback/assistance', async () => {
    const newEvt = await reqJson(BASE, '/api/v1/events', 'POST', tokens.EVENT_COORDINATOR, {
      title: 'Student Registration Test Event',
      venue_name: 'Block 32',
      start_date: '2026-11-10T09:00:00.000Z',
      end_date: '2026-11-10T17:00:00.000Z'
    });
    const testEvtId = newEvt.json.data.id;

    const appRes = await reqJson(BASE, `/api/v1/events/${testEvtId}/apply`, 'POST', tokens.VOLUNTEER, {
      statement: 'Experienced in crowd logistics and registration desk'
    });
    if (!appRes.json.success) throw new Error('Apply failed: ' + (appRes.json.error?.message || appRes.status));
    const appId = appRes.json.data.id;

    const listRes = await reqJson(BASE, '/api/v1/volunteer/applications', 'GET', tokens.VOLUNTEER);
    if (!listRes.json.data.some(a => a.id === appId)) throw new Error('Application not listed');

    const cancelRes = await reqJson(BASE, `/api/v1/volunteer/applications/${appId}/cancel`, 'PATCH', tokens.VOLUNTEER, {});
    if (!cancelRes.json.success || cancelRes.json.data.status !== 'CANCELLED') throw new Error('Cancel failed');

    const reapplyRes = await reqJson(BASE, `/api/v1/events/${testEvtId}/apply`, 'POST', tokens.VOLUNTEER, {
      statement: 'Re-applying after schedule confirmation'
    });
    if (!reapplyRes.json.success) throw new Error('Re-apply after cancellation failed');

    const remRes = await reqJson(BASE, '/api/v1/volunteer/reminders/sync', 'POST', tokens.VOLUNTEER, {});
    if (!remRes.json.success) throw new Error('Reminders sync failed');

    const supRes = await reqJson(BASE, '/api/v1/volunteer/support', 'POST', tokens.VOLUNTEER, {
      type: 'FEEDBACK',
      event_id: 'evt-oneindia-2026',
      rating: 5,
      subject: 'Smooth shift briefing',
      message: 'Reporting instructions were crystal clear.'
    });
    if (supRes.status !== 201) throw new Error('Support create failed');

    const resResolve = await reqJson(BASE, `/api/v1/volunteer/support/${supRes.json.data.id}`, 'PATCH', tokens.EVENT_COORDINATOR, {
      status: 'RESOLVED',
      admin_response: 'Glad to hear it!'
    });
    if (!resResolve.json.success || resResolve.json.data.status !== 'RESOLVED') throw new Error('Resolve failed');
  });

  await test('Student & Coordinator: QR Token check-in and PDF Certificate download', async () => {
    const qrRes = await reqJson(BASE, '/api/v1/operations/qr-checkin', 'POST', tokens.EVENT_COORDINATOR, {
      qr_token: 'EVS|asg-1|12109845',
      event_id: 'evt-oneindia-2026'
    });
    if (!qrRes.json.success || qrRes.json.data.assignment.status !== 'CHECKED_IN') {
      throw new Error('QR check-in failed');
    }

    const passportRes = await reqJson(BASE, '/api/v1/volunteer/passport', 'GET', tokens.VOLUNTEER);
    const firstDuty = passportRes.json.data.verified_duties[0];
    if (!firstDuty?.certificate_pdf_url) throw new Error('Certificate URL missing in passport');

    const pdfResp = await fetch(`${BASE}${firstDuty.certificate_pdf_url}`);
    const pdfBuf = await pdfResp.arrayBuffer();
    if (!pdfResp.ok || !Buffer.from(pdfBuf).toString('ascii', 0, 5).startsWith('%PDF-')) {
      throw new Error('Certificate endpoint did not return a valid PDF');
    }
  });

  // 2. Coordinator features: Edit/Delete event, Club members, Announcements
  await test('Coordinator: create, edit, announce, manage club members, delete event', async () => {
    const createRes = await reqJson(BASE, '/api/v1/events', 'POST', tokens.EVENT_COORDINATOR, {
      title: 'Temp Robotics Workshop',
      venue_name: 'Block 34',
      start_date: '2026-10-10T09:00:00.000Z',
      end_date: '2026-10-10T17:00:00.000Z',
      department_id: 'dept-scse'
    });
    if (createRes.status !== 201) throw new Error('Event creation failed');
    const evtId = createRes.json.data.id;

    const editRes = await reqJson(BASE, `/api/v1/events/${evtId}`, 'PATCH', tokens.EVENT_COORDINATOR, {
      title: 'Updated Robotics Workshop',
      status: 'RECRUITMENT_OPEN'
    });
    if (!editRes.json.success || editRes.json.data.title !== 'Updated Robotics Workshop') throw new Error('Event edit failed');

    const annRes = await reqJson(BASE, `/api/v1/events/${evtId}/announcements`, 'POST', tokens.EVENT_COORDINATOR, {
      title: 'Bring ID Cards',
      message: 'Arrive 15 minutes early.',
      audience: 'ALL_VOLUNTEERS'
    });
    if (annRes.status !== 201 || annRes.json.data.recipients_count < 1) throw new Error('Announcement broadcast failed');

    const memAdd = await reqJson(BASE, '/api/v1/departments/dept-scse/members', 'POST', tokens.EVENT_COORDINATOR, {
      full_name: 'Ananya Verma',
      email: 'ananya@lpu.in',
      reg_no: '12204510',
      member_role: 'Core Lead'
    });
    if (memAdd.status !== 201) throw new Error('Add club member failed');

    const memDel = await reqJson(BASE, `/api/v1/departments/dept-scse/members/${memAdd.json.data.id}`, 'DELETE', tokens.EVENT_COORDINATOR);
    if (!memDel.json.success) throw new Error('Delete club member failed');

    const delRes = await reqJson(BASE, `/api/v1/events/${evtId}`, 'DELETE', tokens.EVENT_COORDINATOR);
    if (!delRes.json.success) throw new Error('Event delete failed');
  });

  // 3. Dean features: university overview, compliance, budgets, consolidated CSV
  await test('Dean: overview, compliance metrics, budget approval, consolidated CSV', async () => {
    const deanRes = await reqJson(BASE, '/api/v1/analytics/dean-overview', 'GET', tokens.DEPT_ADMIN);
    if (!deanRes.json.success || !Array.isArray(deanRes.json.data.club_comparison) || !deanRes.json.data.compliance) {
      throw new Error('Dean overview incomplete');
    }

    const bdgCreate = await reqJson(BASE, '/api/v1/governance/budgets', 'POST', tokens.EVENT_COORDINATOR, {
      event_id: 'evt-oneindia-2026',
      title: 'LED Wall & Sound Check',
      category: 'LOGISTICS',
      amount: 15000,
      justification: 'Main stage audio amplification'
    });
    if (bdgCreate.status !== 201) throw new Error('Budget creation failed');

    const bdgApprove = await reqJson(BASE, `/api/v1/governance/budgets/${bdgCreate.json.data.id}`, 'PATCH', tokens.DEPT_ADMIN, {
      status: 'APPROVED',
      review_notes: 'Approved for One India 2026'
    });
    if (!bdgApprove.json.success || bdgApprove.json.data.status !== 'APPROVED') throw new Error('Budget approval failed');

    const csvResp = await fetch(`${BASE}/api/v1/analytics/consolidated-report.csv`, {
      headers: { Authorization: `Bearer ${tokens.DEPT_ADMIN}` }
    });
    const csvText = await csvResp.text();
    if (!csvResp.ok || !csvText.includes('Unit / Club Name')) throw new Error('Consolidated CSV failed');
  });

  // 4. Super Admin features: User CRUD + Suspension, Permissions, Global Settings, Security, Integrations, Backup
  await test('Super Admin: User CRUD, suspension blocks login, permissions, settings, security, backup', async () => {
    const usrRes = await reqJson(BASE, '/api/v1/admin/users', 'POST', tokens.SUPER_ADMIN, {
      full_name: 'Temp Staff',
      email: 'tempstaff@lpu.in',
      password: 'Password@123',
      role: 'EVENT_COORDINATOR',
      department_id: 'dept-scse'
    });
    if (usrRes.status !== 201) throw new Error('Admin user create failed');
    const uid = usrRes.json.data.id;

    const suspendRes = await reqJson(BASE, `/api/v1/admin/users/${uid}/status`, 'PATCH', tokens.SUPER_ADMIN, { is_active: false });
    if (!suspendRes.json.success || suspendRes.json.data.is_active !== false) throw new Error('Suspend failed');

    const loginSuspended = await reqJson(BASE, '/api/v1/auth/login', 'POST', null, {
      email: 'tempstaff@lpu.in',
      password: 'Password@123'
    });
    if (loginSuspended.status !== 403) throw new Error(`Expected 403 for suspended user, got ${loginSuspended.status}`);

    const delUsr = await reqJson(BASE, `/api/v1/admin/users/${uid}`, 'DELETE', tokens.SUPER_ADMIN);
    if (!delUsr.json.success) throw new Error('Delete user failed');

    const permPut = await reqJson(BASE, '/api/v1/admin/permissions', 'PUT', tokens.SUPER_ADMIN, {
      VOLUNTEER: { browse_events: true, register_cancel_events: true }
    });
    if (!permPut.json.success) throw new Error('Update permissions failed');

    const setPut = await reqJson(BASE, '/api/v1/admin/settings', 'PUT', tokens.SUPER_ADMIN, { max_weekly_duty_hours: 24 });
    if (!setPut.json.success || setPut.json.data.max_weekly_duty_hours !== 24) throw new Error('Global settings failed');

    const secRes = await reqJson(BASE, '/api/v1/admin/security-summary', 'GET', tokens.SUPER_ADMIN);
    if (!secRes.json.success || secRes.json.data.failed_login_events === undefined) throw new Error('Security summary failed');

    const intTest = await reqJson(BASE, '/api/v1/admin/integrations/test', 'POST', tokens.SUPER_ADMIN, {});
    if (!intTest.json.success || !intTest.json.data.database_status) throw new Error('Integrations test failed');

    const backupResp = await fetch(`${BASE}/api/v1/admin/backup`, {
      headers: { Authorization: `Bearer ${tokens.SUPER_ADMIN}` }
    });
    const backupJson = await backupResp.json();
    if (!backupResp.ok || !Array.isArray(backupJson.data?.events)) throw new Error('Backup export failed');
  });

  fs.writeFileSync(DB_PATH, backup, 'utf8');
  console.log(`\nFEATURES TEST RESULTS: ${passed} PASSED | ${failed} FAILED`);
  console.log('Restored previous database.json intact.');
  server.close();
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(err => {
  fs.writeFileSync(DB_PATH, backup, 'utf8');
  console.error(err);
  server.close();
  process.exit(1);
});
