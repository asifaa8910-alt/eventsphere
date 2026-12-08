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

      <div className="card-monday space-y-5">
        <div className="flex flex-col gap-5">
          <div className="min-w-0">
            <div className="text-xs font-bold text-monday-violet uppercase tracking-[0.2em] mb-1.5 flex items-center space-x-1.5">
              <Calendar className="w-4 h-4" aria-hidden="true" />
              <span>Event Operations Console</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="coordinator-event-select" className="sr-only">Select active event</label>
              <select
                id="coordinator-event-select"
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="font-display font-semibold text-2xl sm:text-3xl text-monday-ink bg-transparent focus:outline-none cursor-pointer pr-6 hover:text-monday-violet transition max-w-full"
              >
                {events.map(e => (
                  <option key={e.id} value={e.id}>{e.title}</option>
                ))}
              </select>
              <span className={`pill-status ${getEventStatusClass(selectedEvent?.status)}`}>
                {selectedEvent?.status?.replace('_', ' ')}
              </span>
            </div>
            <p className="text-sm text-monday-slate mt-2 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-monday-violet" aria-hidden="true" />
                {selectedEvent?.venue_name}
              </span>
              <span aria-hidden="true">•</span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4" aria-hidden="true" />
                {selectedEvent?.start_date && new Date(selectedEvent.start_date).toLocaleDateString()}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap gap-2 p-2 bg-monday-cloud rounded-2xl border border-monday-pebble" role="tablist" aria-label="Coordinator tools">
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
                className={`flex items-center space-x-2 whitespace-nowrap px-4 py-2 rounded-full text-sm font-semibold transition-all ${
                  activeTab === id
                    ? 'bg-monday-violet text-white shadow-sm'
                    : 'text-monday-slate hover:text-monday-ink hover:bg-monday-snow'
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
          <div className="banner-brand flex flex-col md:flex-row justify-between items-start md:items-center gap-5">
            <div className="banner-mesh absolute inset-0 opacity-25 pointer-events-none" aria-hidden="true"></div>
            <div className="relative">
              <div className="flex items-center space-x-2 text-white/80 text-xs font-bold uppercase tracking-[0.2em] mb-1.5">
                <Cpu className="w-4 h-4" aria-hidden="true" />
                <span>Multi-Constraint Optimization Engine</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">Automated, Explainable Workforce Allocation</h2>
              <p className="text-white/85 text-sm mt-1.5 max-w-2xl">
                Solves hard availability and mandatory skill constraints while explicitly optimizing for workload fairness and candidate competency.
              </p>
            </div>

            <div className="relative flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleRunMatcher}
                disabled={matchingLoading}
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-full bg-white text-monday-violet hover:bg-monday-periwinkle font-bold text-sm transition-all hover:-translate-y-0.5 active:scale-[0.98]"
              >
                <RefreshCw className={`w-4 h-4 ${matchingLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{matchingLoading ? 'Solving via CP-SAT...' : 'Run Optimization Solver'}</span>
              </button>

              <button
                type="button"
                onClick={handleConfirmMatches}
                className="inline-flex items-center space-x-2 whitespace-nowrap px-5 py-2.5 rounded-full bg-monday-successBtn hover:opacity-95 text-white font-bold text-sm transition-all hover:-translate-y-0.5 active:scale-[0.98]"
              >
                <CheckCircle2 className="w-4 h-4 text-white" aria-hidden="true" />
                <span>Confirm & Lock Rosters</span>
              </button>
            </div>
          </div>

          {matchResults && (
            <div className="bg-monday-periwinkle border border-monday-mist text-monday-ink p-4 rounded-2xl text-xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center space-x-3">
                <span className="font-bold text-monday-violet">ENGINE:</span>
                <span className="font-medium">{matchResults.source}</span>
                <span className="text-monday-fog" aria-hidden="true">|</span>
                <span className="font-bold text-monday-forest">STATUS:</span>
                <span className="pill-status bg-monday-mint text-monday-ink font-mono font-bold">{matchResults.status}</span>
              </div>
              <div>
                Total Assignments Generated: <span className="font-bold">{matchResults.assignments?.length || 0}</span>
              </div>
            </div>
          )}

          <div className="space-y-4">
            <h3 className="font-semibold text-lg text-monday-ink flex items-center space-x-2">
              <span>Proposed Match Rosters</span>
              <span className="text-sm text-monday-slate font-normal">(with deterministic explainability cards)</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {(matchResults?.assignments || []).map((asg, idx) => {
                const bd = asg.score_breakdown || {};
                const pct = Math.round((asg.score || 0.7) * 100);
                return (
                  <div key={idx} className="card-monday card-interactive space-y-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-base font-semibold text-monday-ink">{asg.volunteer_name}</div>
                        <div className="text-xs font-mono text-monday-slate">Reg No: {asg.reg_no || '12109845'}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-display text-lg font-bold text-monday-violet">{pct}%</div>
                        <div className="text-[11px] text-monday-slate font-medium uppercase">Composite Fit</div>
                      </div>
                    </div>

                    <div className="bg-monday-cloud p-3 rounded-xl border border-monday-pebble text-sm">
                      <div className="text-[11px] font-bold text-monday-slate uppercase">Assigned Shift</div>
                      <div className="font-semibold text-monday-ink">{asg.shift_title}</div>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between text-monday-slate">
                        <span>Skill Proficiency Fit:</span>
                        <span className="font-bold text-monday-ink">{Math.round((bd.skill_fit || 0.8) * 100)}%</span>
                      </div>
                      <div className="flex justify-between text-monday-slate">
                        <span>Availability Match:</span>
                        <span className="font-bold text-monday-forest">100% (No Conflict)</span>
                      </div>
                      <div className="flex justify-between text-monday-slate">
                        <span>Workload Fairness Penalty:</span>
                        <span className="font-bold text-monday-violet">-{Math.round((bd.fairness_penalty || 0.1) * 100)}%</span>
                      </div>
                      <div className="flex justify-between text-monday-slate">
                        <span>Prior Experience Weight:</span>
                        <span className="font-bold text-monday-ink">+{Math.round((bd.experience_score || 0.5) * 100)}%</span>
                      </div>
                    </div>

                    <div className="p-3 bg-monday-periwinkle/60 rounded-xl border border-monday-mist text-xs text-monday-ink italic leading-relaxed">
                      "{asg.explanation}"
                    </div>
                  </div>
                );
              })}
            </div>

            {(!matchResults || matchResults.assignments?.length === 0) && (
              <div className="card-monday border-dashed text-center space-y-3 py-10">
                <Cpu className="w-8 h-8 text-monday-iron mx-auto" aria-hidden="true" />
                <div className="text-sm font-bold text-monday-ink">No proposed assignments in review</div>
                <p className="text-xs text-monday-slate max-w-sm mx-auto">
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
            <div className="bg-monday-periwinkle/70 rounded-3xl border border-monday-mist p-6 shadow-monday card-interactive">
              <span className="text-xs font-bold text-monday-slate uppercase">Target Capacity</span>
              <div className="font-display text-3xl font-semibold text-monday-ink mt-1.5">{liveRoster?.metrics?.total_capacity_target || 5}</div>
              <span className="text-xs text-monday-slate">Total roster slots</span>
            </div>
            <div className="bg-monday-mint/70 rounded-3xl border border-monday-mist p-6 shadow-monday card-interactive">
              <span className="text-xs font-bold text-monday-forest uppercase">Checked In Live</span>
              <div className="font-display text-3xl font-semibold text-monday-ink mt-1.5">{liveRoster?.metrics?.checked_in_count || 0}</div>
              <span className="text-xs text-monday-forest">Volunteers present on-site</span>
            </div>
            <div className="bg-monday-peony/70 rounded-3xl border border-monday-mist p-6 shadow-monday card-interactive">
              <span className="text-xs font-bold text-monday-ink uppercase">No-Shows Detected</span>
              <div className="font-display text-3xl font-semibold text-monday-ink mt-1.5">{liveRoster?.metrics?.no_show_count || 0}</div>
              <span className="text-xs text-monday-slate">Shortage backfilled</span>
            </div>
            <div className="bg-monday-sky/70 rounded-3xl border border-monday-mist p-6 shadow-monday card-interactive">
              <span className="text-xs font-bold text-monday-ink uppercase">Fulfillment</span>
              <div className="font-display text-3xl font-semibold text-monday-ink mt-1.5">
                {Math.round((liveRoster?.metrics?.completion_ratio || 0) * 100)}%
              </div>
              <span className="text-xs text-monday-slate">Live operational staffing</span>
            </div>
          </div>

          {standbys.length > 0 && (
            <div className="bg-monday-lavender/70 border border-monday-cotton rounded-3xl p-6 space-y-3 shadow-monday">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-monday-ink font-bold text-sm">
                  <AlertCircle className="w-5 h-5 text-monday-violet" aria-hidden="true" />
                  <span>Immediate Standby Reallocation Queue</span>
                </div>
                <button type="button" onClick={() => setStandbys([])} className="text-xs font-bold text-monday-violet hover:underline">
                  Dismiss
                </button>
              </div>
              <p className="text-xs text-monday-slate">
                Top eligible alternatives identified based on availability on campus, required skills, and fairness scores:
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {standbys.map((sb, idx) => (
                  <div key={idx} className="bg-monday-snow p-4 rounded-2xl border border-monday-mist space-y-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-bold text-xs text-monday-ink">{sb.volunteer_name}</div>
                        <div className="text-[11px] text-monday-slate">Reg: {sb.reg_no} • {sb.phone}</div>
                      </div>
                      <span className="pill-status bg-monday-mint text-monday-ink font-bold">{Math.round(sb.score * 100)}% Fit</span>
                    </div>
                    <div className="text-[11px] text-monday-slate italic">"{sb.explanation}"</div>
                    <button type="button" onClick={() => handleCommitReallocation(sb.volunteer_id)} className="btn-primary w-full !py-1.5 !text-xs">
                      Dispatch & Reassign Shift
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <h3 className="text-sm font-bold text-monday-ink">Live Shift Rosters & Attendance</h3>
              <a
                href={`/api/v1/duty/events/${selectedEventId}/duty-leave/csv`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary !px-4 !py-1.5 !text-xs"
              >
                <Download className="w-3.5 h-3.5 text-monday-violet" aria-hidden="true" />
                <span>Export LPU DL Manifest (CSV)</span>
              </a>
            </div>

            <div className="space-y-4">
              {liveRoster?.shifts?.map(shift => (
                <div key={shift.id} className="card-monday space-y-3">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 pb-3 border-b border-monday-pebble">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-monday-ink">{shift.title}</span>
                        <span className="pill-status bg-monday-wash text-monday-violet">{shift.role_title}</span>
                      </div>
                      <div className="text-xs text-monday-slate mt-1 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-monday-violet" aria-hidden="true" />
                          {shift.reporting_location}
                        </span>
                        <span aria-hidden="true">•</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-monday-forest" aria-hidden="true" />
                          {formatTime(shift.start_time)} - {formatTime(shift.end_time)}
                        </span>
                      </div>
                    </div>
                    <div className="text-xs font-bold text-monday-slate">
                      Capacity: <span className="text-monday-violet">{shift.assigned_count} / {shift.capacity}</span>
                    </div>
                  </div>

                  <div className="divide-y divide-monday-pebble">
                    {shift.assignments?.map(asg => (
                      <div key={asg.id} className="py-3 flex flex-col sm:flex-row justify-between sm:items-center gap-2 text-xs">
                        <div>
                          <div className="font-bold text-monday-ink flex flex-wrap items-center gap-2">
                            <span>{asg.volunteer_name}</span>
                            <span className="font-mono text-monday-slate font-normal">({asg.reg_no})</span>
                            <span className={`pill-status ${
                              asg.status === 'CHECKED_IN' ? 'bg-monday-mint text-monday-ink' :
                              asg.status === 'CHECKED_OUT' ? 'bg-monday-sky text-monday-ink' :
                              asg.status === 'NO_SHOW' ? 'bg-monday-peony text-monday-ink' : 'bg-monday-cloud text-monday-ink'
                            }`}>
                              {asg.status}
                            </span>
                          </div>
                          <div className="text-monday-slate text-[11px] mt-0.5">{asg.phone}</div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {asg.status !== 'CHECKED_IN' && asg.status !== 'CHECKED_OUT' && (
                            <button type="button" onClick={() => handleCheckIn(asg.id)} className="btn-primary !px-3.5 !py-1 !text-[11px]">
                              Check In
                            </button>
                          )}
                          {asg.status === 'CHECKED_IN' && (
                            <button type="button" onClick={() => handleCheckOut(asg.id)} className="px-3.5 py-1 rounded-full bg-monday-successBtn text-white font-medium text-[11px] transition">
                              Check Out
                            </button>
                          )}
                          {asg.status !== 'NO_SHOW' && asg.status !== 'CHECKED_OUT' && (
                            <button
                              type="button"
                              onClick={() => handleMarkNoShow(asg.id, shift.id)}
                              className="px-3.5 py-1 rounded-full bg-monday-peony text-monday-ink hover:opacity-85 font-medium text-[11px] transition"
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
                            className="btn-secondary !px-3.5 !py-1 !text-[11px]"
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
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-sm font-bold text-monday-ink">Volunteer Recruitment Pipeline</h3>
              <p className="text-xs text-monday-slate">Screen applications, schedule interviews, and record rubric evaluations</p>
            </div>
            <span className="pill-status bg-monday-wash text-monday-violet font-bold">{applications.length} Candidates Applied</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {applications.map(app => (
              <div key={app.id} className="card-monday space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-bold text-monday-ink text-sm">{app.volunteer?.name}</h4>
                    <div className="text-xs text-monday-slate font-mono">Reg No: {app.volunteer?.reg_no} • Year {app.volunteer?.year}</div>
                  </div>
                  <span className={`pill-status ${
                    app.status === 'CONFIRMED' || app.status === 'OFFERED' ? 'bg-monday-mint text-monday-ink' :
                    app.status === 'INTERVIEW_SCHEDULED' ? 'bg-monday-lavender text-monday-ink' : 'bg-monday-sky text-monday-ink'
                  }`}>
                    {app.status}
                  </span>
                </div>

                <div className="text-xs text-monday-ink bg-monday-cloud p-3 rounded-[6px] border border-monday-pebble">
                  <div className="text-[10px] font-bold text-monday-slate uppercase mb-1">Applicant Statement</div>
                  "{app.statement || 'Eager to volunteer for this event.'}"
                </div>

                {app.ai_extracted_skills?.length > 0 && (
                  <div>
                    <div className="text-[10px] font-bold text-monday-slate uppercase mb-1 flex items-center space-x-1">
                      <CheckCircle2 className="w-3 h-3 text-monday-violet" aria-hidden="true" />
                      <span>Extracted Skills</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {app.ai_extracted_skills.map((sk, idx) => (
                        <span key={idx} className="pill-status bg-monday-periwinkle text-monday-violet">{sk}</span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-monday-pebble flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveAppForInterview(app);
                      setShowInterviewModal(true);
                    }}
                    className="btn-secondary !px-3.5 !py-1 !text-xs"
                  >
                    Schedule Interview
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveAppForInterview(app);
                      setShowEvalModal(true);
                    }}
                    className="btn-secondary !px-3.5 !py-1 !text-xs !border-monday-violet !text-monday-violet"
                  >
                    Record Rubric Score
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      await api.updateApplicationStatus(app.id, 'CONFIRMED');
                      loadEventDetails(selectedEventId);
                    }}
                    className="btn-primary !px-3.5 !py-1 !text-xs"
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
        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-bold text-monday-ink">Event Roles & Shift Architectures</h3>
            <p className="text-xs text-monday-slate">Configure staffing capacities, mandatory skill thresholds and priorities</p>
          </div>

          <div className="space-y-4">
            {selectedEvent?.roles?.map(role => (
              <div key={role.id} className="card-monday space-y-3">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-bold text-monday-ink text-base">{role.title}</h4>
                      <span className={`pill-status uppercase ${
                        role.priority === 'CRITICAL' ? 'bg-monday-peony text-monday-ink' :
                        role.priority === 'HIGH' ? 'bg-monday-lavender text-monday-ink' : 'bg-monday-cloud text-monday-slate'
                      }`}>
                        Priority: {role.priority}
                      </span>
                    </div>
                    <p className="text-xs text-monday-slate mt-1">{role.description}</p>
                  </div>
                  <div className="text-xs font-bold text-monday-slate shrink-0">
                    Capacity: <span className="text-monday-violet">{role.capacity} Volunteers</span>
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-bold text-monday-slate uppercase mb-1">Required Skills</div>
                  <div className="flex flex-wrap gap-1.5">
                    {role.required_skills?.map(rs => (
                      <span key={rs.id} className="pill-status bg-monday-periwinkle text-monday-ink">
                        {rs.skill?.name || 'Skill'} (Min Prof: {rs.min_proficiency}/5) {rs.is_mandatory && '• Mandatory'}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-monday-pebble">
                  <div className="text-[10px] font-bold text-monday-slate uppercase mb-1.5">Rostered Shifts</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {role.shifts?.map(s => (
                      <div key={s.id} className="p-3 rounded-[6px] bg-monday-cloud border border-monday-pebble text-xs">
                        <div className="font-bold text-monday-ink">{s.title}</div>
                        <div className="text-monday-slate text-[11px] mt-0.5">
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

      {/* TAB 5: AI PLANNER & RISK */}
      {activeTab === 'ai' && (
        <div className="space-y-6">
          <div className="card-monday space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-monday-pebble">
              <div className="flex items-center space-x-2">
                <AlertTriangle className="w-5 h-5 text-monday-violet" aria-hidden="true" />
                <h3 className="font-bold text-sm text-monday-ink">Workforce Risk Radar (Predictive Deficit Model)</h3>
              </div>
              <span className={`pill-status ${
                aiRisk?.level === 'HIGH' ? 'bg-monday-peony text-monday-ink' :
                aiRisk?.level === 'MEDIUM' ? 'bg-monday-lavender text-monday-ink' : 'bg-monday-mint text-monday-ink'
              }`}>
                Risk Level: {aiRisk?.level || 'LOW'} ({Math.round((aiRisk?.risk_score || 0.15) * 100)}%)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="font-bold text-monday-ink">Risk Assessment Factors:</span>
                <ul className="list-disc list-inside mt-1 space-y-1 text-monday-slate">
                  {aiRisk?.reasons?.map((r, idx) => <li key={idx}>{r}</li>)}
                </ul>
              </div>
              <div className="bg-monday-periwinkle/60 p-3.5 rounded-2xl border border-monday-mist">
                <span className="font-bold text-monday-ink">Mitigation Strategy:</span>
                <p className="text-monday-slate mt-1">
                  Ensure standby candidate buffer is active for high-priority audio and registration shifts to prevent single-point-of-failure bottlenecks.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 bg-monday-violet rounded-3xl p-6 text-white flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center space-x-2 text-white/80 text-xs font-bold uppercase tracking-wider">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Workforce Planner</span>
                </div>
                <h3 className="text-xl font-light">Generate Recommended Structure</h3>
                <p className="text-xs text-white/85">
                  Synthesize role capacities, priority levels, and shift templates tailored to your event attendance scale.
                </p>
              </div>

              <button
                type="button"
                onClick={handleRunAIPlanner}
                disabled={aiLoading}
                className="inline-flex items-center justify-center space-x-2 px-5 py-2.5 rounded-full bg-white text-monday-violet hover:bg-monday-periwinkle font-bold text-xs transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${aiLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{aiLoading ? 'Synthesizing...' : 'Generate Recommended Structure'}</span>
              </button>
            </div>

            <div className="lg:col-span-7 card-monday space-y-3">
              <h4 className="font-bold text-sm text-monday-ink">Recommended Plan Output</h4>
              {aiPlan ? (
                <div className="space-y-3">
                  <div className="text-xs text-monday-slate italic">{aiPlan.rationale}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {aiPlan.roles?.map((role, idx) => (
                      <div key={idx} className="p-3.5 rounded-2xl bg-monday-aqua/50 border border-monday-mist text-xs space-y-2">
                        <div className="font-bold text-monday-ink">{role.title}</div>
                        <p className="text-monday-slate text-[11px]">{role.description}</p>
                        <div className="text-monday-violet font-bold text-[11px]">
                          Capacity: {role.capacity} • {role.priority}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-monday-slate py-6">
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
          <h3 id="coord-intv-title" className="text-base font-bold text-monday-ink">Schedule Candidate Interview</h3>
          <p className="text-xs text-monday-slate">Applicant: {activeAppForInterview?.volunteer?.name}</p>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.scheduleInterview(activeAppForInterview.id, interviewForm);
              setShowInterviewModal(false);
              setFeedback({ type: 'success', message: 'Interview scheduled.' });
              loadEventDetails(selectedEventId);
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label htmlFor="coord-intv-time" className="font-medium text-monday-ink block mb-1">Interview Date & Time</label>
              <input
                id="coord-intv-time"
                type="datetime-local"
                required
                value={interviewForm.scheduled_at}
                onChange={e => setInterviewForm({ ...interviewForm, scheduled_at: e.target.value })}
                className="input-monday"
              />
            </div>
            <div>
              <label htmlFor="coord-intv-loc" className="font-medium text-monday-ink block mb-1">Location / Venue</label>
              <input
                id="coord-intv-loc"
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
              <button type="submit" className="btn-primary !px-5 !py-1.5 !text-xs">Schedule</button>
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
          <h3 id="verify-duty-title" className="text-base font-bold text-monday-ink">Verify Shift Duty Hours</h3>
          <p className="text-xs text-monday-slate">Generates a tamper-evident SHA-256 Duty Leave record.</p>
          <form onSubmit={handleVerifyDutySubmit} className="space-y-3 text-xs">
            <div>
              <label htmlFor="verify-hours-input" className="font-medium text-monday-ink block mb-1">Verified Hours *</label>
              <input
                id="verify-hours-input"
                type="number"
                step="0.5"
                min="0.5"
                required
                value={verifyHours}
                onChange={e => setVerifyHours(e.target.value)}
                className="input-monday"
              />
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button type="button" onClick={() => setVerifyTargetAsgId(null)} className="btn-secondary !px-4 !py-1.5 !text-xs">
                Cancel
              </button>
              <button type="submit" className="btn-primary !px-5 !py-1.5 !text-xs">Confirm & Seal</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
