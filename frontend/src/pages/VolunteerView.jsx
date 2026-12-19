import React, { useState, useEffect, useCallback } from 'react';
import {
  Calendar, Clock, Award, Download, Trophy, ChevronRight, MapPin,
  ShieldCheck, Video, CheckCircle2, BellRing, MessageSquarePlus,
  XCircle, Building2, QrCode, FileBadge
} from 'lucide-react';
import api from '../services/api.js';
import InterviewsMeetingsPanel from './InterviewsMeetingsPanel.jsx';
import Modal from '../components/ui/Modal.jsx';
import StatusBanner from '../components/ui/StatusBanner.jsx';
import QrMatrix from '../components/ui/QrMatrix.jsx';
import { formatTime, getEventStatusClass } from '../utils/ui.js';

export default function VolunteerView({ currentUser }) {
  const [activeTab, setActiveTab] = useState('events');
  const [events, setEvents] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [passport, setPassport] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [supportRequests, setSupportRequests] = useState([]);
  const [feedback, setFeedback] = useState(null);

  const [showApplyModal, setShowApplyModal] = useState(false);
  const [selectedEventForApply, setSelectedEventForApply] = useState(null);
  const [applyForm, setApplyForm] = useState({ preferred_role_id: '', statement: '' });

  const [supportForm, setSupportForm] = useState({
    type: 'ASSISTANCE',
    event_id: '',
    rating: 5,
    subject: '',
    message: ''
  });

  const loadTabData = useCallback(() => {
    if (activeTab === 'interviews') return;
    if (activeTab === 'events') {
      Promise.all([
        api.getEvents(),
        api.getDepartments(),
        api.getVolunteerApplications()
      ])
        .then(([evtRes, deptRes, appRes]) => {
          if (evtRes.success) setEvents(evtRes.data);
          if (deptRes.success) setClubs(deptRes.data);
          if (appRes.success) setApplications(appRes.data);
        })
        .catch(err => setFeedback({ type: 'error', message: `Failed to load events: ${err.message}` }));
      return;
    }

    const loaders = {
      schedule: () => api.getVolunteerSchedule().then(r => r.success && setSchedule(r.data)),
      passport: () => api.getVolunteerPassport().then(r => r.success && setPassport(r.data)),
      leaderboard: () => api.getLeaderboard().then(r => r.success && setLeaderboard(r.data)),
      support: () => Promise.all([api.getSupportRequests(), api.getEvents()]).then(([supRes, evtRes]) => {
        if (supRes.success) setSupportRequests(supRes.data);
        if (evtRes.success) setEvents(evtRes.data);
      })
    };
    loaders[activeTab]?.().catch(err => setFeedback({ type: 'error', message: `Failed to load data: ${err.message}` }));
  }, [activeTab]);

  useEffect(() => {
    loadTabData();
  }, [loadTabData]);

  const handleApply = async (e) => {
    e.preventDefault();
    if (!applyForm.statement.trim()) {
      setFeedback({ type: 'error', message: 'Please enter a brief statement of interest.' });
      return;
    }
    try {
      const res = await api.applyToEvent(selectedEventForApply.id, applyForm);
      if (res.success) {
        setFeedback({ type: 'success', message: 'Application submitted! Skills extracted for shift matching.' });
        setShowApplyModal(false);
        setApplyForm({ preferred_role_id: '', statement: '' });
        loadTabData();
      }
    } catch (err) {
      setFeedback({ type: 'error', message: `Application failed: ${err.message}` });
    }
  };

  const handleCancelApplication = async (app) => {
    if (!window.confirm(`Cancel your registration for "${app.event?.title || 'this event'}"?`)) return;
    try {
      const res = await api.cancelApplication(app.id);
      if (res.success) {
        setFeedback({ type: 'info', message: 'Event registration cancelled.' });
        loadTabData();
      }
    } catch (err) {
      setFeedback({ type: 'error', message: `Cancellation failed: ${err.message}` });
    }
  };

  const handleSyncReminders = async () => {
    try {
      const res = await api.syncReminders();
      if (res.success) {
        const count = res.data?.created_count || 0;
        setFeedback({
          type: 'success',
          message: count > 0
            ? `Synced ${count} upcoming event/shift reminder(s) to your notification bell.`
            : 'All upcoming event reminders are already up to date in your notification bell.'
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', message: `Could not sync reminders: ${err.message}` });
    }
  };

  const handleQrSelfCheckIn = async (assignmentId, qrToken) => {
    try {
      const res = await api.qrCheckIn({ assignment_id: assignmentId, qr_token: qrToken });
      if (res.success) {
        setFeedback({ type: 'success', message: 'QR attendance check-in recorded!' });
        loadTabData();
      }
    } catch (err) {
      setFeedback({ type: 'error', message: `QR Check-In failed: ${err.message}` });
    }
  };

  const handleSupportSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await api.submitSupportRequest(supportForm);
      if (res.success) {
        setFeedback({
          type: 'success',
          message: supportForm.type === 'FEEDBACK'
            ? 'Thank you! Your event feedback has been recorded.'
            : 'Assistance request submitted to coordinators.'
        });
        setSupportForm({ type: 'ASSISTANCE', event_id: '', rating: 5, subject: '', message: '' });
        loadTabData();
      }
    } catch (err) {
      setFeedback({ type: 'error', message: `Submission failed: ${err.message}` });
    }
  };

  const activeApplicationByEvent = new Map(
    applications
      .filter(a => a.status !== 'CANCELLED' && a.status !== 'REJECTED')
      .map(a => [a.event_id, a])
  );

  return (
    <div className="space-y-8 animate-fade-up">
      <StatusBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="banner-editorial">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-5">
          <div>
            <span className="pill-camp bg-camp-orange text-white mb-2">
              <ShieldCheck className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
              LPU Student Volunteer Portal
            </span>
            <h1 className="text-2xl sm:text-[29px] font-semibold tracking-[-0.52px] text-camp-ink">{currentUser?.full_name}</h1>
            <p className="text-camp-slate text-sm mt-1">
              Registration No: <span className="font-mono font-semibold text-camp-ink">{currentUser?.profile?.reg_no || '12109845'}</span> • School of Computer Science & Engineering
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button type="button" onClick={handleSyncReminders} className="btn-secondary !px-3.5 !py-2 !text-xs">
              <BellRing className="w-3.5 h-3.5 text-camp-orange" aria-hidden="true" />
              <span>Sync Reminders</span>
            </button>
            <div className="bg-camp-fog px-5 py-3 rounded-xl text-center border border-camp-linen">
              <div className="text-2xl font-semibold text-camp-ink">{currentUser?.profile?.total_verified_hours ?? 24.0}</div>
              <div className="text-[11px] uppercase font-medium text-camp-slate">Verified Hours</div>
            </div>
            <div className="bg-camp-cream px-5 py-3 rounded-xl text-center">
              <div className="text-2xl font-semibold text-camp-ember">★ {currentUser?.profile?.average_rating ?? 4.8}</div>
              <div className="text-[11px] uppercase font-medium text-camp-ember">Rating</div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-camp-linen pb-4" role="tablist" aria-label="Student portal sections">
        {[
          { id: 'events', label: 'Events & Club Discovery', icon: Calendar },
          { id: 'schedule', label: 'My Shifts & QR Pass', icon: Clock },
          { id: 'interviews', label: 'Interviews & Meetings', icon: Video },
          { id: 'passport', label: 'Passport, DL Slips & Certificates', icon: Award },
          { id: 'leaderboard', label: 'Honor Roll', icon: Trophy },
          { id: 'support', label: 'Feedback & Assistance', icon: MessageSquarePlus }
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center space-x-2 px-4 py-2 rounded-full text-sm font-medium transition-all ${
              activeTab === id
                ? 'bg-camp-ink text-camp-inkText shadow-camp-chip'
                : 'bg-camp-paper text-camp-slate border border-camp-linen hover:bg-camp-fog hover:text-camp-ink'
            }`}
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {activeTab === 'events' && (
        <div className="space-y-8">
          <div className="space-y-5">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <h2 className="text-[22px] font-semibold tracking-[-0.37px] text-camp-ink">Open Volunteer Opportunities at LPU</h2>
              <span className="pill-camp bg-camp-cream text-camp-ember">{events.length} Events Available</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {events.map(event => {
                const existingApp = activeApplicationByEvent.get(event.id);
                return (
                  <div key={event.id} className="group card-camp card-interactive border border-camp-linen p-0 overflow-hidden flex flex-col justify-between">
                    {event.banner_url && (
                      <div className="relative aspect-[16/9] w-full overflow-hidden bg-camp-fog">
                        <img
                          src={event.banner_url}
                          alt={`${event.title} banner`}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                        <span className={`pill-camp absolute top-3 left-3 shadow-camp-chip ${getEventStatusClass(event.status)}`}>
                          {event.status.replace('_', ' ')}
                        </span>
                        <span className="pill-camp absolute bottom-3 right-3 bg-camp-paper/95 text-camp-ink shadow-camp-chip inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-camp-slate" aria-hidden="true" />
                          {new Date(event.start_date).toLocaleDateString()}
                        </span>
                      </div>
                    )}

                    <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                      <div className="space-y-2.5">
                        <h3 className="font-semibold text-camp-ink text-[18px] leading-snug">{event.title}</h3>
                        <p className="text-[15px] text-camp-slate line-clamp-2 leading-relaxed">{event.description}</p>
                        <div className="text-sm text-camp-graphite flex items-center space-x-2">
                          <MapPin className="w-4 h-4 text-camp-slate shrink-0" aria-hidden="true" />
                          <span className="truncate">{event.venue_name}</span>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-camp-linen flex justify-between items-center gap-2">
                        <span className="text-xs text-camp-slate font-medium">
                          Deadline: {new Date(event.registration_deadline).toLocaleDateString()}
                        </span>
                        {existingApp ? (
                          <button
                            type="button"
                            onClick={() => handleCancelApplication(existingApp)}
                            className="px-3.5 py-1.5 rounded-full bg-camp-alert/10 text-camp-alert hover:bg-camp-alert/20 font-medium text-xs inline-flex items-center gap-1.5 transition"
                          >
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Cancel ({existingApp.status})</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedEventForApply(event);
                              setShowApplyModal(true);
                            }}
                            className="btn-primary !px-4 !py-1.5 !text-xs group/btn"
                          >
                            <span>Apply Now</span>
                            <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover/btn:translate-x-0.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {applications.length > 0 && (
            <div className="card-camp border border-camp-linen space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-2 pb-3 border-b border-camp-linen">
                <h3 className="text-[18px] font-semibold text-camp-ink">My Event Registrations & Status</h3>
                <span className="pill-camp bg-camp-fog text-camp-slate">{applications.length} Total</span>
              </div>
              <div className="divide-y divide-camp-linen">
                {applications.map(app => (
                  <div key={app.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                    <div>
                      <div className="font-semibold text-camp-ink">{app.event?.title || app.event_id}</div>
                      <div className="text-xs text-camp-slate mt-0.5">
                        Applied {new Date(app.created_at).toLocaleDateString()} • "{app.statement}"
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className={`pill-camp ${
                        app.status === 'CONFIRMED' ? 'bg-camp-pulse text-white' :
                        app.status === 'CANCELLED' || app.status === 'REJECTED' ? 'bg-camp-alert/15 text-camp-alert' :
                        'bg-camp-cream text-camp-ember'
                      }`}>
                        {app.status}
                      </span>
                      {app.status !== 'CANCELLED' && app.status !== 'REJECTED' && (
                        <button
                          type="button"
                          onClick={() => handleCancelApplication(app)}
                          className="btn-secondary !px-3 !py-1 !text-xs text-camp-alert"
                        >
                          Cancel Registration
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {clubs.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <h3 className="text-[20px] font-semibold text-camp-ink flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-camp-orange" aria-hidden="true" />
                  <span>Discover Campus Clubs & Societies</span>
                </h3>
                <span className="pill-camp bg-camp-fog text-camp-slate">{clubs.length} Clubs Active</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {clubs.map(club => (
                  <div key={club.id} className="card-camp border border-camp-linen space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-base text-camp-ink truncate">{club.name}</span>
                      <span className="pill-camp font-mono bg-camp-fog text-camp-slate shrink-0">{club.code}</span>
                    </div>
                    <p className="text-xs text-camp-slate line-clamp-2">{club.description}</p>
                    <div className="pt-2 border-t border-camp-linen flex justify-between text-xs text-camp-slate">
                      <span>{club.events_count || 0} Events</span>
                      <span>{club.volunteers_count || 0} Volunteers</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'schedule' && (
        <div className="space-y-5">
          <div className="flex justify-between items-center">
            <h2 className="text-[22px] font-semibold tracking-[-0.37px] text-camp-ink">Confirmed Shifts & QR Attendance Pass</h2>
            <span className="pill-camp bg-camp-cream text-camp-ember">{schedule.length} Shift(s) Assigned</span>
          </div>

          <div className="space-y-5">
            {schedule.map(item => {
              const qrToken = `EVS|${item.assignment_id}|${currentUser?.profile?.reg_no || '12109845'}`;
              return (
                <div key={item.assignment_id} className="card-camp card-interactive border border-camp-linen space-y-5">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 pb-4 border-b border-camp-linen">
                    <div>
                      <span className="text-xs font-semibold text-camp-orange uppercase tracking-wider">{item.event?.title}</span>
                      <h3 className="font-semibold text-[20px] text-camp-ink mt-1">{item.shift?.title}</h3>
                      <div className="text-sm text-camp-slate mt-1.5 flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-4 h-4" aria-hidden="true" />
                          {item.shift?.location || 'Auditorium Gate 1'}
                        </span>
                        <span aria-hidden="true">•</span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-4 h-4" aria-hidden="true" />
                          {formatTime(item.shift?.start_time)}
                        </span>
                      </div>
                    </div>

                    <span className={`pill-camp self-start sm:self-auto ${
                      item.status === 'CHECKED_IN' ? 'bg-camp-pulse text-white' :
                      item.status === 'CHECKED_OUT' ? 'bg-camp-ink text-camp-inkText' : 'bg-camp-cream text-camp-ember'
                    }`}>
                      {item.status}
                    </span>
                  </div>

                  <div className="bg-camp-fog rounded-xl border border-camp-linen p-5 flex flex-col sm:flex-row justify-between items-center gap-4">
                    <div className="space-y-2 text-center sm:text-left">
                      <div className="text-xs text-camp-orange font-semibold uppercase tracking-wider">Scannable Duty Check-In Pass</div>
                      <div className="font-mono text-sm font-semibold tracking-wider text-camp-ink">
                        {qrToken}
                      </div>
                      <div className="text-xs text-camp-slate">
                        Show this QR pass to your coordinator on-site or tap Self QR Check-In upon arrival.
                      </div>
                      {item.status === 'CONFIRMED' && (
                        <button
                          type="button"
                          onClick={() => handleQrSelfCheckIn(item.assignment_id, qrToken)}
                          className="btn-primary !px-3.5 !py-1.5 !text-xs mt-1"
                        >
                          <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Self QR Check-In</span>
                        </button>
                      )}
                    </div>
                    <div className="p-2.5 bg-white rounded-xl border border-camp-linen shadow-camp-chip shrink-0">
                      <QrMatrix value={qrToken} size={88} />
                    </div>
                  </div>

                  <div className="text-[15px] text-camp-stone bg-camp-cream/50 p-3.5 rounded-lg">
                    <span className="font-semibold text-camp-ember">Allocation Basis: </span>
                    "{item.explanation}"
                  </div>
                </div>
              );
            })}

            {schedule.length === 0 && (
              <div className="card-camp border border-camp-linen text-center space-y-2 py-12">
                <Clock className="w-9 h-9 text-camp-ash mx-auto" aria-hidden="true" />
                <div className="text-base font-semibold text-camp-ink">No shifts assigned yet</div>
                <p className="text-sm text-camp-slate">Apply to upcoming campus events to get matched to event shifts.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'interviews' && <InterviewsMeetingsPanel currentUser={currentUser} />}

      {activeTab === 'passport' && (
        <div className="space-y-6">
          <div className="card-camp border border-camp-linen space-y-4">
            <h2 className="text-[20px] font-semibold text-camp-ink flex items-center space-x-2">
              <Award className="w-5 h-5 text-camp-orange" aria-hidden="true" />
              <span>Earned Performance & Punctuality Badges</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {(passport?.badges || []).map(b => (
                <div key={b.id} className="group p-5 rounded-xl bg-camp-cream/65 border border-camp-linen space-y-1.5 card-interactive">
                  <div className="font-semibold text-sm text-camp-ember flex items-center space-x-2">
                    <Award className="w-4 h-4 text-camp-orange transition-transform group-hover:scale-110" aria-hidden="true" />
                    <span>{b.name}</span>
                  </div>
                  <p className="text-camp-stone text-xs leading-relaxed">{b.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="card-camp border border-camp-linen space-y-5">
            <div className="pb-4 border-b border-camp-linen">
              <h2 className="text-[20px] font-semibold text-camp-ink">Verified Duty Leave Slips & Participation Certificates</h2>
              <p className="text-sm text-camp-slate">Download official SHA-256 DL verification slips or landscape participation certificates</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-camp-fog text-camp-slate font-medium border-b border-camp-linen text-xs uppercase tracking-[0.3px]">
                  <tr>
                    <th scope="col" className="py-3 px-3.5">Event Name</th>
                    <th scope="col" className="py-3 px-3.5">Assigned Shift</th>
                    <th scope="col" className="py-3 px-3.5">Verified Hours</th>
                    <th scope="col" className="py-3 px-3.5">Verification Hash (SHA-256)</th>
                    <th scope="col" className="py-3 px-3.5 text-right">Downloads</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-camp-linen">
                  {passport?.verified_duties?.map(d => (
                    <tr key={d.id} className="hover:bg-camp-fog/70 transition-colors">
                      <td className="py-3.5 px-3.5 font-medium text-camp-ink">{d.event_title}</td>
                      <td className="py-3.5 px-3.5 text-camp-slate">{d.shift_title}</td>
                      <td className="py-3.5 px-3.5 font-semibold text-camp-ink">{d.verified_hours} hrs</td>
                      <td className="py-3.5 px-3.5 font-mono text-xs text-camp-slate">
                        {d.verification_hash.substring(0, 16)}...
                      </td>
                      <td className="py-3.5 px-3.5 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-2">
                          <a
                            href={d.slip_pdf_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-secondary !px-3.5 !py-1.5 !text-xs"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>DL Slip</span>
                          </a>
                          <a
                            href={d.certificate_pdf_url || `/api/v1/duty/certificates/${d.id}/certificate.pdf`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-primary !px-3.5 !py-1.5 !text-xs"
                          >
                            <FileBadge className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Certificate PDF</span>
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'leaderboard' && (
        <div className="card-camp border border-camp-linen space-y-5">
          <div className="pb-4 border-b border-camp-linen">
            <h2 className="text-[20px] font-semibold text-camp-ink flex items-center space-x-2">
              <Trophy className="w-5 h-5 text-camp-orange" aria-hidden="true" />
              <span>LPU Volunteer Honor Roll</span>
            </h2>
            <p className="text-sm text-camp-slate">Recognizing university-wide service hours and operational excellence</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-camp-fog text-camp-slate font-medium border-b border-camp-linen text-xs uppercase tracking-[0.3px]">
                <tr>
                  <th scope="col" className="py-3 px-3.5">Rank</th>
                  <th scope="col" className="py-3 px-3.5">Student</th>
                  <th scope="col" className="py-3 px-3.5">LPU Reg No</th>
                  <th scope="col" className="py-3 px-3.5">Verified Hours</th>
                  <th scope="col" className="py-3 px-3.5">Rating</th>
                  <th scope="col" className="py-3 px-3.5">Badges</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-camp-linen">
                {leaderboard.map((v, idx) => (
                  <tr key={v.profile_id} className="hover:bg-camp-fog/70 transition-colors">
                    <td className="py-3.5 px-3.5 font-semibold text-camp-ink">#{idx + 1}</td>
                    <td className="py-3.5 px-3.5 font-medium text-camp-ink">{v.name}</td>
                    <td className="py-3.5 px-3.5 font-mono text-camp-slate">{v.reg_no}</td>
                    <td className="py-3.5 px-3.5 font-semibold text-camp-ink">{v.total_hours} hrs</td>
                    <td className="py-3.5 px-3.5 font-semibold text-camp-ember">★ {v.rating}</td>
                    <td className="py-3.5 px-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {v.badges?.map(b => (
                          <span key={b.id} className="pill-camp bg-camp-cream text-camp-ember">{b.name}</span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card-camp border border-camp-linen space-y-4">
            <div>
              <h2 className="text-[20px] font-semibold text-camp-ink">Submit Event Feedback or Assistance Request</h2>
              <p className="text-sm text-camp-slate">Share post-event feedback or request on-site coordinator help</p>
            </div>

            <form onSubmit={handleSupportSubmit} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="sup-type" className="font-medium text-camp-ink block mb-1">Request Type</label>
                  <select
                    id="sup-type"
                    value={supportForm.type}
                    onChange={e => setSupportForm({ ...supportForm, type: e.target.value })}
                    className="input-camp"
                  >
                    <option value="ASSISTANCE">Assistance / Help Ticket</option>
                    <option value="FEEDBACK">Event Feedback & Rating</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="sup-event" className="font-medium text-camp-ink block mb-1">Related Event (Optional)</label>
                  <select
                    id="sup-event"
                    value={supportForm.event_id}
                    onChange={e => setSupportForm({ ...supportForm, event_id: e.target.value })}
                    className="input-camp"
                  >
                    <option value="">General Campus Query</option>
                    {events.map(ev => (
                      <option key={ev.id} value={ev.id}>{ev.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              {supportForm.type === 'FEEDBACK' && (
                <div>
                  <label htmlFor="sup-rating" className="font-medium text-camp-ink block mb-1">Overall Event Rating (1–5)</label>
                  <select
                    id="sup-rating"
                    value={supportForm.rating}
                    onChange={e => setSupportForm({ ...supportForm, rating: Number(e.target.value) })}
                    className="input-camp"
                  >
                    {[5, 4, 3, 2, 1].map(n => (
                      <option key={n} value={n}>{n} Star{n > 1 ? 's' : ''}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="sup-subject" className="font-medium text-camp-ink block mb-1">Subject *</label>
                <input
                  id="sup-subject"
                  type="text"
                  required
                  placeholder="e.g., Shift reporting gate clarification / Duty Leave feedback"
                  value={supportForm.subject}
                  onChange={e => setSupportForm({ ...supportForm, subject: e.target.value })}
                  className="input-camp"
                />
              </div>

              <div>
                <label htmlFor="sup-msg" className="font-medium text-camp-ink block mb-1">Details *</label>
                <textarea
                  id="sup-msg"
                  rows={4}
                  required
                  placeholder="Describe your feedback or issue..."
                  value={supportForm.message}
                  onChange={e => setSupportForm({ ...supportForm, message: e.target.value })}
                  className="input-camp"
                />
              </div>

              <button type="submit" className="btn-primary">Submit Request</button>
            </form>
          </div>

          <div className="card-camp border border-camp-linen space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-camp-linen">
              <div>
                <h2 className="text-[20px] font-semibold text-camp-ink">My Support & Feedback History</h2>
                <p className="text-sm text-camp-slate">Track coordinator responses and resolutions</p>
              </div>
              <span className="pill-camp bg-camp-fog text-camp-slate">{supportRequests.length} Ticket(s)</span>
            </div>

            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {supportRequests.length === 0 ? (
                <p className="text-sm text-camp-ash text-center py-10">No feedback or assistance requests submitted yet.</p>
              ) : (
                supportRequests.map(req => (
                  <div key={req.id} className="p-4 rounded-xl bg-camp-fog/75 border border-camp-linen space-y-2 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-camp-ink">{req.subject}</span>
                      <span className={`pill-camp ${req.status === 'RESOLVED' ? 'bg-camp-pulse text-white' : 'bg-camp-cream text-camp-ember'}`}>
                        {req.status}
                      </span>
                    </div>
                    <div className="text-xs text-camp-slate">
                      {req.type}{req.rating ? ` • ${req.rating}/5 ★` : ''} • {req.event_title}
                    </div>
                    <p className="text-camp-ink text-xs leading-relaxed">{req.message}</p>
                    {req.admin_response && (
                      <div className="p-2.5 rounded-lg bg-camp-paper border border-camp-linen text-xs text-camp-ember">
                        <strong>Staff Response:</strong> {req.admin_response}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {showApplyModal && (
        <Modal onClose={() => setShowApplyModal(false)} titleId="apply-modal-title">
          <h3 id="apply-modal-title" className="text-xl font-semibold text-camp-ink">Apply for Volunteer Workforce</h3>
          <p className="text-sm text-camp-slate">Event: {selectedEventForApply?.title}</p>

          <form onSubmit={handleApply} className="space-y-4 text-sm">
            <div>
              <label htmlFor="apply-statement" className="font-medium text-camp-ink block mb-1.5">
                Statement of Interest & Experience
              </label>
              <textarea
                id="apply-statement"
                rows={4}
                required
                placeholder="Detail your relevant skills (e.g. stage audio, registration desk, VIP protocol, first aid)..."
                value={applyForm.statement}
                onChange={e => setApplyForm({ ...applyForm, statement: e.target.value })}
                className="input-camp"
              />
              <span className="text-xs text-camp-slate mt-1.5 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-camp-pulse" aria-hidden="true" />
                EventSphere automatically extracts normalized skills from this text for shift matching.
              </span>
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button type="button" onClick={() => setShowApplyModal(false)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Submit Application
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
