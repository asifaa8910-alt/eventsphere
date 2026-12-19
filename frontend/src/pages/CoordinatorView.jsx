import React, { useState, useEffect } from 'react';
import {
  Calendar, Users, Cpu, CheckCircle2, Clock, AlertTriangle,
  RefreshCw, Sparkles, Download, AlertCircle, Video, MapPin, Plus,
  Pencil, Trash2, QrCode, Megaphone, UserPlus, Wallet, MessageSquare
} from 'lucide-react';
import api from '../services/api.js';
import InterviewsMeetingsPanel from './InterviewsMeetingsPanel.jsx';
import Modal from '../components/ui/Modal.jsx';
import RubricModal from '../components/ui/RubricModal.jsx';
import StatusBanner from '../components/ui/StatusBanner.jsx';
import CreateEventModal from '../components/events/CreateEventModal.jsx';
import { formatTime, getEventStatusClass } from '../utils/ui.js';

export default function CoordinatorView({ currentUser }) {
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [activeTab, setActiveTab] = useState('matching');
  const [feedback, setFeedback] = useState(null);

  const [applications, setApplications] = useState([]);
  const [matchResults, setMatchResults] = useState(null);
  const [matchingLoading, setMatchingLoading] = useState(false);
  const [liveRoster, setLiveRoster] = useState(null);
  const [standbys, setStandbys] = useState([]);
  const [reallocShiftId, setReallocShiftId] = useState(null);
  const [aiPlan, setAiPlan] = useState(null);
  const [aiRisk, setAiRisk] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  const [showInterviewModal, setShowInterviewModal] = useState(false);
  const [activeAppForInterview, setActiveAppForInterview] = useState(null);
  const [interviewForm, setInterviewForm] = useState({ scheduled_at: '', duration_minutes: 15, location_or_link: 'Block 32 Cabin 4' });
  const [showEvalModal, setShowEvalModal] = useState(false);
  const [showCreateEventModal, setShowCreateEventModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [verifyTargetAsgId, setVerifyTargetAsgId] = useState(null);
  const [verifyHours, setVerifyHours] = useState('5.0');

  const [qrTokenInput, setQrTokenInput] = useState('');
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [roleForm, setRoleForm] = useState({ title: '', description: '', capacity: 5, priority: 'MEDIUM' });
  const [shiftTargetRoleId, setShiftTargetRoleId] = useState(null);
  const [shiftForm, setShiftForm] = useState({ title: '', reporting_location: 'Main Auditorium Foyer', start_time: '', end_time: '', capacity: 5, min_capacity: 1 });

  const [announcements, setAnnouncements] = useState([]);
  const [announcementForm, setAnnouncementForm] = useState({ title: '', message: '', audience: 'EVENT_PARTICIPANTS' });
  const [clubMembers, setClubMembers] = useState([]);
  const [memberForm, setMemberForm] = useState({ full_name: '', email: '', reg_no: '', member_role: 'Coordinator' });
  const [budgets, setBudgets] = useState([]);
  const [budgetForm, setBudgetForm] = useState({ title: '', category: 'LOGISTICS', amount: '', resources: '', justification: '' });
  const [supportRequests, setSupportRequests] = useState([]);
  const [replyDrafts, setReplyDrafts] = useState({});

  useEffect(() => {
    api.getEvents()
      .then(res => {
        if (res.success && res.data.length > 0) {
          setEvents(res.data);
          setSelectedEventId(res.data[0].id);
        }
      })
      .catch(err => setFeedback({ type: 'error', message: `Failed to load events: ${err.message}` }));
  }, []);

  useEffect(() => {
    if (!selectedEventId) return;
    if (selectedEvent && selectedEvent.id !== selectedEventId) {
      setMatchResults(null);
      setAiPlan(null);
      setStandbys([]);
      setReallocShiftId(null);
    }
    loadEventDetails(selectedEventId);
  }, [selectedEventId, activeTab]);

  const refreshLiveRoster = async (eventId = selectedEventId) => {
    const liveRes = await api.getLiveRoster(eventId);
    if (liveRes.success) setLiveRoster(liveRes.data);
  };

  const loadEventDetails = async (eventId, forceEvent = false) => {
    try {
      if (forceEvent || selectedEvent?.id !== eventId) {
        const res = await api.getEvent(eventId);
        if (res.success) setSelectedEvent(res.data);
      }

      if (activeTab === 'recruitment') {
        const appRes = await api.getApplications(eventId);
        if (appRes.success) setApplications(appRes.data);
      } else if (activeTab === 'operations') {
        await refreshLiveRoster(eventId);
      } else if (activeTab === 'ai') {
        const riskRes = await api.getRiskAnalysis(eventId);
        if (riskRes.success) setAiRisk(riskRes.data);
      } else if (activeTab === 'club') {
        const deptId = selectedEvent?.department_id || currentUser?.department_id || 'dept-scse';
        const [annRes, memRes, bdgRes, supRes] = await Promise.all([
          api.getAnnouncements(eventId),
          api.getClubMembers(deptId),
          api.getBudgets(),
          api.getSupportRequests()
        ]);
        if (annRes.success) setAnnouncements(annRes.data);
        if (memRes.success) setClubMembers(memRes.data);
        if (bdgRes.success) setBudgets(bdgRes.data);
        if (supRes.success) setSupportRequests(supRes.data);
      }
    } catch (err) {
      setFeedback({ type: 'error', message: `Failed to load event details: ${err.message}` });
    }
  };

  const handleRunMatcher = async () => {
    setMatchingLoading(true);
    try {
      const res = await api.generateMatches(selectedEventId);
      if (res.success) {
        setMatchResults(res.data);
        setFeedback({ type: 'success', message: `Generated ${res.data.assignments?.length || 0} explainable shift recommendations.` });
      }
    } catch (err) {
      setFeedback({ type: 'error', message: `Matching solver error: ${err.message}` });
    } finally {
      setMatchingLoading(false);
    }
  };

  const handleConfirmMatches = async () => {
    try {
      const res = await api.confirmMatches(selectedEventId);
      if (res.success) {
        setFeedback({ type: 'success', message: `Finalized and dispatched ${res.data.confirmed_count} shift assignments.` });
        loadEventDetails(selectedEventId, true);
      }
    } catch (err) {
      setFeedback({ type: 'error', message: `Confirmation failed: ${err.message}` });
    }
  };

  const handleCheckIn = async (assignmentId) => {
    try {
      await api.checkInVolunteer(assignmentId);
      await refreshLiveRoster();
    } catch (err) {
      setFeedback({ type: 'error', message: `Check-in error: ${err.message}` });
    }
  };

  const handleCheckOut = async (assignmentId) => {
    try {
      await api.checkOutVolunteer(assignmentId);
      await refreshLiveRoster();
    } catch (err) {
      setFeedback({ type: 'error', message: `Check-out error: ${err.message}` });
    }
  };

  const handleMarkNoShow = async (assignmentId, shiftId) => {
    if (!window.confirm('Mark volunteer as NO-SHOW and search immediate standby replacements?')) return;
    try {
      await api.markNoShow(assignmentId);
      const standbysRes = await api.getReallocationStandbys(shiftId);
      if (standbysRes.success) {
        setStandbys(standbysRes.data);
        setReallocShiftId(shiftId);
      }
      await refreshLiveRoster();
    } catch (err) {
      setFeedback({ type: 'error', message: `No-show marking error: ${err.message}` });
    }
  };

  const handleCommitReallocation = async (volunteerId) => {
    try {
      await api.commitReallocation(reallocShiftId, {
        replacement_volunteer_profile_id: volunteerId,
        reason: 'Immediate live operations replacement for no-show'
      });
      setFeedback({ type: 'success', message: 'Volunteer reallocated and dispatched to shift.' });
      setStandbys([]);
      setReallocShiftId(null);
      await refreshLiveRoster();
    } catch (err) {
      setFeedback({ type: 'error', message: `Reallocation error: ${err.message}` });
    }
  };

  const handleVerifyDutySubmit = async (e) => {
    e.preventDefault();
    const hours = parseFloat(verifyHours);
    if (!Number.isFinite(hours) || hours <= 0) {
      setFeedback({ type: 'error', message: 'Please enter a valid positive number of duty hours.' });
      return;
    }
    try {
      const res = await api.verifyDuty(verifyTargetAsgId, hours, 'Verified by coordinator');
      if (res.success) {
        setFeedback({ type: 'success', message: `Duty verified. SHA-256 hash: ${res.data.verification_hash.substring(0, 16)}...` });
        setVerifyTargetAsgId(null);
        await refreshLiveRoster();
      }
    } catch (err) {
      setFeedback({ type: 'error', message: `Verification failed: ${err.message}` });
    }
  };

  const handleRunAIPlanner = async () => {
    setAiLoading(true);
    try {
      const res = await api.planEventAI(selectedEvent?.title || 'LPU Youth Fest', 'Cultural & Technical Fest', 1500);
      if (res.success) setAiPlan(res.data);
    } catch (err) {
      setFeedback({ type: 'error', message: `Planner error: ${err.message}` });
    } finally {
      setAiLoading(false);
    }
  };

  const handleDeleteSelectedEvent = async () => {
    if (!selectedEventId) return;
    if (!window.confirm(`Delete event "${selectedEvent?.title}" and all its roles, shifts, and applications?`)) return;
    try {
      await api.deleteEvent(selectedEventId);
      const remaining = events.filter(e => e.id !== selectedEventId);
      setEvents(remaining);
      setSelectedEventId(remaining[0]?.id || '');
      if (remaining.length === 0) setSelectedEvent(null);
      setFeedback({ type: 'info', message: `Deleted event "${selectedEvent?.title}".` });
    } catch (err) {
      setFeedback({ type: 'error', message: `Delete failed: ${err.message}` });
    }
  };

  const handleQrTokenCheckIn = async (e) => {
    e.preventDefault();
    if (!qrTokenInput.trim()) return;
    try {
      const res = await api.qrCheckIn({ qr_token: qrTokenInput.trim(), event_id: selectedEventId });
      if (res.success) {
        setFeedback({ type: 'success', message: `QR Check-In confirmed for ${res.data.volunteer_name} (${res.data.reg_no || 'Verified'}).` });
        setQrTokenInput('');
        await refreshLiveRoster();
      }
    } catch (err) {
      setFeedback({ type: 'error', message: `QR Check-In failed: ${err.message}` });
    }
  };

  const handleAdjustRoleCapacity = async (role, delta) => {
    const nextCap = Math.max(1, (role.capacity || 1) + delta);
    try {
      await api.updateRole(role.id, { capacity: nextCap });
      await loadEventDetails(selectedEventId, true);
    } catch (err) {
      setFeedback({ type: 'error', message: `Failed to update role capacity: ${err.message}` });
    }
  };

  const handleAdjustShiftCapacity = async (shift, delta) => {
    const nextCap = Math.max(1, (shift.capacity || 1) + delta);
    try {
      await api.updateShift(shift.id, { capacity: nextCap });
      await loadEventDetails(selectedEventId, true);
    } catch (err) {
      setFeedback({ type: 'error', message: `Failed to update shift capacity: ${err.message}` });
    }
  };

  return (
    <div className="space-y-8 animate-fade-up">
      <StatusBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="card-camp border border-camp-linen space-y-5">
        <div className="flex flex-col gap-5">
          <div className="min-w-0 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="min-w-0">
              <span className="pill-camp bg-camp-orange text-white mb-2">
                <Calendar className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                Event Operations Console
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <label htmlFor="coordinator-event-select" className="sr-only">Select active event</label>
                <select
                  id="coordinator-event-select"
                  value={selectedEventId}
                  onChange={(e) => setSelectedEventId(e.target.value)}
                  className="font-semibold text-2xl sm:text-[29px] tracking-[-0.52px] text-camp-ink bg-transparent focus:outline-none cursor-pointer pr-6 hover:text-camp-orange transition max-w-full"
                >
                  {events.map(e => (
                    <option key={e.id} value={e.id}>{e.title}</option>
                  ))}
                </select>
                <span className={`pill-camp ${getEventStatusClass(selectedEvent?.status)}`}>
                  {selectedEvent?.status?.replace('_', ' ')}
                </span>
              </div>
              <p className="text-sm text-camp-slate mt-2 flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                  {selectedEvent?.venue_name}
                </span>
                <span aria-hidden="true">•</span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" aria-hidden="true" />
                  {selectedEvent?.start_date && new Date(selectedEvent.start_date).toLocaleDateString()}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
              {selectedEvent && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingEvent(selectedEvent);
                      setShowCreateEventModal(true);
                    }}
                    className="btn-secondary !px-3.5 !py-2 !text-xs"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit Event</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteSelectedEvent}
                    className="px-3.5 py-2 rounded-full bg-camp-alert/10 text-camp-alert hover:bg-camp-alert/20 font-medium text-xs inline-flex items-center gap-1.5 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setEditingEvent(null);
                  setShowCreateEventModal(true);
                }}
                className="btn-primary !px-4 !py-2 !text-xs"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Create Event</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 p-2 bg-camp-fog rounded-xl" role="tablist" aria-label="Coordinator tools">
            {[
              { id: 'matching', label: '1. Intelligent Matcher', icon: Cpu },
              { id: 'operations', label: '2. Live Operations', icon: Clock },
              { id: 'recruitment', label: '3. Applicant Screening', icon: Users },
              { id: 'structure', label: '4. Roles & Shifts', icon: Calendar },
              { id: 'ai', label: '5. Workforce Planner & Risk', icon: Sparkles },
              { id: 'meetings', label: '6. Interviews & Meetings', icon: Video },
              { id: 'club', label: '7. Club, Announcements & Budgets', icon: Megaphone }
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                onClick={() => setActiveTab(id)}
                className={`flex items-center space-x-2 whitespace-nowrap px-4 py-2 rounded-full text-sm font-medium transition-all ${
                  activeTab === id
                    ? 'bg-camp-ink text-camp-inkText shadow-camp-chip'
                    : 'text-camp-slate hover:text-camp-ink hover:bg-camp-paper'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* TAB 1: INTELLIGENT MATCHING */}
      {activeTab === 'matching' && (
        <div className="space-y-6">
          <div className="banner-editorial flex flex-col md:flex-row justify-between items-start md:items-center gap-5">
            <div>
              <span className="pill-camp bg-camp-cream text-camp-ember mb-2">
                <Cpu className="w-3.5 h-3.5 mr-1 text-camp-orange" aria-hidden="true" />
                Multi-Constraint Optimization Engine
              </span>
              <h2 className="text-2xl sm:text-[26px] font-semibold tracking-[-0.37px] text-camp-ink">
                Automated, Explainable Workforce Allocation
              </h2>
              <p className="text-camp-slate text-[15px] mt-1.5 max-w-2xl">
                Solves hard availability and mandatory skill constraints while explicitly optimizing for workload fairness and candidate competency.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleRunMatcher}
                disabled={matchingLoading}
                className="btn-primary"
              >
                <RefreshCw className={`w-4 h-4 ${matchingLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{matchingLoading ? 'Solving via CP-SAT...' : 'Run Optimization Solver'}</span>
              </button>

              <button
                type="button"
                onClick={handleConfirmMatches}
                className="inline-flex items-center space-x-2 whitespace-nowrap rounded-full bg-camp-pulse hover:opacity-90 text-white font-medium text-sm px-5 py-2.5 transition-all hover:-translate-y-0.5 active:scale-[0.98]"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Confirm & Lock Rosters</span>
              </button>
            </div>
          </div>

          {matchResults && (
            <div className="bg-camp-cream/65 border border-camp-linen text-camp-ink p-4 rounded-xl text-sm flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center space-x-3">
                <span className="font-semibold text-camp-ember">ENGINE:</span>
                <span className="font-medium">{matchResults.source}</span>
                <span className="text-camp-ash" aria-hidden="true">|</span>
                <span className="font-semibold text-camp-ink">STATUS:</span>
                <span className="pill-camp bg-camp-pulse text-white font-mono">{matchResults.status}</span>
              </div>
              <div>
                Total Assignments Generated: <span className="font-semibold">{matchResults.assignments?.length || 0}</span>
              </div>
            </div>
          )}

          <div className="space-y-4">
            <h3 className="font-semibold text-[20px] text-camp-ink flex items-center space-x-2">
              <span>Proposed Match Rosters</span>
              <span className="text-sm text-camp-slate font-normal">(with deterministic explainability cards)</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {(matchResults?.assignments || []).map((asg, idx) => {
                const bd = asg.score_breakdown || {};
                const pct = Math.round((asg.score || 0.7) * 100);
                return (
                  <div key={idx} className="card-camp card-interactive border border-camp-linen space-y-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-base font-semibold text-camp-ink">{asg.volunteer_name}</div>
                        <div className="text-xs font-mono text-camp-slate">Reg No: {asg.reg_no || '12109845'}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-semibold text-camp-orange">{pct}%</div>
                        <div className="text-[11px] text-camp-slate font-medium uppercase">Composite Fit</div>
                      </div>
                    </div>

                    <div className="bg-camp-fog p-3 rounded-lg text-sm">
                      <div className="text-[11px] font-medium text-camp-slate uppercase">Assigned Shift</div>
                      <div className="font-semibold text-camp-ink">{asg.shift_title}</div>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between text-camp-slate">
                        <span>Skill Proficiency Fit:</span>
                        <span className="font-semibold text-camp-ink">{Math.round((bd.skill_fit || 0.8) * 100)}%</span>
                      </div>
                      <div className="flex justify-between text-camp-slate">
                        <span>Availability Match:</span>
                        <span className="font-semibold text-camp-pulse">100% (No Conflict)</span>
                      </div>
                      <div className="flex justify-between text-camp-slate">
                        <span>Workload Fairness Penalty:</span>
                        <span className="font-semibold text-camp-ember">-{Math.round((bd.fairness_penalty || 0.1) * 100)}%</span>
                      </div>
                      <div className="flex justify-between text-camp-slate">
                        <span>Prior Experience Weight:</span>
                        <span className="font-semibold text-camp-ink">+{Math.round((bd.experience_score || 0.5) * 100)}%</span>
                      </div>
                    </div>

                    <div className="p-3 bg-camp-cream/55 rounded-lg text-xs text-camp-ember italic leading-relaxed">
                      "{asg.explanation}"
                    </div>
                  </div>
                );
              })}
            </div>

            {(!matchResults || matchResults.assignments?.length === 0) && (
              <div className="card-camp border border-camp-linen text-center space-y-3 py-12">
                <Cpu className="w-8 h-8 text-camp-ash mx-auto" aria-hidden="true" />
                <div className="text-base font-semibold text-camp-ink">No proposed assignments in review</div>
                <p className="text-sm text-camp-slate max-w-sm mx-auto">
                  Click "Run Optimization Solver" above to execute constraint programming across applicant pool.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: LIVE OPERATIONS */}
      {activeTab === 'operations' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            <div className="card-camp border border-camp-linen card-interactive">
              <span className="text-xs font-medium text-camp-slate uppercase">Target Capacity</span>
              <div className="text-3xl font-semibold text-camp-ink mt-1.5">{liveRoster?.metrics?.total_capacity_target || 5}</div>
              <span className="text-xs text-camp-slate">Total roster slots</span>
            </div>
            <div className="card-camp border border-camp-linen card-interactive">
              <span className="text-xs font-medium text-camp-slate uppercase">Checked In Live</span>
              <div className="text-3xl font-semibold text-camp-pulse mt-1.5">{liveRoster?.metrics?.checked_in_count || 0}</div>
              <span className="text-xs text-camp-slate">Volunteers present on-site</span>
            </div>
            <div className="card-camp border border-camp-linen card-interactive">
              <span className="text-xs font-medium text-camp-slate uppercase">No-Shows Detected</span>
              <div className="text-3xl font-semibold text-camp-alert mt-1.5">{liveRoster?.metrics?.no_show_count || 0}</div>
              <span className="text-xs text-camp-slate">Shortage backfilled</span>
            </div>
            <div className="card-camp border border-camp-linen card-interactive">
              <span className="text-xs font-medium text-camp-slate uppercase">Fulfillment</span>
              <div className="text-3xl font-semibold text-camp-orange mt-1.5">
                {Math.round((liveRoster?.metrics?.completion_ratio || 0) * 100)}%
              </div>
              <span className="text-xs text-camp-slate">Live operational staffing</span>
            </div>
          </div>

          {standbys.length > 0 && (
            <div className="bg-camp-cream/75 border border-camp-orange/30 rounded-xl p-6 space-y-3 shadow-camp-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-camp-ember font-semibold text-sm">
                  <AlertCircle className="w-5 h-5 text-camp-orange" aria-hidden="true" />
                  <span>Immediate Standby Reallocation Queue</span>
                </div>
                <button type="button" onClick={() => setStandbys([])} className="text-xs font-semibold text-camp-ember hover:underline">
                  Dismiss
                </button>
              </div>
              <p className="text-sm text-camp-stone">
                Top eligible alternatives identified based on availability on campus, required skills, and fairness scores:
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {standbys.map((sb, idx) => (
                  <div key={idx} className="bg-camp-paper p-4 rounded-xl border border-camp-linen space-y-2.5 shadow-camp-chip">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-semibold text-sm text-camp-ink">{sb.volunteer_name}</div>
                        <div className="text-xs text-camp-slate">Reg: {sb.reg_no} • {sb.phone}</div>
                      </div>
                      <span className="pill-camp bg-camp-pulse text-white">{Math.round(sb.score * 100)}% Fit</span>
                    </div>
                    <div className="text-xs text-camp-slate italic">"{sb.explanation}"</div>
                    <button type="button" onClick={() => handleCommitReallocation(sb.volunteer_id)} className="btn-primary w-full !py-2 !text-xs">
                      Dispatch & Reassign Shift
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-3">
              <h3 className="text-[20px] font-semibold text-camp-ink">Live Shift Rosters & QR Attendance</h3>
              <button
                type="button"
                onClick={() => api.downloadDutyLeaveCsv(selectedEventId).catch(err => setFeedback({ type: 'error', message: err.message }))}
                className="btn-secondary !px-4 !py-1.5 !text-xs"
              >
                <Download className="w-3.5 h-3.5 text-camp-orange" aria-hidden="true" />
                <span>Export LPU DL Manifest (CSV)</span>
              </button>
            </div>

            <form onSubmit={handleQrTokenCheckIn} className="card-camp border border-camp-linen flex flex-col sm:flex-row items-stretch sm:items-center gap-3 !py-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-camp-ink shrink-0">
                <QrCode className="w-4 h-4 text-camp-orange" aria-hidden="true" />
                <span>QR / Pass Check-In:</span>
              </div>
              <input
                type="text"
                aria-label="Scan or enter volunteer QR token"
                placeholder="Scan or enter token (e.g., EVS|asg-1|12109845 or LPU-12109845)"
                value={qrTokenInput}
                onChange={e => setQrTokenInput(e.target.value)}
                className="input-camp flex-1"
              />
              <button type="submit" className="btn-primary !px-4 !py-2 !text-xs shrink-0">
                Verify & Check In
              </button>
            </form>

            <div className="space-y-4">
              {liveRoster?.shifts?.map(shift => (
                <div key={shift.id} className="card-camp border border-camp-linen space-y-3">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 pb-3 border-b border-camp-linen">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-base text-camp-ink">{shift.title}</span>
                        <span className="pill-camp bg-camp-cream text-camp-ember">{shift.role_title}</span>
                      </div>
                      <div className="text-xs text-camp-slate mt-1 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                          {shift.reporting_location}
                        </span>
                        <span aria-hidden="true">•</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          {formatTime(shift.start_time)} - {formatTime(shift.end_time)}
                        </span>
                      </div>
                    </div>
                    <div className="text-xs font-semibold text-camp-slate">
                      Capacity: <span className="text-camp-orange">{shift.assigned_count} / {shift.capacity}</span>
                    </div>
                  </div>

                  <div className="divide-y divide-camp-linen">
                    {shift.assignments?.map(asg => (
                      <div key={asg.id} className="py-3 flex flex-col sm:flex-row justify-between sm:items-center gap-2 text-sm">
                        <div>
                          <div className="font-semibold text-camp-ink flex flex-wrap items-center gap-2">
                            <span>{asg.volunteer_name}</span>
                            <span className="font-mono text-xs text-camp-slate font-normal">({asg.reg_no})</span>
                            <span className={`pill-camp ${
                              asg.status === 'CHECKED_IN' ? 'bg-camp-pulse text-white' :
                              asg.status === 'CHECKED_OUT' ? 'bg-camp-ink text-camp-inkText' :
                              asg.status === 'NO_SHOW' ? 'bg-camp-alert text-white' : 'bg-camp-fog text-camp-ink'
                            }`}>
                              {asg.status}
                            </span>
                          </div>
                          <div className="text-camp-slate text-xs mt-0.5">{asg.phone}</div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {asg.status !== 'CHECKED_IN' && asg.status !== 'CHECKED_OUT' && (
                            <button type="button" onClick={() => handleCheckIn(asg.id)} className="btn-primary !px-3.5 !py-1.5 !text-xs">
                              Check In
                            </button>
                          )}
                          {asg.status === 'CHECKED_IN' && (
                            <button type="button" onClick={() => handleCheckOut(asg.id)} className="px-3.5 py-1.5 rounded-full bg-camp-pulse text-white font-medium text-xs transition hover:opacity-90">
                              Check Out
                            </button>
                          )}
                          {asg.status !== 'NO_SHOW' && asg.status !== 'CHECKED_OUT' && (
                            <button
                              type="button"
                              onClick={() => handleMarkNoShow(asg.id, shift.id)}
                              className="px-3.5 py-1.5 rounded-full bg-camp-alert/15 text-camp-alert hover:bg-camp-alert/25 font-medium text-xs transition"
                            >
                              Mark No-Show
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setVerifyTargetAsgId(asg.id);
                              setVerifyHours('5.0');
                            }}
                            className="btn-secondary !px-3.5 !py-1.5 !text-xs"
                          >
                            Verify Duty
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: APPLICANT SCREENING */}
      {activeTab === 'recruitment' && (
        <div className="space-y-5">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <div>
              <h3 className="text-[20px] font-semibold text-camp-ink">Volunteer Recruitment & Waitlist Pipeline</h3>
              <p className="text-sm text-camp-slate">Approve, waitlist, reject, schedule interviews, and record rubric evaluations</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="pill-camp bg-camp-fog text-camp-slate font-semibold">
                {applications.filter(a => a.status === 'WAITLISTED').length} Waitlisted
              </span>
              <span className="pill-camp bg-camp-cream text-camp-ember font-semibold">{applications.length} Candidates Applied</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {applications.map(app => (
              <div key={app.id} className="card-camp card-interactive border border-camp-linen space-y-3.5">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-semibold text-camp-ink text-base">{app.volunteer?.name}</h4>
                    <div className="text-xs text-camp-slate font-mono">Reg No: {app.volunteer?.reg_no} • Year {app.volunteer?.year}</div>
                  </div>
                  <span className={`pill-camp ${
                    app.status === 'CONFIRMED' || app.status === 'OFFERED' ? 'bg-camp-pulse text-white' :
                    app.status === 'REJECTED' || app.status === 'CANCELLED' ? 'bg-camp-alert/15 text-camp-alert' :
                    app.status === 'WAITLISTED' ? 'bg-camp-fog text-camp-ink' :
                    app.status === 'INTERVIEW_SCHEDULED' ? 'bg-camp-orange text-white' : 'bg-camp-cream text-camp-ember'
                  }`}>
                    {app.status}
                  </span>
                </div>

                <div className="text-sm text-camp-ink bg-camp-fog p-3.5 rounded-lg">
                  <div className="text-[11px] font-medium text-camp-slate uppercase mb-1">Applicant Statement</div>
                  "{app.statement || 'Eager to volunteer for this event.'}"
                </div>

                {app.ai_extracted_skills?.length > 0 && (
                  <div>
                    <div className="text-[11px] font-medium text-camp-slate uppercase mb-1 flex items-center space-x-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-camp-pulse" aria-hidden="true" />
                      <span>Extracted Skills</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {app.ai_extracted_skills.map((sk, idx) => (
                        <span key={idx} className="pill-camp bg-camp-cream text-camp-ember">{sk}</span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-camp-linen flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveAppForInterview(app);
                      setShowInterviewModal(true);
                    }}
                    className="btn-secondary !px-3.5 !py-1.5 !text-xs"
                  >
                    Schedule Interview
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveAppForInterview(app);
                      setShowEvalModal(true);
                    }}
                    className="btn-secondary !px-3.5 !py-1.5 !text-xs"
                  >
                    Record Rubric Score
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      await api.updateApplicationStatus(app.id, 'CONFIRMED');
                      setFeedback({ type: 'success', message: `Approved ${app.volunteer?.name}.` });
                      loadEventDetails(selectedEventId);
                    }}
                    className="btn-primary !px-3.5 !py-1.5 !text-xs"
                  >
                    Approve
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      await api.updateApplicationStatus(app.id, 'WAITLISTED');
                      setFeedback({ type: 'info', message: `Moved ${app.volunteer?.name} to waitlist.` });
                      loadEventDetails(selectedEventId);
                    }}
                    className="btn-secondary !px-3.5 !py-1.5 !text-xs"
                  >
                    Waitlist
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      await api.updateApplicationStatus(app.id, 'REJECTED');
                      setFeedback({ type: 'info', message: `Rejected ${app.volunteer?.name}.` });
                      loadEventDetails(selectedEventId);
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-camp-alert/10 text-camp-alert hover:bg-camp-alert/20 font-medium text-xs transition"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: ROLES & SHIFTS */}
      {activeTab === 'structure' && (
        <div className="space-y-5">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <div>
              <h3 className="text-[20px] font-semibold text-camp-ink">Event Roles, Shift Architectures & Capacity</h3>
              <p className="text-sm text-camp-slate">Add roles, create shifts, and adjust staffing capacity quotas</p>
            </div>
            <button type="button" onClick={() => setShowRoleModal(true)} className="btn-primary !px-4 !py-2 !text-xs">
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Role</span>
            </button>
          </div>

          <div className="space-y-4">
            {selectedEvent?.roles?.map(role => (
              <div key={role.id} className="card-camp border border-camp-linen space-y-3.5">
                <div className="flex flex-wrap justify-between items-start gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-semibold text-camp-ink text-[18px]">{role.title}</h4>
                      <span className={`pill-camp uppercase ${
                        role.priority === 'CRITICAL' ? 'bg-camp-alert text-white' :
                        role.priority === 'HIGH' ? 'bg-camp-orange text-white' : 'bg-camp-fog text-camp-slate'
                      }`}>
                        Priority: {role.priority}
                      </span>
                    </div>
                    <p className="text-sm text-camp-slate mt-1">{role.description}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-semibold text-camp-slate">Capacity:</span>
                    <button
                      type="button"
                      onClick={() => handleAdjustRoleCapacity(role, -1)}
                      className="btn-secondary !px-2.5 !py-1 !text-xs"
                      aria-label={`Decrease capacity for ${role.title}`}
                    >
                      −
                    </button>
                    <span className="text-sm font-semibold text-camp-orange min-w-[3.5rem] text-center">{role.capacity} Slots</span>
                    <button
                      type="button"
                      onClick={() => handleAdjustRoleCapacity(role, 1)}
                      className="btn-secondary !px-2.5 !py-1 !text-xs"
                      aria-label={`Increase capacity for ${role.title}`}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => setShiftTargetRoleId(role.id)}
                      className="btn-secondary !px-3 !py-1 !text-xs ml-2"
                    >
                      <Plus className="w-3 h-3" aria-hidden="true" />
                      <span>Add Shift</span>
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-medium text-camp-slate uppercase mb-1.5">Required Skills</div>
                  <div className="flex flex-wrap gap-1.5">
                    {role.required_skills?.map(rs => (
                      <span key={rs.id} className="pill-camp bg-camp-cream text-camp-ember">
                        {rs.skill?.name || 'Skill'} (Min Prof: {rs.min_proficiency}/5) {rs.is_mandatory && '• Mandatory'}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-camp-linen">
                  <div className="text-[11px] font-medium text-camp-slate uppercase mb-2">Rostered Shifts</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {role.shifts?.map(s => (
                      <div key={s.id} className="p-3.5 rounded-lg bg-camp-fog text-sm flex items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-camp-ink">{s.title}</div>
                          <div className="text-camp-slate text-xs mt-0.5">
                            {formatTime(s.start_time)} - {formatTime(s.end_time)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button type="button" onClick={() => handleAdjustShiftCapacity(s, -1)} className="btn-secondary !px-2 !py-0.5 !text-xs">−</button>
                          <span className="text-xs font-semibold text-camp-ink min-w-[2.5rem] text-center">{s.capacity} cap</span>
                          <button type="button" onClick={() => handleAdjustShiftCapacity(s, 1)} className="btn-secondary !px-2 !py-0.5 !text-xs">+</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}

            {(!selectedEvent?.roles || selectedEvent.roles.length === 0) && (
              <div className="card-camp border border-camp-linen text-center py-10 space-y-2">
                <p className="text-sm text-camp-slate">No roles configured for this event yet. Click "Add Role" to define staffing needs.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: WORKFORCE PLANNER & RISK */}
      {activeTab === 'ai' && (
        <div className="space-y-6">
          <div className="card-camp border border-camp-linen space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-camp-linen">
              <div className="flex items-center space-x-2">
                <AlertTriangle className="w-5 h-5 text-camp-orange" aria-hidden="true" />
                <h3 className="font-semibold text-[18px] text-camp-ink">Workforce Risk Radar (Predictive Deficit Model)</h3>
              </div>
              <span className={`pill-camp ${
                aiRisk?.level === 'HIGH' ? 'bg-camp-alert text-white' :
                aiRisk?.level === 'MEDIUM' ? 'bg-camp-orange text-white' : 'bg-camp-pulse text-white'
              }`}>
                Risk Level: {aiRisk?.level || 'LOW'} ({Math.round((aiRisk?.risk_score || 0.15) * 100)}%)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <span className="font-semibold text-camp-ink">Risk Assessment Factors:</span>
                <ul className="list-disc list-inside mt-1.5 space-y-1 text-camp-slate">
                  {aiRisk?.reasons?.map((r, idx) => <li key={idx}>{r}</li>)}
                </ul>
              </div>
              <div className="bg-camp-fog p-4 rounded-xl">
                <span className="font-semibold text-camp-ink">Mitigation Strategy:</span>
                <p className="text-camp-slate mt-1">
                  Ensure standby candidate buffer is active for high-priority audio and registration shifts to prevent single-point-of-failure bottlenecks.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 bg-camp-fog rounded-xl border border-camp-linen p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <span className="pill-camp bg-camp-orange text-white">Workforce Planner</span>
                <h3 className="text-[22px] font-semibold tracking-[-0.37px] text-camp-ink">Generate Recommended Structure</h3>
                <p className="text-sm text-camp-slate">
                  Synthesize role capacities, priority levels, and shift templates tailored to your event attendance scale.
                </p>
              </div>

              <button
                type="button"
                onClick={handleRunAIPlanner}
                disabled={aiLoading}
                className="btn-primary w-full sm:w-auto"
              >
                <RefreshCw className={`w-4 h-4 ${aiLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{aiLoading ? 'Synthesizing...' : 'Generate Recommended Structure'}</span>
              </button>
            </div>

            <div className="lg:col-span-7 card-camp border border-camp-linen space-y-3">
              <h4 className="font-semibold text-[18px] text-camp-ink">Recommended Plan Output</h4>
              {aiPlan ? (
                <div className="space-y-3">
                  <div className="text-sm text-camp-slate italic">{aiPlan.rationale}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {aiPlan.roles?.map((role, idx) => (
                      <div key={idx} className="p-4 rounded-xl bg-camp-fog space-y-2 text-sm">
                        <div className="font-semibold text-camp-ink">{role.title}</div>
                        <p className="text-camp-slate text-xs">{role.description}</p>
                        <div className="text-camp-ember font-semibold text-xs">
                          Capacity: {role.capacity} • {role.priority}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-camp-slate py-6">
                  Click "Generate Recommended Structure" to preview suggested roles and shift allocations.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: INTERVIEWS & MEETINGS */}
      {activeTab === 'meetings' && (
        <InterviewsMeetingsPanel currentUser={currentUser} eventId={selectedEventId} />
      )}

      {/* TAB 7: CLUB MEMBERS, ANNOUNCEMENTS, BUDGETS & STUDENT SUPPORT */}
      {activeTab === 'club' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Event Announcements */}
          <div className="card-camp border border-camp-linen space-y-4">
            <h3 className="text-[18px] font-semibold text-camp-ink flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-camp-orange" aria-hidden="true" />
              <span>Send Participant Announcement</span>
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const res = await api.sendAnnouncement(selectedEventId, announcementForm);
                  if (res.success) {
                    setFeedback({ type: 'success', message: `Announcement sent to ${res.data.recipients_count} participant(s).` });
                    setAnnouncementForm({ title: '', message: '', audience: 'EVENT_PARTICIPANTS' });
                    loadEventDetails(selectedEventId);
                  }
                } catch (err) {
                  setFeedback({ type: 'error', message: err.message });
                }
              }}
              className="space-y-3 text-sm"
            >
              <div>
                <label htmlFor="ann-audience" className="font-medium text-camp-ink block mb-1">Target Audience</label>
                <select
                  id="ann-audience"
                  value={announcementForm.audience}
                  onChange={e => setAnnouncementForm({ ...announcementForm, audience: e.target.value })}
                  className="input-camp"
                >
                  <option value="EVENT_PARTICIPANTS">Event Applicants & Assigned Volunteers</option>
                  <option value="ALL_VOLUNTEERS">All Active Campus Volunteers</option>
                </select>
              </div>
              <div>
                <label htmlFor="ann-title" className="font-medium text-camp-ink block mb-1">Announcement Title *</label>
                <input
                  id="ann-title"
                  type="text"
                  required
                  placeholder="e.g., Gate 2 Reporting Time Update"
                  value={announcementForm.title}
                  onChange={e => setAnnouncementForm({ ...announcementForm, title: e.target.value })}
                  className="input-camp"
                />
              </div>
              <div>
                <label htmlFor="ann-msg" className="font-medium text-camp-ink block mb-1">Message *</label>
                <textarea
                  id="ann-msg"
                  rows={3}
                  required
                  placeholder="Share updates, dress code, or briefing instructions..."
                  value={announcementForm.message}
                  onChange={e => setAnnouncementForm({ ...announcementForm, message: e.target.value })}
                  className="input-camp"
                />
              </div>
              <button type="submit" className="btn-primary !px-4 !py-2 !text-xs">Broadcast Announcement</button>
            </form>

            {announcements.length > 0 && (
              <div className="pt-3 border-t border-camp-linen space-y-2 max-h-48 overflow-y-auto">
                <div className="text-xs font-semibold text-camp-slate uppercase">Sent Announcements</div>
                {announcements.map(a => (
                  <div key={a.id} className="p-3 rounded-lg bg-camp-fog text-xs space-y-1">
                    <div className="flex justify-between font-semibold text-camp-ink">
                      <span>{a.title}</span>
                      <span className="text-camp-ember">{a.recipients_count} sent</span>
                    </div>
                    <p className="text-camp-slate">{a.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Manage Club Members */}
          <div className="card-camp border border-camp-linen space-y-4">
            <h3 className="text-[18px] font-semibold text-camp-ink flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-camp-orange" aria-hidden="true" />
              <span>Manage Club / Organizing Members</span>
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const deptId = selectedEvent?.department_id || currentUser?.department_id || 'dept-scse';
                try {
                  const res = await api.addClubMember(deptId, memberForm);
                  if (res.success) {
                    setFeedback({ type: 'success', message: `Added ${memberForm.full_name} to club roster.` });
                    setMemberForm({ full_name: '', email: '', reg_no: '', member_role: 'Coordinator' });
                    loadEventDetails(selectedEventId);
                  }
                } catch (err) {
                  setFeedback({ type: 'error', message: err.message });
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm"
            >
              <input
                type="text"
                required
                aria-label="Member full name"
                placeholder="Full Name *"
                value={memberForm.full_name}
                onChange={e => setMemberForm({ ...memberForm, full_name: e.target.value })}
                className="input-camp"
              />
              <input
                type="email"
                required
                aria-label="Member email"
                placeholder="LPU Email *"
                value={memberForm.email}
                onChange={e => setMemberForm({ ...memberForm, email: e.target.value })}
                className="input-camp"
              />
              <input
                type="text"
                aria-label="Member registration number"
                placeholder="Reg No (optional)"
                value={memberForm.reg_no}
                onChange={e => setMemberForm({ ...memberForm, reg_no: e.target.value })}
                className="input-camp"
              />
              <input
                type="text"
                aria-label="Member role"
                placeholder="Role (e.g., Core Lead)"
                value={memberForm.member_role}
                onChange={e => setMemberForm({ ...memberForm, member_role: e.target.value })}
                className="input-camp"
              />
              <div className="sm:col-span-2">
                <button type="submit" className="btn-primary !px-4 !py-2 !text-xs">Add Club Member</button>
              </div>
            </form>

            <div className="divide-y divide-camp-linen max-h-56 overflow-y-auto">
              {clubMembers.map(m => (
                <div key={m.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold text-camp-ink">{m.full_name}</div>
                    <div className="text-camp-slate">{m.email} • {m.member_role}</div>
                  </div>
                  {!m.is_profile_linked && (
                    <button
                      type="button"
                      onClick={async () => {
                        const deptId = selectedEvent?.department_id || currentUser?.department_id || 'dept-scse';
                        await api.removeClubMember(deptId, m.id);
                        loadEventDetails(selectedEventId);
                      }}
                      className="text-camp-alert font-medium hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Budget & Resource Request */}
          <div className="card-camp border border-camp-linen space-y-4">
            <h3 className="text-[18px] font-semibold text-camp-ink flex items-center gap-2">
              <Wallet className="w-4 h-4 text-camp-orange" aria-hidden="true" />
              <span>Request Event Budget & Resources</span>
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const res = await api.createBudgetRequest({ ...budgetForm, event_id: selectedEventId });
                  if (res.success) {
                    setFeedback({ type: 'success', message: 'Budget request submitted to Dean for approval.' });
                    setBudgetForm({ title: '', category: 'LOGISTICS', amount: '', resources: '', justification: '' });
                    loadEventDetails(selectedEventId);
                  }
                } catch (err) {
                  setFeedback({ type: 'error', message: err.message });
                }
              }}
              className="space-y-3 text-sm"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  aria-label="Budget request title"
                  placeholder="Request Title (e.g., Stage Audio)"
                  value={budgetForm.title}
                  onChange={e => setBudgetForm({ ...budgetForm, title: e.target.value })}
                  className="input-camp"
                />
                <input
                  type="number"
                  required
                  min="0"
                  aria-label="Estimated amount in INR"
                  placeholder="Amount (INR) *"
                  value={budgetForm.amount}
                  onChange={e => setBudgetForm({ ...budgetForm, amount: e.target.value })}
                  className="input-camp"
                />
              </div>
              <input
                type="text"
                aria-label="Required equipment or resources"
                placeholder="Resources needed (e.g., 4 wireless mics, 50 volunteer ID lanyards)"
                value={budgetForm.resources}
                onChange={e => setBudgetForm({ ...budgetForm, resources: e.target.value })}
                className="input-camp"
              />
              <textarea
                rows={2}
                aria-label="Justification"
                placeholder="Justification for Dean approval..."
                value={budgetForm.justification}
                onChange={e => setBudgetForm({ ...budgetForm, justification: e.target.value })}
                className="input-camp"
              />
              <button type="submit" className="btn-primary !px-4 !py-2 !text-xs">Submit Budget Request</button>
            </form>

            {budgets.length > 0 && (
              <div className="pt-3 border-t border-camp-linen space-y-2 max-h-48 overflow-y-auto">
                {budgets.map(b => (
                  <div key={b.id} className="p-3 rounded-lg bg-camp-fog text-xs flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-camp-ink">{b.title} — ₹{b.amount}</div>
                      <div className="text-camp-slate">{b.event_title}</div>
                    </div>
                    <span className={`pill-camp ${
                      b.status === 'APPROVED' ? 'bg-camp-pulse text-white' :
                      b.status === 'REJECTED' ? 'bg-camp-alert text-white' : 'bg-camp-cream text-camp-ember'
                    }`}>{b.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Student Feedback & Assistance Queue */}
          <div className="card-camp border border-camp-linen space-y-4">
            <h3 className="text-[18px] font-semibold text-camp-ink flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-camp-orange" aria-hidden="true" />
              <span>Student Feedback & Assistance Queue</span>
            </h3>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {supportRequests.length === 0 ? (
                <p className="text-sm text-camp-ash py-8 text-center">No student feedback or assistance requests.</p>
              ) : (
                supportRequests.map(req => (
                  <div key={req.id} className="p-3.5 rounded-xl bg-camp-fog/75 border border-camp-linen space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-camp-ink">{req.subject} ({req.user_name})</span>
                      <span className={`pill-camp ${req.status === 'RESOLVED' ? 'bg-camp-pulse text-white' : 'bg-camp-cream text-camp-ember'}`}>
                        {req.status}
                      </span>
                    </div>
                    <p className="text-camp-slate">{req.message}</p>
                    {req.status !== 'RESOLVED' && (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Write response to student..."
                          value={replyDrafts[req.id] || ''}
                          onChange={e => setReplyDrafts({ ...replyDrafts, [req.id]: e.target.value })}
                          className="input-camp flex-1 !py-1.5 !text-xs"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            await api.resolveSupportRequest(req.id, { status: 'RESOLVED', admin_response: replyDrafts[req.id] || 'Resolved by Coordinator.' });
                            setFeedback({ type: 'success', message: 'Support request resolved.' });
                            loadEventDetails(selectedEventId);
                          }}
                          className="btn-primary !px-3 !py-1.5 !text-xs shrink-0"
                        >
                          Resolve
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {showInterviewModal && (
        <Modal onClose={() => setShowInterviewModal(false)} titleId="coord-intv-title">
          <h3 id="coord-intv-title" className="text-xl font-semibold text-camp-ink">Schedule Candidate Interview</h3>
          <p className="text-sm text-camp-slate">Applicant: {activeAppForInterview?.volunteer?.name}</p>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.scheduleInterview(activeAppForInterview.id, interviewForm);
              setShowInterviewModal(false);
              setFeedback({ type: 'success', message: 'Interview scheduled.' });
              loadEventDetails(selectedEventId);
            }}
            className="space-y-3.5 text-sm"
          >
            <div>
              <label htmlFor="coord-intv-time" className="font-medium text-camp-ink block mb-1">Interview Date & Time</label>
              <input
                id="coord-intv-time"
                type="datetime-local"
                required
                value={interviewForm.scheduled_at}
                onChange={e => setInterviewForm({ ...interviewForm, scheduled_at: e.target.value })}
                className="input-camp"
              />
            </div>
            <div>
              <label htmlFor="coord-intv-loc" className="font-medium text-camp-ink block mb-1">Location / Venue</label>
              <input
                id="coord-intv-loc"
                type="text"
                value={interviewForm.location_or_link}
                onChange={e => setInterviewForm({ ...interviewForm, location_or_link: e.target.value })}
                className="input-camp"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button type="button" onClick={() => setShowInterviewModal(false)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn-primary">Schedule</button>
            </div>
          </form>
        </Modal>
      )}

      {showEvalModal && (
        <RubricModal
          candidateName={activeAppForInterview?.volunteer?.name}
          showNotesField={false}
          onClose={() => setShowEvalModal(false)}
          onSubmit={async (form) => {
            const interview = activeAppForInterview?.interview || { id: 'intv-temp' };
            await api.evaluateInterview(interview.id, form);
            setShowEvalModal(false);
            setFeedback({ type: 'success', message: 'Evaluation rubric recorded.' });
            loadEventDetails(selectedEventId);
          }}
        />
      )}

      {verifyTargetAsgId && (
        <Modal onClose={() => setVerifyTargetAsgId(null)} titleId="verify-duty-title">
          <h3 id="verify-duty-title" className="text-xl font-semibold text-camp-ink">Verify Shift Duty Hours</h3>
          <p className="text-sm text-camp-slate">Generates a tamper-evident SHA-256 Duty Leave record.</p>
          <form onSubmit={handleVerifyDutySubmit} className="space-y-3.5 text-sm">
            <div>
              <label htmlFor="verify-hours-input" className="font-medium text-camp-ink block mb-1">Verified Hours *</label>
              <input
                id="verify-hours-input"
                type="number"
                step="0.5"
                min="0.5"
                required
                value={verifyHours}
                onChange={e => setVerifyHours(e.target.value)}
                className="input-camp"
              />
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button type="button" onClick={() => setVerifyTargetAsgId(null)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn-primary">Confirm & Seal</button>
            </div>
          </form>
        </Modal>
      )}

      {showCreateEventModal && (
        <CreateEventModal
          currentUser={currentUser}
          initialEvent={editingEvent}
          onClose={() => {
            setShowCreateEventModal(false);
            setEditingEvent(null);
          }}
          onCreated={(savedEvent) => {
            if (editingEvent) {
              setEvents(prev => prev.map(e => (e.id === savedEvent.id ? savedEvent : e)));
              setSelectedEvent(prev => (prev ? { ...prev, ...savedEvent } : savedEvent));
              setFeedback({ type: 'success', message: `Updated event "${savedEvent.title}".` });
            } else {
              setEvents(prev => [savedEvent, ...prev]);
              setSelectedEventId(savedEvent.id);
              setActiveTab('structure');
              setFeedback({ type: 'success', message: `Created event "${savedEvent.title}". You can now configure roles & shifts.` });
            }
            setShowCreateEventModal(false);
            setEditingEvent(null);
          }}
        />
      )}

      {showRoleModal && (
        <Modal onClose={() => setShowRoleModal(false)} titleId="add-role-title">
          <h3 id="add-role-title" className="text-xl font-semibold text-camp-ink">Add Event Role</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.addRole(selectedEventId, roleForm);
                setShowRoleModal(false);
                setRoleForm({ title: '', description: '', capacity: 5, priority: 'MEDIUM' });
                setFeedback({ type: 'success', message: 'Role added to event.' });
                loadEventDetails(selectedEventId, true);
              } catch (err) {
                setFeedback({ type: 'error', message: err.message });
              }
            }}
            className="space-y-3.5 text-sm"
          >
            <div>
              <label htmlFor="new-role-title" className="font-medium text-camp-ink block mb-1">Role Title *</label>
              <input id="new-role-title" type="text" required value={roleForm.title} onChange={e => setRoleForm({ ...roleForm, title: e.target.value })} className="input-camp" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-role-cap" className="font-medium text-camp-ink block mb-1">Capacity *</label>
                <input id="new-role-cap" type="number" min="1" required value={roleForm.capacity} onChange={e => setRoleForm({ ...roleForm, capacity: Number(e.target.value) })} className="input-camp" />
              </div>
              <div>
                <label htmlFor="new-role-pri" className="font-medium text-camp-ink block mb-1">Priority</label>
                <select id="new-role-pri" value={roleForm.priority} onChange={e => setRoleForm({ ...roleForm, priority: e.target.value })} className="input-camp">
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                  <option value="CRITICAL">CRITICAL</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="new-role-desc" className="font-medium text-camp-ink block mb-1">Description</label>
              <textarea id="new-role-desc" rows={2} value={roleForm.description} onChange={e => setRoleForm({ ...roleForm, description: e.target.value })} className="input-camp" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowRoleModal(false)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Save Role</button>
            </div>
          </form>
        </Modal>
      )}

      {shiftTargetRoleId && (
        <Modal onClose={() => setShiftTargetRoleId(null)} titleId="add-shift-title">
          <h3 id="add-shift-title" className="text-xl font-semibold text-camp-ink">Add Shift</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.addShift(shiftTargetRoleId, {
                  ...shiftForm,
                  start_time: new Date(shiftForm.start_time).toISOString(),
                  end_time: new Date(shiftForm.end_time).toISOString()
                });
                setShiftTargetRoleId(null);
                setShiftForm({ title: '', reporting_location: 'Main Auditorium Foyer', start_time: '', end_time: '', capacity: 5, min_capacity: 1 });
                setFeedback({ type: 'success', message: 'Shift added.' });
                loadEventDetails(selectedEventId, true);
              } catch (err) {
                setFeedback({ type: 'error', message: err.message });
              }
            }}
            className="space-y-3.5 text-sm"
          >
            <div>
              <label htmlFor="new-shift-title" className="font-medium text-camp-ink block mb-1">Shift Title *</label>
              <input id="new-shift-title" type="text" required value={shiftForm.title} onChange={e => setShiftForm({ ...shiftForm, title: e.target.value })} className="input-camp" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-shift-start" className="font-medium text-camp-ink block mb-1">Start *</label>
                <input id="new-shift-start" type="datetime-local" required value={shiftForm.start_time} onChange={e => setShiftForm({ ...shiftForm, start_time: e.target.value })} className="input-camp" />
              </div>
              <div>
                <label htmlFor="new-shift-end" className="font-medium text-camp-ink block mb-1">End *</label>
                <input id="new-shift-end" type="datetime-local" required value={shiftForm.end_time} onChange={e => setShiftForm({ ...shiftForm, end_time: e.target.value })} className="input-camp" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-shift-loc" className="font-medium text-camp-ink block mb-1">Reporting Location</label>
                <input id="new-shift-loc" type="text" value={shiftForm.reporting_location} onChange={e => setShiftForm({ ...shiftForm, reporting_location: e.target.value })} className="input-camp" />
              </div>
              <div>
                <label htmlFor="new-shift-cap" className="font-medium text-camp-ink block mb-1">Capacity</label>
                <input id="new-shift-cap" type="number" min="1" value={shiftForm.capacity} onChange={e => setShiftForm({ ...shiftForm, capacity: Number(e.target.value) })} className="input-camp" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShiftTargetRoleId(null)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Save Shift</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
