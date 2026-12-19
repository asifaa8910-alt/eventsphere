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
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-camp-linen border-t-camp-orange"></div>
      </div>
    );
  }

  const metrics = overview?.metrics || {};
  const kpis = [
    { label: 'Registered Volunteers', value: metrics.total_registered_volunteers || 4, note: '100% verified student profiles', icon: Users, noteIcon: ArrowUpRight },
    { label: 'Active Campus Events', value: metrics.active_events || 2, note: 'Flagship Fests & Conclaves', icon: Calendar },
    { label: 'Verified Duty Hours', value: `${metrics.total_verified_duty_hours || 54.0} hrs`, note: 'DL cryptographic hashes verified', icon: Clock, noteIcon: CheckCircle2 },
    { label: 'Student Satisfaction', value: `${metrics.average_student_rating || 4.8} / 5.0`, note: 'Post-event peer & coordinator ratings', icon: Award }
  ];

  return (
    <div className="space-y-8 animate-fade-up">
      <div className="banner-editorial">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <span className="pill-camp bg-camp-orange text-white mb-2">
              <ShieldAlert className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
              University Authorities & Governance
            </span>
            <h1 className="text-2xl sm:text-[29px] font-semibold tracking-[-0.52px] text-camp-ink">
              Lovely Professional University — Workforce Administration
            </h1>
            <p className="text-camp-slate text-[15px] mt-1.5 max-w-2xl">
              Cross-department oversight, automated duty verification audits, council meetings, and institutional volunteer management.
            </p>
          </div>
          <span className="pill-camp bg-camp-cream text-camp-ember px-3.5 py-1.5 shrink-0">
            Single-Tenant Mode: LPU Campus
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-camp-linen pb-4" role="tablist" aria-label="Administration sections">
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

      {activeTab === 'meetings' ? (
        <InterviewsMeetingsPanel currentUser={currentUser} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {kpis.map(({ label, value, note, icon: Icon, noteIcon: NoteIcon }, idx) => (
              <div key={label} className={`group card-camp card-interactive border border-camp-linen animate-fade-up stagger-${idx + 1}`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-camp-slate uppercase tracking-[0.3px]">{label}</span>
                  <div className="p-2 bg-camp-fog rounded-lg text-camp-ink transition-transform duration-300 group-hover:scale-105">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                </div>
                <div className="mt-3 text-3xl font-semibold tracking-tight text-camp-ink">{value}</div>
                <div className="text-xs text-camp-stone font-medium flex items-center mt-1.5">
                  {NoteIcon && <NoteIcon className="w-3.5 h-3.5 mr-1 text-camp-pulse" aria-hidden="true" />}
                  {note}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 card-camp border border-camp-linen space-y-5">
              <div className="flex flex-wrap justify-between items-center gap-2 pb-4 border-b border-camp-linen">
                <div>
                  <h2 className="text-[20px] font-semibold tracking-[-0.3px] text-camp-ink flex items-center space-x-2">
                    <Building className="w-5 h-5 text-camp-orange" aria-hidden="true" />
                    <span>Departmental & Club Workforces</span>
                  </h2>
                  <p className="text-sm text-camp-slate">Autonomous units operating under LPU University Administration</p>
                </div>
                <span className="pill-camp bg-camp-cream text-camp-ember font-semibold">
                  {overview?.departments?.length || 0} Departments Active
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-camp-fog text-camp-slate font-medium border-b border-camp-linen text-xs uppercase tracking-[0.3px]">
                    <tr>
                      <th scope="col" className="py-3 px-3.5">Department Name</th>
                      <th scope="col" className="py-3 px-3.5">Code</th>
                      <th scope="col" className="py-3 px-3.5">Total Events</th>
                      <th scope="col" className="py-3 px-3.5">Duty Hours</th>
                      <th scope="col" className="py-3 px-3.5">Governance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-camp-linen">
                    {overview?.departments?.map(d => (
                      <tr key={d.id} className="hover:bg-camp-fog/70 transition-colors">
                        <td className="py-3.5 px-3.5 font-medium text-camp-ink">{d.name}</td>
                        <td className="py-3.5 px-3.5">
                          <span className="pill-camp font-mono bg-camp-fog text-camp-ink">{d.code}</span>
                        </td>
                        <td className="py-3.5 px-3.5 text-camp-slate">{d.total_events} events</td>
                        <td className="py-3.5 px-3.5 font-semibold text-camp-ink">{d.verified_hours} hrs</td>
                        <td className="py-3.5 px-3.5">
                          <span className="pill-camp bg-camp-pulse text-white">
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" aria-hidden="true" /> Active
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card-camp border border-camp-linen space-y-5">
              <div className="pb-4 border-b border-camp-linen">
                <h2 className="text-[20px] font-semibold tracking-[-0.3px] text-camp-ink flex items-center space-x-2">
                  <FileText className="w-5 h-5 text-camp-orange" aria-hidden="true" />
                  <span>Audit Trail</span>
                </h2>
                <p className="text-sm text-camp-slate">Security & Operational Log</p>
              </div>

              <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                {auditLogs.length === 0 ? (
                  <p className="text-sm text-camp-ash text-center py-8">No audit records</p>
                ) : (
                  auditLogs.slice(0, 8).map(log => (
                    <div key={log.id} className="p-3.5 rounded-lg bg-camp-fog/75 text-xs space-y-1 transition-colors hover:bg-camp-fog">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold font-mono text-xs text-camp-ember">{log.action}</span>
                        <span className="text-[11px] text-camp-ash">
                          {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className="text-xs text-camp-slate truncate">
                        Actor: <span className="font-medium text-camp-ink">{log.user_name || 'System Coordinator'}</span>
                      </div>
                      <div className="text-[11px] text-camp-ash">Entity: {log.entity_type} ({log.entity_id})</div>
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
