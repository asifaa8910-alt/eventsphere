import React, { useState, useEffect, useCallback } from 'react';
import {
  Video, Building2, MapPin, Calendar, Plus, Download, ShieldCheck,
  Wallet, CheckCircle2, XCircle, BarChart3, Users, Clock, Award
} from 'lucide-react';
import api from '../services/api.js';
import InterviewsMeetingsPanel from './InterviewsMeetingsPanel.jsx';
import StatusBanner from '../components/ui/StatusBanner.jsx';
import CreateEventModal from '../components/events/CreateEventModal.jsx';
import { getEventStatusClass } from '../utils/ui.js';

export default function DeptAdminView({ currentUser }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [univOverview, setUnivOverview] = useState(null);
  const [deanData, setDeanData] = useState({ all_events: [], club_comparison: [], compliance: null });
  const [budgets, setBudgets] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateEventModal, setShowCreateEventModal] = useState(false);
  const [budgetNotes, setBudgetNotes] = useState({});
  const [feedback, setFeedback] = useState(null);

  const loadDeptData = useCallback(() => {
    return Promise.all([
      api.getUniversityOverview(),
      api.getDeanOverview(),
      api.getBudgets(),
      api.getLeaderboard()
    ])
      .then(([ovRes, deanRes, bdgRes, leadRes]) => {
        if (ovRes.success) setUnivOverview(ovRes.data);
        if (deanRes.success) setDeanData(deanRes.data);
        if (bdgRes.success) setBudgets(bdgRes.data);
        if (leadRes.success) setLeaderboard(leadRes.data);
      })
      .catch(err => console.error('Failed to load dean overview:', err));
  }, []);

  useEffect(() => {
    loadDeptData().finally(() => setLoading(false));
  }, [loadDeptData]);

  const handleEventApproval = async (event, nextStatus) => {
    try {
      await api.updateEventStatus(event.id, nextStatus);
      setFeedback({ type: 'success', message: `Event "${event.title}" updated to ${nextStatus.replace('_', ' ')}.` });
      loadDeptData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handleBudgetDecision = async (budget, status) => {
    try {
      await api.reviewBudgetRequest(budget.id, {
        status,
        review_notes: budgetNotes[budget.id] || `${status} by Dean Oversight`
      });
      setFeedback({ type: 'success', message: `Budget request "${budget.title}" ${status.toLowerCase()}.` });
      loadDeptData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-camp-linen border-t-camp-orange"></div>
      </div>
    );
  }

  const metrics = univOverview?.metrics || {};
  const compliance = deanData.compliance || {};

  return (
    <div className="space-y-8 animate-fade-up">
      <StatusBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="banner-editorial">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <span className="pill-camp bg-camp-orange text-white mb-2">Dean / University Overviewer</span>
            <h1 className="text-2xl sm:text-[29px] font-semibold tracking-[-0.52px] text-camp-ink">
              University-Wide Events, Club Performance & Compliance
            </h1>
            <p className="text-camp-slate text-[15px] mt-1.5 max-w-2xl">
              Monitor all autonomous clubs and events, approve major initiatives, review event budgets, and export consolidated reports.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => api.downloadConsolidatedReport().catch(err => setFeedback({ type: 'error', message: err.message }))}
              className="btn-secondary !px-4 !py-2 !text-xs"
            >
              <Download className="w-3.5 h-3.5 text-camp-orange" aria-hidden="true" />
              <span>Consolidated Report (CSV)</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCreateEventModal(true)}
              className="btn-primary !px-4 !py-2 !text-xs"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Create Event</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-camp-linen pb-4" role="tablist" aria-label="Dean portal sections">
        {[
          { id: 'overview', label: 'University & Club Comparison', icon: Building2 },
          { id: 'compliance', label: 'Policy Compliance & Budgets', icon: ShieldCheck },
          { id: 'meetings', label: 'Dean Meetings & Interviews', icon: Video }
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

      {activeTab === 'meetings' && <InterviewsMeetingsPanel currentUser={currentUser} />}

      {activeTab === 'overview' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { label: 'Active Departments & Clubs', value: metrics.total_departments_active || deanData.club_comparison.length, icon: Building2 },
              { label: 'University Active Events', value: metrics.active_events || 0, icon: Calendar },
              { label: 'Total Verified Duty Hours', value: `${metrics.total_verified_duty_hours || 0} hrs`, icon: Clock },
              { label: 'Pending Major Approvals', value: compliance.pending_event_approvals || 0, icon: Award }
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="card-camp border border-camp-linen space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-camp-slate uppercase">
                  <span>{label}</span>
                  <Icon className="w-4 h-4 text-camp-orange" aria-hidden="true" />
                </div>
                <div className="text-3xl font-semibold text-camp-ink">{value}</div>
              </div>
            ))}
          </div>

          {/* Compare Club Performance */}
          <div className="card-camp border border-camp-linen space-y-5">
            <div className="flex flex-wrap justify-between items-center gap-2 pb-4 border-b border-camp-linen">
              <div>
                <h2 className="text-[20px] font-semibold tracking-[-0.3px] text-camp-ink flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-camp-orange" aria-hidden="true" />
                  <span>Club & Department Performance Comparison</span>
                </h2>
                <p className="text-sm text-camp-slate">Side-by-side comparison of events, student participation, hours, and compliance score</p>
              </div>
              <span className="pill-camp bg-camp-cream text-camp-ember font-semibold">
                {deanData.club_comparison.length} Units Tracked
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-camp-fog text-camp-slate font-medium border-b border-camp-linen text-xs uppercase tracking-[0.3px]">
                  <tr>
                    <th scope="col" className="py-3 px-3.5">Club / Department</th>
                    <th scope="col" className="py-3 px-3.5">Code</th>
                    <th scope="col" className="py-3 px-3.5">Events (Active)</th>
                    <th scope="col" className="py-3 px-3.5">Applications</th>
                    <th scope="col" className="py-3 px-3.5">Members</th>
                    <th scope="col" className="py-3 px-3.5">Verified Hours</th>
                    <th scope="col" className="py-3 px-3.5">Compliance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-camp-linen">
                  {deanData.club_comparison.map(c => (
                    <tr key={c.id} className="hover:bg-camp-fog/70 transition-colors">
                      <td className="py-3.5 px-3.5 font-medium text-camp-ink">{c.name}</td>
                      <td className="py-3.5 px-3.5"><span className="pill-camp font-mono bg-camp-fog text-camp-ink">{c.code}</span></td>
                      <td className="py-3.5 px-3.5 text-camp-ink">{c.total_events} ({c.active_events} active)</td>
                      <td className="py-3.5 px-3.5 text-camp-slate">{c.applications_count}</td>
                      <td className="py-3.5 px-3.5 text-camp-slate">{c.members_count}</td>
                      <td className="py-3.5 px-3.5 font-semibold text-camp-ink">{c.verified_hours} hrs</td>
                      <td className="py-3.5 px-3.5">
                        <span className="pill-camp bg-camp-pulse text-white">{c.compliance_score}%</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* All Events & Major Event Approvals */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[22px] font-semibold tracking-[-0.37px] text-camp-ink">All University Events & Major Approvals</h2>
                <p className="text-sm text-camp-slate">Monitor events across all clubs and approve draft proposals to open volunteer recruitment</p>
              </div>
              <span className="pill-camp bg-camp-fog text-camp-slate">{deanData.all_events.length} Events</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {deanData.all_events.map(event => (
                <article key={event.id} className="group card-camp card-interactive border border-camp-linen p-0 overflow-hidden flex flex-col justify-between">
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
                      {event.department?.code && (
                        <span className="pill-camp absolute bottom-3 left-3 bg-camp-paper/95 text-camp-ink font-mono">
                          {event.department.code}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <h3 className="font-semibold text-camp-ink text-[18px]">{event.title}</h3>
                      <p className="text-[15px] text-camp-slate line-clamp-2">{event.description}</p>
                      <div className="flex items-center justify-between text-xs text-camp-slate gap-2">
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">{event.venue_name}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 shrink-0">
                          <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                          {new Date(event.start_date).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-camp-linen flex flex-wrap justify-between items-center gap-2">
                      {event.status === 'DRAFT' ? (
                        <button
                          type="button"
                          onClick={() => handleEventApproval(event, 'RECRUITMENT_OPEN')}
                          className="btn-primary !px-3.5 !py-1.5 !text-xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Approve Major Event</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleEventApproval(event, 'DRAFT')}
                          className="btn-secondary !px-3.5 !py-1.5 !text-xs"
                        >
                          Move to Draft Review
                        </button>
                      )}
                      {event.status !== 'COMPLETED' && (
                        <button
                          type="button"
                          onClick={() => handleEventApproval(event, 'COMPLETED')}
                          className="btn-secondary !px-3.5 !py-1.5 !text-xs"
                        >
                          Mark Completed
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Student Participation & Hours */}
          <div className="card-camp border border-camp-linen space-y-5">
            <div className="flex flex-wrap justify-between items-center gap-2 pb-4 border-b border-camp-linen">
              <div>
                <h2 className="text-[20px] font-semibold tracking-[-0.3px] text-camp-ink flex items-center gap-2">
                  <Users className="w-5 h-5 text-camp-orange" aria-hidden="true" />
                  <span>Student Participation & Verified Volunteer Hours</span>
                </h2>
                <p className="text-sm text-camp-slate">University-wide volunteer service contributions and ratings</p>
              </div>
              <span className="pill-camp bg-camp-cream text-camp-ember font-semibold">
                {leaderboard.length} Verified Volunteers
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-camp-fog text-camp-slate font-medium border-b border-camp-linen text-xs uppercase tracking-[0.3px]">
                  <tr>
                    <th scope="col" className="py-3 px-3.5">Student Name</th>
                    <th scope="col" className="py-3 px-3.5">LPU Reg No</th>
                    <th scope="col" className="py-3 px-3.5">Verified Hours</th>
                    <th scope="col" className="py-3 px-3.5">Events Done</th>
                    <th scope="col" className="py-3 px-3.5">Rating</th>
                    <th scope="col" className="py-3 px-3.5">Badges Earned</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-camp-linen">
                  {leaderboard.map(v => (
                    <tr key={v.profile_id} className="hover:bg-camp-fog/70 transition-colors">
                      <td className="py-3.5 px-3.5 font-medium text-camp-ink">{v.name}</td>
                      <td className="py-3.5 px-3.5 font-mono text-camp-slate">{v.reg_no}</td>
                      <td className="py-3.5 px-3.5 font-semibold text-camp-ink">{v.total_hours} hrs</td>
                      <td className="py-3.5 px-3.5 text-camp-ink">{v.events_completed}</td>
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
        </>
      )}

      {activeTab === 'compliance' && (
        <div className="space-y-6">
          {/* Policy Compliance Checks */}
          <div className="card-camp border border-camp-linen space-y-4">
            <div>
              <h2 className="text-[20px] font-semibold text-camp-ink flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-camp-orange" aria-hidden="true" />
                <span>University Policy Compliance Monitor</span>
              </h2>
              <p className="text-sm text-camp-slate">Live audit checks against LPU volunteer workload caps, SHA-256 duty integrity, and staffing rules</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-camp-fog border border-camp-linen space-y-1">
                <div className="text-xs font-medium text-camp-slate uppercase">Weekly Duty Cap ({compliance.max_weekly_hours_policy || 20}h/wk)</div>
                <div className="text-2xl font-semibold text-camp-pulse">{compliance.weekly_cap_compliance_pct ?? 100}% Compliant</div>
              </div>
              <div className="p-4 rounded-xl bg-camp-fog border border-camp-linen space-y-1">
                <div className="text-xs font-medium text-camp-slate uppercase">SHA-256 Verification Coverage</div>
                <div className="text-2xl font-semibold text-camp-ink">{compliance.sha256_hash_coverage_pct ?? 100}% Sealed</div>
              </div>
              <div className="p-4 rounded-xl bg-camp-fog border border-camp-linen space-y-1">
                <div className="text-xs font-medium text-camp-slate uppercase">Mandatory Skill Coverage</div>
                <div className="text-2xl font-semibold text-camp-ink">{compliance.mandatory_skill_defined_pct ?? 100}% Defined</div>
              </div>
              <div className="p-4 rounded-xl bg-camp-fog border border-camp-linen space-y-1">
                <div className="text-xs font-medium text-camp-slate uppercase">Pending Budget Reviews</div>
                <div className="text-2xl font-semibold text-camp-orange">{compliance.pending_budget_requests ?? 0}</div>
              </div>
            </div>
          </div>

          {/* Budget & Resource Requests Review */}
          <div className="card-camp border border-camp-linen space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-2 pb-3 border-b border-camp-linen">
              <div>
                <h2 className="text-[20px] font-semibold text-camp-ink flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-camp-orange" aria-hidden="true" />
                  <span>Event Budgets & Resource Requests</span>
                </h2>
                <p className="text-sm text-camp-slate">Review financial and logistics resource proposals submitted by event coordinators</p>
              </div>
              <span className="pill-camp bg-camp-cream text-camp-ember">{budgets.length} Request(s)</span>
            </div>

            {budgets.length === 0 ? (
              <p className="text-sm text-camp-ash text-center py-8">No budget or resource requests submitted yet. Coordinators can submit them from Tab 7 in the Operations Console.</p>
            ) : (
              <div className="space-y-3">
                {budgets.map(b => (
                  <div key={b.id} className="p-4 rounded-xl bg-camp-fog/75 border border-camp-linen space-y-2.5 text-sm">
                    <div className="flex flex-wrap justify-between items-start gap-2">
                      <div>
                        <div className="font-semibold text-camp-ink">{b.title} — ₹{b.amount}</div>
                        <div className="text-xs text-camp-slate">
                          {b.event_title} • {b.department_name} • Requested by {b.requester_name}
                        </div>
                      </div>
                      <span className={`pill-camp ${
                        b.status === 'APPROVED' ? 'bg-camp-pulse text-white' :
                        b.status === 'REJECTED' ? 'bg-camp-alert text-white' : 'bg-camp-cream text-camp-ember'
                      }`}>{b.status}</span>
                    </div>
                    {b.resources && <div className="text-xs text-camp-ink"><strong>Resources:</strong> {b.resources}</div>}
                    {b.justification && <div className="text-xs text-camp-slate">{b.justification}</div>}

                    {b.status === 'PENDING' && (
                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        <input
                          type="text"
                          placeholder="Dean review note (optional)..."
                          value={budgetNotes[b.id] || ''}
                          onChange={e => setBudgetNotes({ ...budgetNotes, [b.id]: e.target.value })}
                          className="input-camp flex-1 !py-1.5 !text-xs"
                        />
                        <button type="button" onClick={() => handleBudgetDecision(b, 'APPROVED')} className="btn-primary !px-3.5 !py-1.5 !text-xs">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBudgetDecision(b, 'REJECTED')}
                          className="px-3.5 py-1.5 rounded-full bg-camp-alert/15 text-camp-alert hover:bg-camp-alert/25 font-medium text-xs inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reject</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {showCreateEventModal && (
        <CreateEventModal
          currentUser={currentUser}
          onClose={() => setShowCreateEventModal(false)}
          onCreated={(createdEvent) => {
            setShowCreateEventModal(false);
            setFeedback({ type: 'success', message: `Created event "${createdEvent.title}".` });
            loadDeptData();
          }}
        />
      )}
    </div>
  );
}
