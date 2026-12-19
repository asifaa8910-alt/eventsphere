import React, { useState, useEffect } from 'react';
import {
  Calendar, Users, Cpu, CheckCircle2, Clock, AlertTriangle,
  RefreshCw, Sparkles, Download, AlertCircle, Video, MapPin
} from 'lucide-react';
import api from '../services/api.js';
import InterviewsMeetingsPanel from './InterviewsMeetingsPanel.jsx';
import Modal from '../components/ui/Modal.jsx';
import RubricModal from '../components/ui/RubricModal.jsx';
import StatusBanner from '../components/ui/StatusBanner.jsx';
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
  const [verifyTargetAsgId, setVerifyTargetAsgId] = useState(null);
  const [verifyHours, setVerifyHours] = useState('5.0');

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

  return (
    <div className="space-y-8 animate-fade-up">
      <StatusBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="card-camp border border-camp-linen space-y-5">
        <div className="flex flex-col gap-5">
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

          <div className="flex flex-wrap gap-2 p-2 bg-camp-fog rounded-xl" role="tablist" aria-label="Coordinator tools">
            {[
              { id: 'matching', label: '1. Intelligent Matcher', icon: Cpu },
              { id: 'operations', label: '2. Live Operations', icon: Clock },
              { id: 'recruitment', label: '3. Applicant Screening', icon: Users },
              { id: 'structure', label: '4. Roles & Shifts', icon: Calendar },
              { id: 'ai', label: '5. Workforce Planner & Risk', icon: Sparkles },
              { id: 'meetings', label: '6. Interviews & Meetings', icon: Video }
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
            <div className="flex flex-wrap justify-between items-center gap-2">
              <h3 className="text-[20px] font-semibold text-camp-ink">Live Shift Rosters & Attendance</h3>
              <a
                href={`/api/v1/duty/events/${selectedEventId}/duty-leave/csv`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary !px-4 !py-1.5 !text-xs"
              >
                <Download className="w-3.5 h-3.5 text-camp-orange" aria-hidden="true" />
                <span>Export LPU DL Manifest (CSV)</span>
              </a>
            </div>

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
              <h3 className="text-[20px] font-semibold text-camp-ink">Volunteer Recruitment Pipeline</h3>
              <p className="text-sm text-camp-slate">Screen applications, schedule interviews, and record rubric evaluations</p>
            </div>
            <span className="pill-camp bg-camp-cream text-camp-ember font-semibold">{applications.length} Candidates Applied</span>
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
                      loadEventDetails(selectedEventId);
                    }}
                    className="btn-primary !px-3.5 !py-1.5 !text-xs"
                  >
                    Select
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
          <div>
            <h3 className="text-[20px] font-semibold text-camp-ink">Event Roles & Shift Architectures</h3>
            <p className="text-sm text-camp-slate">Configure staffing capacities, mandatory skill thresholds and priorities</p>
          </div>

          <div className="space-y-4">
            {selectedEvent?.roles?.map(role => (
              <div key={role.id} className="card-camp border border-camp-linen space-y-3.5">
                <div className="flex justify-between items-start gap-2">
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
                  <div className="text-sm font-semibold text-camp-slate shrink-0">
                    Capacity: <span className="text-camp-orange">{role.capacity} Volunteers</span>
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
                      <div key={s.id} className="p-3.5 rounded-lg bg-camp-fog text-sm">
                        <div className="font-semibold text-camp-ink">{s.title}</div>
                        <div className="text-camp-slate text-xs mt-0.5">
                          {formatTime(s.start_time)} - {formatTime(s.end_time)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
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
    </div>
  );
}
