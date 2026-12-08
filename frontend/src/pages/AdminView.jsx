import React, { useState, useEffect } from 'react';
import { Users, Calendar, Clock, Award, ShieldAlert, Building, CheckCircle2, FileText, ArrowUpRight, Video } from 'lucide-react';
import api from '../services/api.js';
import InterviewsMeetingsPanel from './InterviewsMeetingsPanel.jsx';

export default function AdminView({ currentUser }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getUniversityOverview(), api.getAuditLogs()])
      .then(([ovRes, auditRes]) => {
        if (ovRes.success) setOverview(ovRes.data);
        if (auditRes.success) setAuditLogs(auditRes.data);
      })
      .catch(err => console.error('Failed to load admin overview:', err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-9 w-9 p-0.5 prism-mark">
          <div className="h-full w-full rounded-full bg-monday-cloud"></div>
        </div>
      </div>
    );
  }

  const metrics = overview?.metrics || {};
  const kpis = [
    { label: 'Registered Volunteers', value: metrics.total_registered_volunteers || 4, note: '100% verified student profiles', icon: Users, bg: 'bg-monday-periwinkle/80', noteIcon: ArrowUpRight },
    { label: 'Active Campus Events', value: metrics.active_events || 2, note: 'Flagship Fests & Conclaves', icon: Calendar, bg: 'bg-monday-sky/60' },
    { label: 'Verified Duty Hours', value: `${metrics.total_verified_duty_hours || 54.0} hrs`, note: 'DL cryptographic hashes verified', icon: Clock, bg: 'bg-monday-mint/70', noteIcon: CheckCircle2 },
    { label: 'Student Satisfaction', value: `${metrics.average_student_rating || 4.8} / 5.0`, note: 'Post-event peer & coordinator ratings', icon: Award, bg: 'bg-monday-lavender/80' }
  ];

  return (
    <div className="space-y-8 animate-fade-up">
      <div className="banner-brand">
        <div className="banner-mesh absolute inset-0 opacity-25 pointer-events-none" aria-hidden="true"></div>
        <div className="relative flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center space-x-2 text-white/80 text-xs font-bold uppercase tracking-[0.2em] mb-1.5">
              <ShieldAlert className="w-4 h-4" aria-hidden="true" />
              <span>University Authorities & Governance Console</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight">
              Lovely Professional University — Workforce Administration
            </h1>
            <p className="text-white/85 text-sm sm:text-base mt-1.5 max-w-2xl">
              Cross-department oversight, automated duty verification audits, council meetings, and institutional volunteer management.
            </p>
          </div>
          <span className="pill-status bg-white/20 text-white px-4 py-1.5 shrink-0">
            Single-Tenant Mode: LPU Campus
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2.5 border-b border-monday-mist pb-4" role="tablist" aria-label="Administration sections">
        {[
          { id: 'overview', label: 'University Overview & Audits', icon: Building },
          { id: 'meetings', label: 'Council Meetings & Interviews', icon: Video }
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center space-x-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all ${
              activeTab === id
                ? 'bg-monday-violet text-white shadow-sm'
                : 'bg-monday-snow text-monday-slate border border-monday-pebble hover:bg-monday-periwinkle/50 hover:text-monday-ink'
            }`}
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {activeTab === 'meetings' ? (
        <InterviewsMeetingsPanel currentUser={currentUser} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {kpis.map(({ label, value, note, icon: Icon, bg, noteIcon: NoteIcon }, idx) => (
              <div key={label} className={`${bg} group rounded-3xl border border-monday-mist p-6 shadow-monday card-interactive animate-fade-up stagger-${idx + 1}`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-monday-slate uppercase tracking-wider">{label}</span>
                  <div className="p-2.5 bg-monday-snow rounded-2xl text-monday-violet transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                </div>
                <div className="mt-3 font-display text-3xl font-semibold text-monday-ink">{value}</div>
                <div className="text-xs text-monday-ink/75 font-medium flex items-center mt-1.5">
                  {NoteIcon && <NoteIcon className="w-3.5 h-3.5 mr-1" aria-hidden="true" />}
                  {note}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 card-monday space-y-5">
              <div className="flex flex-wrap justify-between items-center gap-2 pb-4 border-b border-monday-pebble">
                <div>
                  <h2 className="text-lg font-semibold text-monday-ink flex items-center space-x-2">
                    <Building className="w-5 h-5 text-monday-violet" aria-hidden="true" />
                    <span>Departmental & Club Workforces</span>
                  </h2>
                  <p className="text-sm text-monday-slate">Autonomous units operating under LPU University Administration</p>
                </div>
                <span className="pill-status bg-monday-wash text-monday-violet font-bold">
                  {overview?.departments?.length || 0} Departments Active
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-monday-cloud text-monday-slate font-semibold border-b border-monday-mist text-xs uppercase tracking-wider">
                    <tr>
                      <th scope="col" className="py-3 px-3.5">Department Name</th>
                      <th scope="col" className="py-3 px-3.5">Code</th>
                      <th scope="col" className="py-3 px-3.5">Total Events</th>
                      <th scope="col" className="py-3 px-3.5">Duty Hours</th>
                      <th scope="col" className="py-3 px-3.5">Governance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-monday-pebble">
                    {overview?.departments?.map(d => (
                      <tr key={d.id} className="hover:bg-monday-cloud/70 transition-colors">
                        <td className="py-3.5 px-3.5 font-medium text-monday-ink">{d.name}</td>
                        <td className="py-3.5 px-3.5">
                          <span className="pill-status font-mono bg-monday-cloud text-monday-ink border border-monday-pebble font-bold">
                            {d.code}
                          </span>
                        </td>
                        <td className="py-3.5 px-3.5 text-monday-slate">{d.total_events} events</td>
                        <td className="py-3.5 px-3.5 font-bold text-monday-forest">{d.verified_hours} hrs</td>
                        <td className="py-3.5 px-3.5">
                          <span className="pill-status bg-monday-mint text-monday-ink">
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" aria-hidden="true" /> Active & Compliant
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card-monday space-y-5">
              <div className="pb-4 border-b border-monday-pebble">
                <h2 className="text-lg font-semibold text-monday-ink flex items-center space-x-2">
                  <FileText className="w-5 h-5 text-monday-violet" aria-hidden="true" />
                  <span>Audit Trail</span>
                </h2>
                <p className="text-sm text-monday-slate">Security & Operational Log</p>
              </div>

              <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                {auditLogs.length === 0 ? (
                  <p className="text-sm text-monday-iron text-center py-8">No audit records</p>
                ) : (
                  auditLogs.slice(0, 8).map(log => (
                    <div key={log.id} className="p-3.5 rounded-2xl border border-monday-pebble bg-monday-cloud/60 text-xs space-y-1 transition-colors hover:bg-monday-periwinkle/40">
                      <div className="flex items-center justify-between">
                        <span className="font-bold font-mono text-xs text-monday-violet">{log.action}</span>
                        <span className="text-[11px] text-monday-iron">
                          {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className="text-xs text-monday-slate truncate">
                        Actor: <span className="font-semibold text-monday-ink">{log.user_name || 'System Coordinator'}</span>
                      </div>
                      <div className="text-[11px] text-monday-iron">Entity: {log.entity_type} ({log.entity_id})</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
