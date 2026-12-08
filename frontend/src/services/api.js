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
    return this.request(endpoint, { method, body: JSON.stringify(body) });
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

  // Events
  getEvents(params = {}) { return this.get('/events', params); }
  getEvent(id) { return this.get(`/events/${id}`); }
  createEvent(eventData) { return this.send('/events', 'POST', eventData); }
  updateEventStatus(id, status) { return this.send(`/events/${id}/status`, 'PATCH', { status }); }
  addRole(eventId, roleData) { return this.send(`/events/${eventId}/roles`, 'POST', roleData); }
  addShift(roleId, shiftData) { return this.send(`/events/roles/${roleId}/shifts`, 'POST', shiftData); }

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
  getReallocationStandbys(shiftId) { return this.get(`/operations/shifts/${shiftId}/reallocation-standbys`); }
  commitReallocation(shiftId, data) { return this.send(`/operations/shifts/${shiftId}/reallocate`, 'POST', data); }

  // Duty & DL Slips
  verifyDuty(assignmentId, hours, notes = '') {
    return this.send(`/duty/assignments/${assignmentId}/verify-duty`, 'POST', { verified_hours: hours, notes });
  }

  // Volunteer Portal
  getVolunteerSchedule() { return this.get('/volunteer/schedule'); }
  getVolunteerPassport() { return this.get('/volunteer/passport'); }
  updateAvailability(slots) { return this.send('/volunteer/availability', 'POST', { slots }); }
  getNotifications() { return this.get('/volunteer/notifications'); }
  markNotificationRead(id) { return this.send(`/volunteer/notifications/${id}/read`, 'PATCH', {}); }

  // Assistive AI
  planEventAI(title, type, attendees) {
    return this.send('/ai/plan-event', 'POST', { event_title: title, event_type: type, expected_attendees: attendees });
  }
  extractSkillsAI(text) { return this.send('/ai/extract-skills', 'POST', { text }); }
  getRiskAnalysis(eventId) { return this.get(`/ai/risk-analysis/${eventId}`); }

  // Analytics
  getUniversityOverview() { return this.get('/analytics/university-overview'); }
  getLeaderboard() { return this.get('/analytics/leaderboard'); }
  getAuditLogs() { return this.get('/analytics/audit-logs'); }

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
