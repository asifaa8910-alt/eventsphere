import React, { useState, useEffect, useCallback } from 'react';
import {
  Users, Calendar, Clock, Award, ShieldAlert, Building, CheckCircle2, FileText,
  ArrowUpRight, Video, Plus, ShieldCheck, Settings, Database, Plug, UserCheck,
  UserX, Trash2, Pencil, Download, Upload, Lock
} from 'lucide-react';
import api from '../services/api.js';
import InterviewsMeetingsPanel from './InterviewsMeetingsPanel.jsx';
import StatusBanner from '../components/ui/StatusBanner.jsx';
import CreateEventModal from '../components/events/CreateEventModal.jsx';

export default function AdminView({ currentUser }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [events, setEvents] = useState([]);
  const [permissions, setPermissions] = useState({});
  const [settings, setSettings] = useState(null);
  const [integrations, setIntegrations] = useState(null);
  const [securitySummary, setSecuritySummary] = useState(null);
  const [integrationTestResult, setIntegrationTestResult] = useState(null);

  const [loading, setLoading] = useState(true);
  const [showCreateEventModal, setShowCreateEventModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [newUserForm, setNewUserForm] = useState({
    full_name: '',
    email: '',
    password: 'Password@123',
    role: 'VOLUNTEER',
    department_id: 'dept-scse'
  });
  const [newClubForm, setNewClubForm] = useState({ name: '', code: '', category: 'Student Club', lead_name: '' });

  const loadAdminData = useCallback(() => {
    return Promise.all([
      api.getUniversityOverview(),
      api.getAuditLogs(),
      api.getUsers(),
      api.getDepartments(),
      api.getEvents(),
      api.getPermissions(),
      api.getGlobalSettings(),
      api.getIntegrations(),
      api.getSecuritySummary()
    ])
      .then(([ovRes, audRes, usrRes, deptRes, evtRes, permRes, setRes, intRes, secRes]) => {
        if (ovRes.success) setOverview(ovRes.data);
        if (audRes.success) setAuditLogs(audRes.data);
        if (usrRes.success) setUsers(usrRes.data);
        if (deptRes.success) setDepartments(deptRes.data);
        if (evtRes.success) setEvents(evtRes.data);
        if (permRes.success) setPermissions(permRes.data);
        if (setRes.success) setSettings(setRes.data);
        if (intRes.success) setIntegrations(intRes.data);
        if (secRes.success) setSecuritySummary(secRes.data);
      })
      .catch(err => console.error('Failed to load admin overview:', err));
  }, []);

  useEffect(() => {
    loadAdminData().finally(() => setLoading(false));
  }, [loadAdminData]);

  const handleRestoreFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await api.restoreBackup(parsed);
      if (res.success) {
        setFeedback({ type: 'success', message: 'Database snapshot restored cleanly.' });
        loadAdminData();
      }
    } catch (err) {
      setFeedback({ type: 'error', message: `Restore failed: ${err.message}` });
    } finally {
      e.target.value = '';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-camp-linen border-t-camp-orange"></div>
      </div>
    );
  }

  const metrics = overview?.metrics || {};
  const kpis = [
    { label: 'Registered Volunteers', value: metrics.total_registered_volunteers || 4, note: 'Verified student profiles', icon: Users, noteIcon: ArrowUpRight },
    { label: 'Active Campus Events', value: metrics.active_events || 2, note: 'Flagship Fests & Conclaves', icon: Calendar },
    { label: 'Verified Duty Hours', value: `${metrics.total_verified_duty_hours || 54.0} hrs`, note: 'SHA-256 duty hashes verified', icon: Clock, noteIcon: CheckCircle2 },
    { label: 'Student Satisfaction', value: `${metrics.average_student_rating || 4.8} / 5.0`, note: 'Post-event peer & staff ratings', icon: Award }
  ];

  return (
    <div className="space-y-8 animate-fade-up">
      <StatusBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="banner-editorial">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <span className="pill-camp bg-camp-orange text-white mb-2">
              <ShieldAlert className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
              Super Admin & Apex Governance
            </span>
            <h1 className="text-2xl sm:text-[29px] font-semibold tracking-[-0.52px] text-camp-ink">
              Lovely Professional University — System Administration
            </h1>
            <p className="text-camp-slate text-[15px] mt-1.5 max-w-2xl">
              Full CRUD governance, user suspension, custom RBAC permissions, security monitoring, global settings, and database backup/restore.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <span className="pill-camp bg-camp-cream text-camp-ember px-3.5 py-1.5">
              Single-Tenant Mode: LPU Campus
            </span>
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
      </div>

      <div className="flex flex-wrap gap-2 border-b border-camp-linen pb-4" role="tablist" aria-label="Administration sections">
        {[
          { id: 'overview', label: 'Overview & Audits', icon: Building },
          { id: 'users', label: 'Users & RBAC Permissions', icon: ShieldCheck },
          { id: 'crud', label: 'Clubs & Events CRUD', icon: Database },
          { id: 'system', label: 'Settings, Security & Backup', icon: Settings },
          { id: 'meetings', label: 'Council Meetings', icon: Video }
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
                        <td className="py-3.5 px-3.5"><span className="pill-camp font-mono bg-camp-fog text-camp-ink">{d.code}</span></td>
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
                  <span>System Audit Trail</span>
                </h2>
                <p className="text-sm text-camp-slate">Security & Operational Log</p>
              </div>

              <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                {auditLogs.length === 0 ? (
                  <p className="text-sm text-camp-ash text-center py-8">No audit records</p>
                ) : (
                  auditLogs.slice(0, 12).map(log => (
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

      {activeTab === 'users' && (
        <div className="space-y-6">
          {/* Create & Manage Users */}
          <div className="card-camp border border-camp-linen space-y-4">
            <h2 className="text-[20px] font-semibold text-camp-ink">User Management & Account Activation / Suspension</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api.createAdminUser(newUserForm);
                  setFeedback({ type: 'success', message: `Created user ${newUserForm.full_name}.` });
                  setNewUserForm({ full_name: '', email: '', password: 'Password@123', role: 'VOLUNTEER', department_id: 'dept-scse' });
                  loadAdminData();
                } catch (err) {
                  setFeedback({ type: 'error', message: err.message });
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-sm"
            >
              <input
                type="text"
                required
                aria-label="New user full name"
                placeholder="Full Name *"
                value={newUserForm.full_name}
                onChange={e => setNewUserForm({ ...newUserForm, full_name: e.target.value })}
                className="input-camp"
              />
              <input
                type="email"
                required
                aria-label="New user email"
                placeholder="Email *"
                value={newUserForm.email}
                onChange={e => setNewUserForm({ ...newUserForm, email: e.target.value })}
                className="input-camp"
              />
              <select
                aria-label="New user role"
                value={newUserForm.role}
                onChange={e => setNewUserForm({ ...newUserForm, role: e.target.value })}
                className="input-camp"
              >
                <option value="VOLUNTEER">VOLUNTEER</option>
                <option value="EVENT_COORDINATOR">EVENT_COORDINATOR</option>
                <option value="DEPT_ADMIN">DEPT_ADMIN</option>
                <option value="SUPER_ADMIN">SUPER_ADMIN</option>
              </select>
              <select
                aria-label="New user department"
                value={newUserForm.department_id}
                onChange={e => setNewUserForm({ ...newUserForm, department_id: e.target.value })}
                className="input-camp"
              >
                {departments.map(d => <option key={d.id} value={d.id}>{d.code}</option>)}
              </select>
              <button type="submit" className="btn-primary !py-2 !text-xs">Add User</button>
            </form>

            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left text-sm">
                <thead className="bg-camp-fog text-camp-slate font-medium border-b border-camp-linen text-xs uppercase tracking-[0.3px]">
                  <tr>
                    <th scope="col" className="py-3 px-3.5">User</th>
                    <th scope="col" className="py-3 px-3.5">Role (RBAC)</th>
                    <th scope="col" className="py-3 px-3.5">Status</th>
                    <th scope="col" className="py-3 px-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-camp-linen">
                  {users.map(u => (
                    <tr key={u.id} className="hover:bg-camp-fog/70">
                      <td className="py-3 px-3.5">
                        <div className="font-medium text-camp-ink">{u.full_name}</div>
                        <div className="text-xs text-camp-slate font-mono">{u.email}</div>
                      </td>
                      <td className="py-3 px-3.5">
                        <select
                          aria-label={`Role for ${u.full_name}`}
                          value={u.role}
                          onChange={async (e) => {
                            await api.updateAdminUser(u.id, { role: e.target.value });
                            setFeedback({ type: 'success', message: `Updated role for ${u.full_name}.` });
                            loadAdminData();
                          }}
                          className="input-camp !py-1.5 !text-xs max-w-[180px]"
                        >
                          <option value="VOLUNTEER">VOLUNTEER</option>
                          <option value="EVENT_COORDINATOR">EVENT_COORDINATOR</option>
                          <option value="DEPT_ADMIN">DEPT_ADMIN</option>
                          <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                        </select>
                      </td>
                      <td className="py-3 px-3.5">
                        <span className={`pill-camp ${u.is_active !== false ? 'bg-camp-pulse text-white' : 'bg-camp-alert text-white'}`}>
                          {u.is_active !== false ? 'ACTIVE' : 'SUSPENDED'}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={u.id === currentUser.id}
                            onClick={async () => {
                              try {
                                await api.setAdminUserStatus(u.id, u.is_active === false);
                                setFeedback({ type: 'info', message: `${u.full_name} ${u.is_active === false ? 'activated' : 'suspended'}.` });
                                loadAdminData();
                              } catch (err) {
                                setFeedback({ type: 'error', message: err.message });
                              }
                            }}
                            className="btn-secondary !px-3 !py-1 !text-xs disabled:opacity-40"
                          >
                            {u.is_active === false ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
                            <span>{u.is_active === false ? 'Activate' : 'Suspend'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={u.id === currentUser.id}
                            onClick={async () => {
                              if (!window.confirm(`Delete user ${u.full_name}?`)) return;
                              try {
                                await api.deleteAdminUser(u.id);
                                loadAdminData();
                              } catch (err) {
                                setFeedback({ type: 'error', message: err.message });
                              }
                            }}
                            className="px-3 py-1 rounded-full bg-camp-alert/10 text-camp-alert text-xs font-medium hover:bg-camp-alert/20 disabled:opacity-40"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Custom Role Permissions */}
          <div className="card-camp border border-camp-linen space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-2 pb-3 border-b border-camp-linen">
              <div>
                <h2 className="text-[20px] font-semibold text-camp-ink">Custom RBAC Role Permissions</h2>
                <p className="text-sm text-camp-slate">Configure granular capabilities for each platform role</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await api.updatePermissions(permissions);
                  setFeedback({ type: 'success', message: 'Custom RBAC permissions saved.' });
                }}
                className="btn-primary !px-4 !py-2 !text-xs"
              >
                Save Role Permissions
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(permissions).map(([roleKey, caps]) => (
                <div key={roleKey} className="p-4 rounded-xl bg-camp-fog border border-camp-linen space-y-2.5">
                  <div className="font-semibold text-sm text-camp-ink">{roleKey}</div>
                  <div className="space-y-1.5 text-xs">
                    {Object.entries(caps).map(([capKey, enabled]) => (
                      <label key={capKey} className="flex items-center justify-between gap-2 cursor-pointer py-1">
                        <span className="text-camp-slate font-mono">{capKey}</span>
                        <input
                          type="checkbox"
                          checked={Boolean(enabled)}
                          onChange={(e) => {
                            setPermissions(prev => ({
                              ...prev,
                              [roleKey]: { ...prev[roleKey], [capKey]: e.target.checked }
                            }));
                          }}
                          className="h-4 w-4 accent-[#ff6b1a]"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'crud' && (
        <div className="space-y-6">
          {/* Clubs CRUD */}
          <div className="card-camp border border-camp-linen space-y-4">
            <h2 className="text-[20px] font-semibold text-camp-ink">Clubs & Departments CRUD</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api.createDepartment(newClubForm);
                  setNewClubForm({ name: '', code: '', category: 'Student Club', lead_name: '' });
                  setFeedback({ type: 'success', message: 'Club / department created.' });
                  loadAdminData();
                } catch (err) {
                  setFeedback({ type: 'error', message: err.message });
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-sm"
            >
              <input type="text" required placeholder="Club / Dept Name *" value={newClubForm.name} onChange={e => setNewClubForm({ ...newClubForm, name: e.target.value })} className="input-camp" />
              <input type="text" required placeholder="Unique Code *" value={newClubForm.code} onChange={e => setNewClubForm({ ...newClubForm, code: e.target.value })} className="input-camp" />
              <input type="text" placeholder="Category" value={newClubForm.category} onChange={e => setNewClubForm({ ...newClubForm, category: e.target.value })} className="input-camp" />
              <input type="text" placeholder="Faculty / Lead Name" value={newClubForm.lead_name} onChange={e => setNewClubForm({ ...newClubForm, lead_name: e.target.value })} className="input-camp" />
              <button type="submit" className="btn-primary !py-2 !text-xs">Add Club</button>
            </form>

            <div className="divide-y divide-camp-linen">
              {departments.map(d => (
                <div key={d.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div>
                    <div className="font-semibold text-camp-ink">{d.name} <span className="pill-camp font-mono bg-camp-fog text-camp-slate ml-1">{d.code}</span></div>
                    <div className="text-xs text-camp-slate">{d.category} • {d.events_count || 0} events</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const nextName = window.prompt('Update club/department name:', d.name);
                        if (!nextName?.trim()) return;
                        await api.updateDepartment(d.id, { name: nextName.trim() });
                        loadAdminData();
                      }}
                      className="btn-secondary !px-3 !py-1 !text-xs"
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Delete "${d.name}"?`)) return;
                        await api.deleteDepartment(d.id);
                        loadAdminData();
                      }}
                      className="px-3 py-1 rounded-full bg-camp-alert/10 text-camp-alert text-xs font-medium hover:bg-camp-alert/20"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Events CRUD */}
          <div className="card-camp border border-camp-linen space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[20px] font-semibold text-camp-ink">All Events CRUD</h2>
              <button type="button" onClick={() => { setEditingEvent(null); setShowCreateEventModal(true); }} className="btn-primary !px-3.5 !py-1.5 !text-xs">
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Create Event</span>
              </button>
            </div>
            <div className="divide-y divide-camp-linen">
              {events.map(ev => (
                <div key={ev.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div>
                    <div className="font-semibold text-camp-ink">{ev.title}</div>
                    <div className="text-xs text-camp-slate">{ev.venue_name} • {ev.status}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEvent(ev);
                        setShowCreateEventModal(true);
                      }}
                      className="btn-secondary !px-3 !py-1 !text-xs"
                    >
                      <Pencil className="w-3 h-3" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Delete event "${ev.title}"?`)) return;
                        await api.deleteEvent(ev.id);
                        loadAdminData();
                      }}
                      className="px-3 py-1 rounded-full bg-camp-alert/10 text-camp-alert text-xs font-medium hover:bg-camp-alert/20"
                    >
                      <Trash2 className="w-3 h-3 inline mr-1" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'system' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Global Settings */}
          {settings && (
            <div className="card-camp border border-camp-linen space-y-4">
              <h2 className="text-[20px] font-semibold text-camp-ink flex items-center gap-2">
                <Settings className="w-5 h-5 text-camp-orange" aria-hidden="true" />
                <span>Global Platform Settings</span>
              </h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await api.updateGlobalSettings(settings);
                  setFeedback({ type: 'success', message: 'Global settings updated.' });
                }}
                className="space-y-3.5 text-sm"
              >
                <div>
                  <label htmlFor="gs-campus" className="font-medium text-camp-ink block mb-1">Institution / Campus Name</label>
                  <input id="gs-campus" type="text" value={settings.campus_name || ''} onChange={e => setSettings({ ...settings, campus_name: e.target.value })} className="input-camp" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="gs-cap" className="font-medium text-camp-ink block mb-1">Max Weekly Volunteer Hours</label>
                    <input id="gs-cap" type="number" min="1" value={settings.max_weekly_duty_hours ?? 20} onChange={e => setSettings({ ...settings, max_weekly_duty_hours: Number(e.target.value) })} className="input-camp" />
                  </div>
                  <div>
                    <label htmlFor="gs-term" className="font-medium text-camp-ink block mb-1">Academic Term</label>
                    <input id="gs-term" type="text" value={settings.academic_term || ''} onChange={e => setSettings({ ...settings, academic_term: e.target.value })} className="input-camp" />
                  </div>
                </div>
                <div className="space-y-2 pt-1 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={Boolean(settings.allow_self_registration)} onChange={e => setSettings({ ...settings, allow_self_registration: e.target.checked })} className="accent-[#ff6b1a]" />
                    <span>Allow Student Self-Registration</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={Boolean(settings.require_qr_checkin)} onChange={e => setSettings({ ...settings, require_qr_checkin: e.target.checked })} className="accent-[#ff6b1a]" />
                    <span>Enforce QR Token Check-In for Duty Verification</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={Boolean(settings.auto_reminders_enabled)} onChange={e => setSettings({ ...settings, auto_reminders_enabled: e.target.checked })} className="accent-[#ff6b1a]" />
                    <span>Enable Automated Shift & Recruitment Reminders</span>
                  </label>
                </div>
                <button type="submit" className="btn-primary !px-4 !py-2 !text-xs">Save Global Settings</button>
              </form>
            </div>
          )}

          {/* Database Backup & Recovery */}
          <div className="card-camp border border-camp-linen space-y-4">
            <h2 className="text-[20px] font-semibold text-camp-ink flex items-center gap-2">
              <Database className="w-5 h-5 text-camp-orange" aria-hidden="true" />
              <span>Database Backup & Recovery</span>
            </h2>
            <p className="text-sm text-camp-slate">Export a full JSON snapshot of the EventSphere database or restore from a prior backup file.</p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => api.downloadBackup().catch(err => setFeedback({ type: 'error', message: err.message }))}
                className="btn-primary !px-4 !py-2 !text-xs"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download Full Backup (.json)</span>
              </button>

              <label className="btn-secondary !px-4 !py-2 !text-xs cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-camp-orange" aria-hidden="true" />
                <span>Restore From Backup</span>
                <input type="file" accept="application/json" onChange={handleRestoreFile} className="sr-only" />
              </label>
            </div>

            {securitySummary && (
              <div className="pt-4 border-t border-camp-linen space-y-3">
                <h3 className="text-base font-semibold text-camp-ink flex items-center gap-2">
                  <Lock className="w-4 h-4 text-camp-orange" aria-hidden="true" />
                  <span>System Security Monitoring</span>
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-camp-fog"><div className="text-camp-slate">Active Users</div><div className="text-lg font-semibold text-camp-ink">{securitySummary.active_users}</div></div>
                  <div className="p-3 rounded-lg bg-camp-fog"><div className="text-camp-slate">Suspended</div><div className="text-lg font-semibold text-camp-alert">{securitySummary.suspended_users}</div></div>
                  <div className="p-3 rounded-lg bg-camp-fog"><div className="text-camp-slate">Failed Logins</div><div className="text-lg font-semibold text-camp-orange">{securitySummary.failed_login_events}</div></div>
                  <div className="p-3 rounded-lg bg-camp-fog"><div className="text-camp-slate">Verified Hashes</div><div className="text-lg font-semibold text-camp-pulse">{securitySummary.verified_duty_hashes}</div></div>
                </div>
              </div>
            )}
          </div>

          {/* Third-Party Integrations */}
          {integrations && (
            <div className="lg:col-span-2 card-camp border border-camp-linen space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div>
                  <h2 className="text-[20px] font-semibold text-camp-ink flex items-center gap-2">
                    <Plug className="w-5 h-5 text-camp-orange" aria-hidden="true" />
                    <span>Third-Party Integrations & Microservices</span>
                  </h2>
                  <p className="text-sm text-camp-slate">Configure Google OR-Tools solver endpoint, campus webhook relays, SMTP, and UMS Duty Leave sync</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await api.testIntegrations();
                    if (res.success) setIntegrationTestResult(res.data);
                  }}
                  className="btn-secondary !px-4 !py-2 !text-xs"
                >
                  Run Health & Connection Test
                </button>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await api.updateIntegrations(integrations);
                  setFeedback({ type: 'success', message: 'Integration settings saved.' });
                }}
                className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm"
              >
                <div>
                  <label htmlFor="int-opt" className="font-medium text-camp-ink block mb-1">OR-Tools Solver URL</label>
                  <input id="int-opt" type="url" value={integrations.optimizer_url || ''} onChange={e => setIntegrations({ ...integrations, optimizer_url: e.target.value })} className="input-camp" />
                </div>
                <div>
                  <label htmlFor="int-hook" className="font-medium text-camp-ink block mb-1">Event Webhook URL</label>
                  <input id="int-hook" type="url" placeholder="https://hooks.campus.edu/..." value={integrations.webhook_url || ''} onChange={e => setIntegrations({ ...integrations, webhook_url: e.target.value })} className="input-camp" />
                </div>
                <div>
                  <label htmlFor="int-smtp" className="font-medium text-camp-ink block mb-1">SMTP Mail Relay Host</label>
                  <input id="int-smtp" type="text" value={integrations.smtp_relay_host || ''} onChange={e => setIntegrations({ ...integrations, smtp_relay_host: e.target.value })} className="input-camp" />
                </div>
                <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-4 text-xs">
                    <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={Boolean(integrations.webhook_enabled)} onChange={e => setIntegrations({ ...integrations, webhook_enabled: e.target.checked })} className="accent-[#ff6b1a]" />Webhook Relay Active</label>
                    <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={Boolean(integrations.smtp_enabled)} onChange={e => setIntegrations({ ...integrations, smtp_enabled: e.target.checked })} className="accent-[#ff6b1a]" />SMTP Relay Active</label>
                    <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={Boolean(integrations.ums_sync_enabled)} onChange={e => setIntegrations({ ...integrations, ums_sync_enabled: e.target.checked })} className="accent-[#ff6b1a]" />UMS Duty Leave Sync</label>
                  </div>
                  <button type="submit" className="btn-primary !px-4 !py-2 !text-xs">Save Integrations</button>
                </div>
              </form>

              {integrationTestResult && (
                <div className="p-3.5 rounded-xl bg-camp-fog text-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div><strong>Optimizer:</strong> {integrationTestResult.optimizer_status}</div>
                  <div><strong>Database:</strong> {integrationTestResult.database_status}</div>
                  <div><strong>Webhook:</strong> {integrationTestResult.webhook_configured ? 'Configured' : 'Not configured'}</div>
                </div>
              )}
            </div>
          )}
        </div>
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
            setShowCreateEventModal(false);
            setEditingEvent(null);
            setFeedback({ type: 'success', message: `${editingEvent ? 'Updated' : 'Created'} event "${savedEvent.title}".` });
            loadAdminData();
          }}
        />
      )}
    </div>
  );
}
