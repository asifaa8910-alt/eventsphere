import React, { useState, useEffect } from 'react';
import { Video, Calendar, Clock, MapPin, Users, Plus, UserCheck, X } from 'lucide-react';
import api from '../services/api.js';
import Modal from '../components/ui/Modal.jsx';
import RubricModal from '../components/ui/RubricModal.jsx';
import StatusBanner from '../components/ui/StatusBanner.jsx';
import { ROLE_LABELS } from '../utils/ui.js';

const MEETING_TYPES = [
  { id: 'VOLUNTEER_BRIEFING', label: 'Volunteer Briefing' },
  { id: 'COORDINATOR_SYNC', label: 'Coordinator Sync' },
  { id: 'DEAN_REVIEW', label: 'Dean Review Panel' },
  { id: 'AUTHORITY_COUNCIL', label: 'Authorities & DSO Council' },
  { id: 'ONE_ON_ONE', label: '1-on-1 Consultation' }
];

export default function InterviewsMeetingsPanel({ currentUser, eventId = '' }) {
  const [section, setSection] = useState('meetings');
  const [meetings, setMeetings] = useState([]);
  const [interviews, setInterviews] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const [showMeetingModal, setShowMeetingModal] = useState(false);
  const [meetingForm, setMeetingForm] = useState({
    title: '',
    meeting_type: currentUser?.role === 'VOLUNTEER' ? 'ONE_ON_ONE' : 'COORDINATOR_SYNC',
    event_id: eventId || '',
    scheduled_at: '',
    duration_minutes: 30,
    location_or_link: 'Block 32 Seminar Hall / Google Meet',
    agenda: '',
    target_roles: currentUser?.role === 'VOLUNTEER'
      ? ['EVENT_COORDINATOR', 'VOLUNTEER']
      : ['VOLUNTEER', 'EVENT_COORDINATOR', 'DEPT_ADMIN', 'SUPER_ADMIN']
  });

  const [showInterviewModal, setShowInterviewModal] = useState(false);
  const [selectedIntvEventId, setSelectedIntvEventId] = useState(eventId || '');
  const [eventApps, setEventApps] = useState([]);
  const [interviewForm, setInterviewForm] = useState({
    application_id: '',
    scheduled_at: '',
    duration_minutes: 15,
    location_or_link: 'Block 32 Interview Cabin 4'
  });

  const [evalTarget, setEvalTarget] = useState(null);
  const [notesTarget, setNotesTarget] = useState(null);
  const [minutesText, setMinutesText] = useState('');

  const isStaff = ['SUPER_ADMIN', 'DEPT_ADMIN', 'EVENT_COORDINATOR'].includes(currentUser?.role);

  useEffect(() => {
    loadData();
  }, [eventId, currentUser?.role]);

  useEffect(() => {
    if (showInterviewModal && isStaff && selectedIntvEventId) {
      api.getApplications(selectedIntvEventId)
        .then(res => {
          if (res.success) {
            setEventApps(res.data || []);
            setInterviewForm(f => ({ ...f, application_id: res.data?.[0]?.id || '' }));
          }
        })
        .catch(() => {});
    }
  }, [showInterviewModal, selectedIntvEventId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const params = eventId ? { event_id: eventId } : {};
      const [mtgRes, intvRes, evtRes] = await Promise.all([
        api.getMeetings(params),
        api.getInterviews(params),
        api.getEvents()
      ]);
      if (mtgRes.success) setMeetings(mtgRes.data || []);
      if (intvRes.success) setInterviews(intvRes.data || []);
      if (evtRes.success) {
        setEvents(evtRes.data || []);
        if (!selectedIntvEventId && evtRes.data?.length > 0) {
          setSelectedIntvEventId(evtRes.data[0].id);
        }
      }
    } catch (err) {
      setFeedback({ type: 'error', message: `Failed to load interviews & meetings: ${err.message}` });
    } finally {
      setLoading(false);
    }
  };

  const toggleTargetRole = (roleId) => {
    setMeetingForm(prev => {
      const exists = prev.target_roles.includes(roleId);
      const next = exists ? prev.target_roles.filter(r => r !== roleId) : [...prev.target_roles, roleId];
      return { ...prev, target_roles: next.length > 0 ? next : [roleId] };
    });
  };

  const handleCreateMeeting = async (e) => {
    e.preventDefault();
    if (!meetingForm.title.trim() || !meetingForm.scheduled_at) {
      setFeedback({ type: 'error', message: 'Please enter meeting title and date/time.' });
      return;
    }
    try {
      const res = await api.createMeeting(meetingForm);
      if (res.success) {
        setShowMeetingModal(false);
        setMeetingForm({ ...meetingForm, title: '', scheduled_at: '', agenda: '' });
        setFeedback({ type: 'success', message: 'Meeting scheduled and notifications dispatched.' });
        loadData();
      }
    } catch (err) {
      setFeedback({ type: 'error', message: `Failed to schedule meeting: ${err.message}` });
    }
  };

  const handleRSVP = async (meetingId, status) => {
    try {
      await api.rsvpMeeting(meetingId, status);
      loadData();
    } catch (err) {
      setFeedback({ type: 'error', message: `RSVP failed: ${err.message}` });
    }
  };

  const handleUpdateMeetingStatus = async (meetingId, status) => {
    try {
      await api.updateMeetingStatus(meetingId, { status });
      loadData();
    } catch (err) {
      setFeedback({ type: 'error', message: `Update failed: ${err.message}` });
    }
  };

  const handleSaveMinutes = async () => {
    if (!notesTarget) return;
    try {
      await api.updateMeetingStatus(notesTarget.id, { status: 'COMPLETED', notes: minutesText });
      setNotesTarget(null);
      setMinutesText('');
      setFeedback({ type: 'success', message: 'Meeting marked completed and minutes saved.' });
      loadData();
    } catch (err) {
      setFeedback({ type: 'error', message: `Failed to save notes: ${err.message}` });
    }
  };

  const handleScheduleInterview = async (e) => {
    e.preventDefault();
    if (!interviewForm.application_id || !interviewForm.scheduled_at) {
      setFeedback({ type: 'error', message: 'Please select an applicant and interview date/time.' });
      return;
    }
    try {
      await api.scheduleDirectInterview(interviewForm);
      setShowInterviewModal(false);
      setFeedback({ type: 'success', message: 'Interview scheduled successfully.' });
      loadData();
    } catch (err) {
      setFeedback({ type: 'error', message: `Failed to schedule interview: ${err.message}` });
    }
  };

  const handleSubmitEvaluation = async (form) => {
    if (!evalTarget) return;
    try {
      await api.evaluateInterview(evalTarget.id, form);
      setEvalTarget(null);
      setFeedback({ type: 'success', message: 'Interview evaluation recorded.' });
      loadData();
    } catch (err) {
      setFeedback({ type: 'error', message: `Failed to record evaluation: ${err.message}` });
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <StatusBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="banner-brand flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="banner-mesh absolute inset-0 opacity-25 pointer-events-none" aria-hidden="true"></div>
        <div className="relative">
          <div className="flex items-center space-x-2 text-white/80 text-xs font-bold uppercase tracking-[0.2em] mb-1.5">
            <Video className="w-4 h-4" aria-hidden="true" />
            <span>Campus Coordination & Screening Hub</span>
          </div>
          <h2 className="text-xl sm:text-3xl font-semibold tracking-tight">Interviews & Operational Meetings</h2>
          <p className="text-sm text-white/85 mt-1">
            {isStaff
              ? 'Schedule event briefings, dean reviews, authority councils, and volunteer screening interviews.'
              : 'View your upcoming interview slots, RSVP to event briefings, or request a sync meeting.'}
          </p>
        </div>

        <div className="relative flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowMeetingModal(true)}
            className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-full bg-white text-monday-violet hover:bg-monday-periwinkle text-sm font-bold transition-all hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{isStaff ? 'Schedule Meeting' : 'Request Meeting'}</span>
          </button>

          {isStaff && (
            <button
              type="button"
              onClick={() => setShowInterviewModal(true)}
              className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-full border border-white/60 hover:bg-white/10 text-white text-sm font-semibold transition-all hover:-translate-y-0.5 active:scale-[0.98]"
            >
              <UserCheck className="w-4 h-4" aria-hidden="true" />
              <span>Schedule Interview</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 border-b border-monday-mist pb-4" role="tablist" aria-label="Hub sections">
        {[
          { id: 'meetings', label: 'Meetings & Briefings', count: meetings.length, icon: Users },
          { id: 'interviews', label: 'Candidate Interviews', count: interviews.length, icon: UserCheck }
        ].map(({ id, label, count, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={section === id}
            onClick={() => setSection(id)}
            className={`px-5 py-2.5 rounded-full text-sm font-semibold flex items-center space-x-2 transition-all ${
              section === id
                ? 'bg-monday-violet text-white shadow-sm'
                : 'bg-monday-snow text-monday-slate border border-monday-pebble hover:bg-monday-periwinkle/50 hover:text-monday-ink'
            }`}
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
            <span>{label}</span>
            <span className={`px-2 py-0.5 rounded-[6px] text-xs ${section === id ? 'bg-white/20 text-white' : 'bg-monday-cloud text-monday-ink'}`}>
              {count}
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-12" role="status" aria-live="polite">
          <div className="animate-spin rounded-full h-7 w-7 p-0.5 prism-mark" aria-label="Loading schedule">
            <div className="h-full w-full rounded-full bg-monday-cloud"></div>
          </div>
        </div>
      ) : section === 'meetings' ? (
        <div className="space-y-4">
          {meetings.length === 0 ? (
            <div className="card-monday border-dashed text-center space-y-2 py-10">
              <Video className="w-9 h-9 text-monday-iron mx-auto" aria-hidden="true" />
              <div className="text-sm font-bold text-monday-ink">No meetings scheduled yet</div>
              <p className="text-xs text-monday-slate max-w-md mx-auto">
                Click "{isStaff ? 'Schedule Meeting' : 'Request Meeting'}" above to organize a briefing, coordinator sync, dean review, or council session.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {meetings.map(m => {
                const myRsvp = (m.rsvps || []).find(r => r.user_id === currentUser?.id);
                const acceptedCount = (m.rsvps || []).filter(r => r.status === 'ACCEPTED').length;
                return (
                  <div key={m.id} className="card-monday card-interactive flex flex-col justify-between space-y-4">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5">
                          <span className="pill-status bg-monday-wash text-monday-violet">
                            {MEETING_TYPES.find(t => t.id === m.meeting_type)?.label || m.meeting_type}
                          </span>
                          <span className={`pill-status ${
                            m.status === 'COMPLETED' ? 'bg-monday-mint text-monday-ink' :
                            m.status === 'CANCELLED' ? 'bg-monday-peony text-monday-ink' : 'bg-monday-sky text-monday-ink'
                          }`}>
                            {m.status}
                          </span>
                        </div>
                        <span className="text-[11px] font-medium text-monday-slate">{m.duration_minutes} mins</span>
                      </div>

                      <h3 className="font-bold text-monday-ink text-base">{m.title}</h3>
                      {m.event_title && <div className="text-[11px] font-medium text-monday-violet">Event: {m.event_title}</div>}

                      {m.agenda && (
                        <p className="text-xs text-monday-slate bg-monday-cloud p-2.5 rounded-[6px] border border-monday-pebble">
                          {m.agenda}
                        </p>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-monday-slate pt-1">
                        <div className="flex items-center space-x-1.5">
                          <Calendar className="w-3.5 h-3.5 text-monday-violet shrink-0" aria-hidden="true" />
                          <span>{new Date(m.scheduled_at).toLocaleString()}</span>
                        </div>
                        <div className="flex items-center space-x-1.5">
                          <MapPin className="w-3.5 h-3.5 text-monday-forest shrink-0" aria-hidden="true" />
                          <span className="truncate">{m.location_or_link}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-monday-slate pt-1">
                        <span>Host: <strong className="text-monday-ink">{m.organizer_name}</strong> ({ROLE_LABELS[m.organizer_role] || m.organizer_role})</span>
                        <span>{acceptedCount} Attending</span>
                      </div>

                      {m.target_roles?.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {m.target_roles.map(r => (
                            <span key={r} className="pill-status bg-monday-cloud text-monday-slate border border-monday-pebble">
                              {ROLE_LABELS[r] || r}
                            </span>
                          ))}
                        </div>
                      )}

                      {m.notes && (
                        <div className="text-xs bg-monday-mint/50 text-monday-ink p-2.5 rounded-[6px] border border-monday-mist">
                          <div className="text-[10px] font-bold uppercase text-monday-forest mb-0.5">Minutes / Outcome</div>
                          {m.notes}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-monday-pebble flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center space-x-1.5" role="group" aria-label="RSVP options">
                        <span className="text-[10px] font-bold text-monday-slate uppercase mr-1">RSVP:</span>
                        {['ACCEPTED', 'MAYBE', 'DECLINED'].map(opt => (
                          <button
                            key={opt}
                            type="button"
                            aria-pressed={myRsvp?.status === opt}
                            onClick={() => handleRSVP(m.id, opt)}
                            className={`px-3 py-1 rounded-full text-[10px] font-medium transition ${
                              myRsvp?.status === opt
                                ? opt === 'ACCEPTED' ? 'bg-monday-successBtn text-white' :
                                  opt === 'MAYBE' ? 'bg-monday-violet text-white' : 'bg-monday-ink text-monday-snow'
                                : 'bg-monday-cloud text-monday-slate hover:bg-monday-periwinkle'
                            }`}
                          >
                            {opt === 'ACCEPTED' ? 'Attend' : opt === 'MAYBE' ? 'Maybe' : 'Decline'}
                          </button>
                        ))}
                      </div>

                      {(isStaff || m.organizer_id === currentUser?.id) && m.status === 'SCHEDULED' && (
                        <div className="flex items-center space-x-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setNotesTarget(m);
                              setMinutesText(m.notes || '');
                            }}
                            className="btn-secondary !px-3 !py-1 !text-[11px]"
                          >
                            Complete & Notes
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateMeetingStatus(m.id, 'CANCELLED')}
                            className="px-3 py-1 rounded-full bg-monday-peony text-monday-ink hover:opacity-85 text-[11px] font-medium"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {interviews.length === 0 ? (
            <div className="card-monday border-dashed text-center space-y-2 py-10">
              <UserCheck className="w-9 h-9 text-monday-iron mx-auto" aria-hidden="true" />
              <div className="text-sm font-bold text-monday-ink">No interviews scheduled yet</div>
              <p className="text-xs text-monday-slate max-w-md mx-auto">
                {isStaff
                  ? 'Click "Schedule Interview" above to invite an event applicant for screening.'
                  : 'Once an event coordinator schedules an interview for your application, it will appear here with time and venue details.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {interviews.map(intv => (
                <div key={intv.id} className="card-monday card-interactive space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="pill-status bg-monday-lavender text-monday-ink uppercase tracking-wider">
                        Interview • {intv.status}
                      </span>
                      <h3 className="font-bold text-monday-ink text-base mt-2">{intv.volunteer?.name}</h3>
                      <div className="text-xs text-monday-slate font-mono">Reg No: {intv.volunteer?.reg_no || 'N/A'}</div>
                    </div>

                    {intv.evaluation && (
                      <div className="text-right bg-monday-mint/60 px-3 py-1.5 rounded-2xl border border-monday-mist">
                        <div className="text-sm font-bold text-monday-ink">{intv.evaluation.total_score} / 5.0</div>
                        <div className="text-[10px] font-bold text-monday-forest">{intv.evaluation.recommendation}</div>
                      </div>
                    )}
                  </div>

                  <div className="bg-monday-cloud p-3 rounded-[6px] border border-monday-pebble text-xs space-y-1">
                    <div className="font-bold text-monday-ink">{intv.event?.title || 'Campus Event'}</div>
                    {intv.role && <div className="text-monday-slate">Role: {intv.role.title}</div>}
                    <div className="text-monday-slate">Interviewer: {intv.interviewer?.name}</div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-monday-slate">
                    <div className="flex items-center space-x-1.5">
                      <Clock className="w-3.5 h-3.5 text-monday-violet shrink-0" aria-hidden="true" />
                      <span>{new Date(intv.scheduled_at).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center space-x-1.5">
                      <MapPin className="w-3.5 h-3.5 text-monday-forest shrink-0" aria-hidden="true" />
                      <span className="truncate">{intv.location_or_link}</span>
                    </div>
                  </div>

                  {intv.evaluation?.notes && (
                    <div className="text-xs bg-monday-periwinkle/60 p-2.5 rounded-[6px] border border-monday-mist text-monday-ink">
                      <span className="font-bold">Panel Feedback:</span> {intv.evaluation.notes}
                    </div>
                  )}

                  {isStaff && intv.status === 'SCHEDULED' && (
                    <div className="pt-2 border-t border-monday-pebble flex items-center justify-end space-x-2">
                      <button type="button" onClick={() => setEvalTarget(intv)} className="btn-primary !px-4 !py-1.5 !text-xs">
                        Record Rubric Evaluation
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.updateInterviewStatus(intv.id, { status: 'CANCELLED' });
                          loadData();
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-monday-peony text-monday-ink text-xs font-medium"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showMeetingModal && (
        <Modal
          onClose={() => setShowMeetingModal(false)}
          titleId="mtg-modal-title"
          cardClass="bg-monday-snow rounded-3xl border border-monday-mist max-w-lg w-full p-6 shadow-monday-hover space-y-4 max-h-[90vh] overflow-y-auto"
        >
          <div className="flex justify-between items-center border-b border-monday-pebble pb-3">
            <div>
              <h3 id="mtg-modal-title" className="text-base font-bold text-monday-ink">{isStaff ? 'Schedule Campus Meeting' : 'Request Meeting'}</h3>
              <p className="text-xs text-monday-slate">Notify participants and track RSVPs in real time</p>
            </div>
            <button
              type="button"
              onClick={() => setShowMeetingModal(false)}
              aria-label="Close meeting modal"
              className="p-1.5 rounded-full hover:bg-monday-cloud text-monday-slate"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleCreateMeeting} className="space-y-3.5 text-xs">
            <div>
              <label htmlFor="mtg-title" className="block font-medium text-monday-ink mb-1">Meeting Title *</label>
              <input
                id="mtg-title"
                type="text"
                required
                value={meetingForm.title}
                onChange={e => setMeetingForm({ ...meetingForm, title: e.target.value })}
                placeholder="e.g., Sartaaj Concert Crowd Security Briefing"
                className="input-monday"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="mtg-type" className="block font-medium text-monday-ink mb-1">Meeting Category</label>
                <select
                  id="mtg-type"
                  value={meetingForm.meeting_type}
                  onChange={e => setMeetingForm({ ...meetingForm, meeting_type: e.target.value })}
                  className="input-monday"
                >
                  {MEETING_TYPES.map(t => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="mtg-event" className="block font-medium text-monday-ink mb-1">Linked Event (Optional)</label>
                <select
                  id="mtg-event"
                  value={meetingForm.event_id}
                  onChange={e => setMeetingForm({ ...meetingForm, event_id: e.target.value })}
                  className="input-monday"
                >
                  <option value="">General / Campus-wide</option>
                  {events.map(ev => (
                    <option key={ev.id} value={ev.id}>{ev.title}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="mtg-time" className="block font-medium text-monday-ink mb-1">Date & Time *</label>
                <input
                  id="mtg-time"
                  type="datetime-local"
                  required
                  value={meetingForm.scheduled_at}
                  onChange={e => setMeetingForm({ ...meetingForm, scheduled_at: e.target.value })}
                  className="input-monday"
                />
              </div>
              <div>
                <label htmlFor="mtg-duration" className="block font-medium text-monday-ink mb-1">Duration (Minutes)</label>
                <input
                  id="mtg-duration"
                  type="number"
                  min="10"
                  max="240"
                  value={meetingForm.duration_minutes}
                  onChange={e => setMeetingForm({ ...meetingForm, duration_minutes: parseInt(e.target.value, 10) || 30 })}
                  className="input-monday"
                />
              </div>
            </div>

            <div>
              <label htmlFor="mtg-loc" className="block font-medium text-monday-ink mb-1">Venue or Meeting Link</label>
              <input
                id="mtg-loc"
                type="text"
                value={meetingForm.location_or_link}
                onChange={e => setMeetingForm({ ...meetingForm, location_or_link: e.target.value })}
                className="input-monday"
              />
            </div>

            <div>
              <span className="block font-medium text-monday-ink mb-1.5">Invite Roles</span>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Invite roles">
                {Object.entries(ROLE_LABELS).map(([roleKey, label]) => {
                  const active = meetingForm.target_roles.includes(roleKey);
                  return (
                    <button
                      key={roleKey}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleTargetRole(roleKey)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition ${
                        active
                          ? 'bg-monday-violet text-white border-monday-violet'
                          : 'bg-monday-snow text-monday-slate border-monday-pebble hover:bg-monday-periwinkle/50'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="mtg-agenda" className="block font-medium text-monday-ink mb-1">Agenda / Notes</label>
              <textarea
                id="mtg-agenda"
                rows={2}
                value={meetingForm.agenda}
                onChange={e => setMeetingForm({ ...meetingForm, agenda: e.target.value })}
                placeholder="Key topics to review..."
                className="input-monday"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t border-monday-pebble">
              <button type="button" onClick={() => setShowMeetingModal(false)} className="btn-secondary !px-4 !py-1.5 !text-xs">
                Cancel
              </button>
              <button type="submit" className="btn-primary !px-5 !py-1.5 !text-xs">
                Publish Meeting
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showInterviewModal && isStaff && (
        <Modal onClose={() => setShowInterviewModal(false)} titleId="direct-intv-title">
          <div className="flex justify-between items-center border-b border-monday-pebble pb-3">
            <h3 id="direct-intv-title" className="text-base font-bold text-monday-ink">Schedule Candidate Interview</h3>
            <button
              type="button"
              onClick={() => setShowInterviewModal(false)}
              aria-label="Close interview modal"
              className="text-monday-slate hover:text-monday-ink"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleScheduleInterview} className="space-y-3 text-xs">
            <div>
              <label htmlFor="intv-event" className="font-medium text-monday-ink block mb-1">Event</label>
              <select
                id="intv-event"
                value={selectedIntvEventId}
                onChange={e => setSelectedIntvEventId(e.target.value)}
                className="input-monday"
              >
                {events.map(ev => (
                  <option key={ev.id} value={ev.id}>{ev.title}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="intv-applicant" className="font-medium text-monday-ink block mb-1">Applicant *</label>
              <select
                id="intv-applicant"
                value={interviewForm.application_id}
                onChange={e => setInterviewForm({ ...interviewForm, application_id: e.target.value })}
                className="input-monday"
                required
              >
                {eventApps.length === 0 ? (
                  <option value="">No applications found for this event</option>
                ) : (
                  eventApps.map(app => (
                    <option key={app.id} value={app.id}>
                      {app.volunteer?.name} ({app.volunteer?.reg_no}) — {app.status}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label htmlFor="intv-time" className="font-medium text-monday-ink block mb-1">Interview Date & Time *</label>
              <input
                id="intv-time"
                type="datetime-local"
                required
                value={interviewForm.scheduled_at}
                onChange={e => setInterviewForm({ ...interviewForm, scheduled_at: e.target.value })}
                className="input-monday"
              />
            </div>

            <div>
              <label htmlFor="intv-loc" className="font-medium text-monday-ink block mb-1">Location / Video Link</label>
              <input
                id="intv-loc"
                type="text"
                value={interviewForm.location_or_link}
                onChange={e => setInterviewForm({ ...interviewForm, location_or_link: e.target.value })}
                className="input-monday"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button type="button" onClick={() => setShowInterviewModal(false)} className="btn-secondary !px-4 !py-1.5 !text-xs">
                Cancel
              </button>
              <button type="submit" className="btn-primary !px-5 !py-1.5 !text-xs">
                Schedule Interview
              </button>
            </div>
          </form>
        </Modal>
      )}

      {evalTarget && (
        <RubricModal
          candidateName={evalTarget.volunteer?.name}
          onClose={() => setEvalTarget(null)}
          onSubmit={handleSubmitEvaluation}
        />
      )}

      {notesTarget && (
        <Modal onClose={() => setNotesTarget(null)} titleId="minutes-modal-title">
          <h3 id="minutes-modal-title" className="text-base font-bold text-monday-ink">Complete Meeting & Save Minutes</h3>
          <p className="text-xs text-monday-slate">{notesTarget.title}</p>
          <div>
            <label htmlFor="minutes-text" className="sr-only">Meeting minutes and action items</label>
            <textarea
              id="minutes-text"
              rows={4}
              value={minutesText}
              onChange={e => setMinutesText(e.target.value)}
              placeholder="Record key decisions, action items, or attendance summary..."
              className="input-monday"
            />
          </div>
          <div className="flex justify-end space-x-2">
            <button type="button" onClick={() => setNotesTarget(null)} className="btn-secondary !px-4 !py-1.5 !text-xs">Cancel</button>
            <button type="button" onClick={handleSaveMinutes} className="btn-primary !px-5 !py-1.5 !text-xs">
              Mark Completed & Save
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
