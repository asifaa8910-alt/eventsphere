const RAW_API_URL = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace(/\/$/, '') : '';
const API_BASE = RAW_API_URL ? `${RAW_API_URL}/api/v1` : '/api/v1';

class ApiService {
  constructor() {
    this.token = localStorage.getItem('eventsphere_token') || null;
  }

  setToken(token) {
    this.token = token;
    if (token) localStorage.setItem('eventsphere_token', token);
    else localStorage.removeItem('eventsphere_token');
  }

  async request(endpoint, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (this.token) headers['Authorization'] = `Bearer ${this.token}`;

    const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    if (res.status === 401 && !endpoint.includes('/auth/login')) {
      console.warn('Session expired or unauthorized');
    }

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json?.error?.message || json?.message || `Request failed (${res.status})`);
    }
    return json;
  }

  get(endpoint, params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`${endpoint}${query ? `?${query}` : ''}`);
  }

  send(endpoint, method, body) {
    return this.request(endpoint, { method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  }

  delete(endpoint) {
    return this.request(endpoint, { method: 'DELETE' });
  }

  async downloadFile(endpoint, fallbackFilename) {
    const headers = {};
    if (this.token) headers['Authorization'] = `Bearer ${this.token}`;
    const res = await fetch(`${API_BASE}${endpoint}`, { headers });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error(json?.error?.message || `Download failed (${res.status})`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fallbackFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // Auth
  async login(email, password) {
    const res = await this.send('/auth/login', 'POST', { email, password });
    if (res.success && res.data?.token) this.setToken(res.data.token);
    return res.data;
  }

  getMe() { return this.get('/auth/me'); }

  async register(userData) {
    const res = await this.send('/auth/register', 'POST', userData);
    if (res.success && res.data?.token) this.setToken(res.data.token);
    return res.data;
  }

  logout() { this.setToken(null); }

  // Departments & Clubs
  getDepartments() { return this.get('/departments'); }
  createDepartment(data) { return this.send('/departments', 'POST', data); }
  updateDepartment(id, data) { return this.send(`/departments/${id}`, 'PATCH', data); }
  deleteDepartment(id) { return this.delete(`/departments/${id}`); }
  getClubMembers(deptId) { return this.get(`/departments/${deptId}/members`); }
  addClubMember(deptId, data) { return this.send(`/departments/${deptId}/members`, 'POST', data); }
  removeClubMember(deptId, memberId) { return this.delete(`/departments/${deptId}/members/${memberId}`); }

  // Events
  getEvents(params = {}) { return this.get('/events', params); }
  getEvent(id) { return this.get(`/events/${id}`); }
  createEvent(eventData) { return this.send('/events', 'POST', eventData); }
  updateEvent(id, eventData) { return this.send(`/events/${id}`, 'PATCH', eventData); }
  deleteEvent(id) { return this.delete(`/events/${id}`); }
  updateEventStatus(id, status) { return this.send(`/events/${id}/status`, 'PATCH', { status }); }
  addRole(eventId, roleData) { return this.send(`/events/${eventId}/roles`, 'POST', roleData); }
  updateRole(roleId, roleData) { return this.send(`/events/roles/${roleId}`, 'PATCH', roleData); }
  addShift(roleId, shiftData) { return this.send(`/events/roles/${roleId}/shifts`, 'POST', shiftData); }
  updateShift(shiftId, shiftData) { return this.send(`/events/shifts/${shiftId}`, 'PATCH', shiftData); }
  getAnnouncements(eventId) { return this.get(`/events/${eventId}/announcements`); }
  sendAnnouncement(eventId, data) { return this.send(`/events/${eventId}/announcements`, 'POST', data); }

  // Applications
  applyToEvent(eventId, data) { return this.send(`/events/${eventId}/apply`, 'POST', data); }
  getApplications(eventId) { return this.get(`/events/${eventId}/applications`); }
  updateApplicationStatus(id, status, notes = '') {
    return this.send(`/applications/${id}/status`, 'PATCH', { status, screening_notes: notes });
  }
  scheduleInterview(applicationId, data) { return this.send(`/applications/${applicationId}/interview`, 'POST', data); }
  evaluateInterview(interviewId, rubric) { return this.send(`/interviews/${interviewId}/evaluations`, 'POST', rubric); }

  // Matching & Optimization
  generateMatches(eventId, weights = null) { return this.send(`/events/${eventId}/generate`, 'POST', { weights }); }
  confirmMatches(eventId) { return this.send(`/events/${eventId}/confirm`, 'POST', {}); }
  overrideAssignment(assignmentId, data) { return this.send(`/assignments/${assignmentId}/override`, 'POST', data); }

  // Live Operations
  getLiveRoster(eventId) { return this.get(`/operations/events/${eventId}/live-roster`); }
  checkInVolunteer(assignmentId, method = 'COORDINATOR_TOGGLE') {
    return this.send(`/operations/assignments/${assignmentId}/check-in`, 'POST', { checkin_method: method });
  }
  checkOutVolunteer(assignmentId) { return this.send(`/operations/assignments/${assignmentId}/check-out`, 'POST', {}); }
  markNoShow(assignmentId) { return this.send(`/operations/assignments/${assignmentId}/no-show`, 'POST', {}); }
  qrCheckIn(payload) { return this.send('/operations/qr-checkin', 'POST', payload); }
  getReallocationStandbys(shiftId) { return this.get(`/operations/shifts/${shiftId}/reallocation-standbys`); }
  commitReallocation(shiftId, data) { return this.send(`/operations/shifts/${shiftId}/reallocate`, 'POST', data); }

  // Duty & DL Slips
  verifyDuty(assignmentId, hours, notes = '') {
    return this.send(`/duty/assignments/${assignmentId}/verify-duty`, 'POST', { verified_hours: hours, notes });
  }

  // Volunteer Portal
  getVolunteerSchedule() { return this.get('/volunteer/schedule'); }
  getVolunteerPassport() { return this.get('/volunteer/passport'); }
  getVolunteerApplications() { return this.get('/volunteer/applications'); }
  cancelApplication(appId) { return this.send(`/volunteer/applications/${appId}/cancel`, 'PATCH', {}); }
  updateAvailability(slots) { return this.send('/volunteer/availability', 'POST', { slots }); }
  getNotifications() { return this.get('/volunteer/notifications'); }
  markNotificationRead(id) { return this.send(`/volunteer/notifications/${id}/read`, 'PATCH', {}); }
  syncReminders() { return this.send('/volunteer/reminders/sync', 'POST', {}); }
  getSupportRequests() { return this.get('/volunteer/support'); }
  submitSupportRequest(data) { return this.send('/volunteer/support', 'POST', data); }
  resolveSupportRequest(id, data) { return this.send(`/volunteer/support/${id}`, 'PATCH', data); }

  // Assistive AI
  planEventAI(title, type, attendees) {
    return this.send('/ai/plan-event', 'POST', { event_title: title, event_type: type, expected_attendees: attendees });
  }
  extractSkillsAI(text) { return this.send('/ai/extract-skills', 'POST', { text }); }
  getRiskAnalysis(eventId) { return this.get(`/ai/risk-analysis/${eventId}`); }

  // Analytics & Governance
  getUniversityOverview() { return this.get('/analytics/university-overview'); }
  getDeanOverview() { return this.get('/analytics/dean-overview'); }
  getLeaderboard() { return this.get('/analytics/leaderboard'); }
  getAuditLogs() { return this.get('/analytics/audit-logs'); }
  downloadConsolidatedReport() { return this.downloadFile('/analytics/consolidated-report.csv', 'LPU_Consolidated_Event_Report.csv'); }
  downloadDutyLeaveCsv(eventId) { return this.downloadFile(`/duty/events/${eventId}/duty-leave/csv`, `LPU_Duty_Leave_Manifest_${eventId}.csv`); }

  getBudgets() { return this.get('/governance/budgets'); }
  createBudgetRequest(data) { return this.send('/governance/budgets', 'POST', data); }
  reviewBudgetRequest(id, data) { return this.send(`/governance/budgets/${id}`, 'PATCH', data); }

  // Super Admin
  getUsers() { return this.get('/admin/users'); }
  createAdminUser(data) { return this.send('/admin/users', 'POST', data); }
  updateAdminUser(id, data) { return this.send(`/admin/users/${id}`, 'PATCH', data); }
  setAdminUserStatus(id, isActive) { return this.send(`/admin/users/${id}/status`, 'PATCH', { is_active: isActive }); }
  deleteAdminUser(id) { return this.delete(`/admin/users/${id}`); }
  getPermissions() { return this.get('/admin/permissions'); }
  updatePermissions(data) { return this.send('/admin/permissions', 'PUT', data); }
  getGlobalSettings() { return this.get('/admin/settings'); }
  updateGlobalSettings(data) { return this.send('/admin/settings', 'PUT', data); }
  downloadBackup() { return this.downloadFile('/admin/backup', `eventsphere_backup_${new Date().toISOString().slice(0, 10)}.json`); }
  restoreBackup(snapshot) { return this.send('/admin/restore', 'POST', snapshot); }
  getSecuritySummary() { return this.get('/admin/security-summary'); }
  getIntegrations() { return this.get('/admin/integrations'); }
  updateIntegrations(data) { return this.send('/admin/integrations', 'PUT', data); }
  testIntegrations() { return this.send('/admin/integrations/test', 'POST', {}); }

  // Interviews & Meetings
  getMeetings(params = {}) { return this.get('/meetings', params); }
  createMeeting(meetingData) { return this.send('/meetings', 'POST', meetingData); }
  updateMeetingStatus(id, data) { return this.send(`/meetings/${id}/status`, 'PATCH', data); }
  rsvpMeeting(id, status) { return this.send(`/meetings/${id}/rsvp`, 'POST', { status }); }
  getInterviews(params = {}) { return this.get('/meetings/interviews', params); }
  scheduleDirectInterview(data) { return this.send('/meetings/interviews/direct', 'POST', data); }
  updateInterviewStatus(id, data) { return this.send(`/meetings/interviews/${id}/status`, 'PATCH', data); }
}

export const api = new ApiService();
export default api;
