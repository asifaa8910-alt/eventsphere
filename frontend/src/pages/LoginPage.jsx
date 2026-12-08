import React, { useState, useEffect } from 'react';
import {
  GraduationCap, Calendar, Building2, ShieldCheck, Lock, Mail,
  ArrowRight, Sparkles, UserPlus, CheckCircle2, AlertCircle, Eye, EyeOff, ArrowLeft
} from 'lucide-react';
import api from '../services/api.js';

const PORTAL_ROLES = [
  {
    id: 'VOLUNTEER',
    title: 'Student',
    subtitle: 'Volunteer & Applicant',
    badge: 'Student Portal',
    description: 'Browse campus events, apply for roles, attend interviews & meetings, and download SHA-256 duty slips.',
    icon: GraduationCap,
    pastel: 'bg-monday-mint/70 border-monday-violet ring-2 ring-monday-violet/25',
    demoEmail: 'rahul.12109845@lpu.in',
    demoPass: 'Volunteer@123',
    demoName: 'Rahul Sharma'
  },
  {
    id: 'EVENT_COORDINATOR',
    title: 'Coordinator',
    subtitle: 'Event & Club Coordinator',
    badge: 'Operations Console',
    description: 'Build event shifts, screen candidates, conduct interviews & meetings, run OR-Tools matching & live check-in.',
    icon: Calendar,
    pastel: 'bg-monday-periwinkle border-monday-violet ring-2 ring-monday-violet/25',
    demoEmail: 'coordinator.techfest@lpu.in',
    demoPass: 'Admin@123',
    demoName: 'Vikramaditya Rao'
  },
  {
    id: 'DEPT_ADMIN',
    title: 'Dean',
    subtitle: 'School / Dept Head',
    badge: 'Dean Oversight',
    description: 'Supervise departmental events, review student volunteer rosters, and host school-level briefing meetings.',
    icon: Building2,
    pastel: 'bg-monday-sky/70 border-monday-violet ring-2 ring-monday-violet/25',
    demoEmail: 'scse.head@lpu.in',
    demoPass: 'Admin@123',
    demoName: 'Prof. Harpreet Kaur'
  },
  {
    id: 'SUPER_ADMIN',
    title: 'Authorities',
    subtitle: 'DSO & University Admin',
    badge: 'Apex Governance',
    description: 'University-wide analytics, DSO club governance, audit trails, and inter-departmental council meetings.',
    icon: ShieldCheck,
    pastel: 'bg-monday-lavender border-monday-violet ring-2 ring-monday-violet/25',
    demoEmail: 'admin@lpu.in',
    demoPass: 'Admin@123',
    demoName: 'Dr. Ramesh Sharma'
  }
];

export default function LoginPage({ initialRole = 'VOLUNTEER', onLoginSuccess, onBackHome }) {
  const [selectedPersona, setSelectedPersona] = useState(initialRole || 'VOLUNTEER');
  const [authMode, setAuthMode] = useState('LOGIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [regForm, setRegForm] = useState({
    full_name: '',
    email: '',
    password: '',
    reg_no: '',
    phone: '',
    year_of_study: 2,
    bio: ''
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialRole && PORTAL_ROLES.some(r => r.id === initialRole)) {
      setSelectedPersona(initialRole);
    }
  }, [initialRole]);

  const activeRoleObj = PORTAL_ROLES.find(r => r.id === selectedPersona) || PORTAL_ROLES[0];

  const handleSelectPersona = (roleId) => {
    setSelectedPersona(roleId);
    setError('');
    if (roleId !== 'VOLUNTEER' && authMode === 'REGISTER') setAuthMode('LOGIN');
  };

  const fillDemoCredentials = () => {
    setAuthMode('LOGIN');
    setEmail(activeRoleObj.demoEmail);
    setPassword(activeRoleObj.demoPass);
    setError('');
  };

  const handleInstantDemoLogin = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.login(activeRoleObj.demoEmail, activeRoleObj.demoPass);
      onLoginSuccess(data.user);
    } catch (err) {
      setError(err.message || 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email || !password) {
      setError('Please enter your LPU email and password.');
      return;
    }

    setLoading(true);
    try {
      const data = await api.login(email.trim(), password);
      if (data.user.role !== selectedPersona) {
        const actualRole = PORTAL_ROLES.find(r => r.id === data.user.role);
        setError(`This account belongs to "${actualRole?.title || data.user.role}", not "${activeRoleObj.title}".`);
        api.logout();
        return;
      }
      onLoginSuccess(data.user);
    } catch (err) {
      setError(err.message || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!regForm.full_name || !regForm.email || !regForm.password) {
      setError('Full name, email, and password are required.');
      return;
    }

    setLoading(true);
    try {
      const data = await api.register(regForm);
      onLoginSuccess(data.user);
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card-monday p-6 sm:p-10 space-y-8 animate-fade-up">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-monday-pebble pb-5">
        <div className="flex items-center space-x-3">
          <div className="h-11 w-11 rounded-xl p-0.5 prism-mark">
            <div className="h-full w-full bg-monday-snow rounded-[10px] flex items-center justify-center font-bold text-base text-monday-ink">
              ES
            </div>
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-monday-ink">
              EventSphere <span className="hero-gradient-text font-semibold">Portal Login</span>
            </h1>
            <p className="text-sm text-monday-slate">Lovely Professional University • Identity & Role Gateway</p>
          </div>
        </div>

        {onBackHome && (
          <button onClick={onBackHome} className="btn-secondary !px-4 !py-2 !text-xs">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Campus Home</span>
          </button>
        )}
      </div>

      {/* Step 1: Role Picker */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-monday-violet">Step 1 of 2</span>
            <h2 className="text-xl sm:text-2xl font-semibold text-monday-ink">Who are you signing in as?</h2>
          </div>
          <span className="text-sm text-monday-slate hidden sm:inline">Select your LPU campus role to continue</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5" role="radiogroup" aria-label="Select campus role">
          {PORTAL_ROLES.map((role) => {
            const Icon = role.icon;
            const isSelected = selectedPersona === role.id;
            return (
              <button
                key={role.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleSelectPersona(role.id)}
                className={`group text-left p-6 rounded-3xl border transition-all duration-300 ${
                  isSelected
                    ? `${role.pastel} shadow-monday -translate-y-0.5`
                    : 'bg-monday-cloud/60 border-monday-mist hover:bg-monday-snow card-interactive'
                }`}
              >
                <div className="flex items-start justify-between mb-4">
                  <div className={`p-3 rounded-2xl transition-transform duration-300 group-hover:scale-110 ${isSelected ? 'bg-monday-violet text-white' : 'bg-monday-snow text-monday-ink border border-monday-pebble'}`} aria-hidden="true">
                    <Icon className="w-5 h-5" />
                  </div>
                  {isSelected && (
                    <span className="pill-status bg-monday-snow text-monday-violet font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                      Selected
                    </span>
                  )}
                </div>

                <div className="font-display font-semibold text-lg text-monday-ink">{role.title}</div>
                <div className="text-xs font-semibold text-monday-violet mb-2">{role.subtitle}</div>
                <p className="text-xs sm:text-[13px] text-monday-slate leading-relaxed line-clamp-3">{role.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: 50/50 Brand Panel + Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 banner-brand flex flex-col justify-between space-y-6">
          <div className="banner-mesh absolute inset-0 opacity-30 pointer-events-none" aria-hidden="true"></div>
          <div className="relative space-y-3">
            <span className="pill-status bg-white/20 text-white uppercase tracking-wider">{activeRoleObj.badge}</span>
            <h3 className="text-2xl font-semibold text-white">{activeRoleObj.title} Access Portal</h3>
            <p className="text-sm text-white/85 leading-relaxed">{activeRoleObj.description}</p>

            <div className="bg-white/15 rounded-2xl p-4 space-y-1 text-xs">
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/75">
                Pre-Seeded LPU {activeRoleObj.title} Account
              </div>
              <div className="font-bold text-white">{activeRoleObj.demoName}</div>
              <div className="font-mono text-[11px] text-monday-mint">{activeRoleObj.demoEmail}</div>
              <div className="font-mono text-[11px] text-white/80">Password: {activeRoleObj.demoPass}</div>
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <button
              type="button"
              onClick={handleInstantDemoLogin}
              disabled={loading}
              className="w-full py-2.5 px-5 rounded-full bg-white text-monday-violet hover:bg-monday-periwinkle font-bold text-xs transition flex items-center justify-center space-x-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>{loading ? 'Signing in...' : `Instant Sign In as ${activeRoleObj.title}`}</span>
            </button>

            <button
              type="button"
              onClick={fillDemoCredentials}
              className="w-full py-2 px-5 rounded-full border border-white/50 hover:bg-white/10 text-white font-medium text-xs transition"
            >
              Fill Credentials into Form
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 bg-monday-cloud/60 rounded-3xl border border-monday-mist p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-monday-pebble pb-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-monday-violet">Step 2 of 2</span>
              <h3 className="text-xl font-semibold text-monday-ink">
                {authMode === 'LOGIN' ? `Sign In as ${activeRoleObj.title}` : 'Create New Student Account'}
              </h3>
            </div>

            {selectedPersona === 'VOLUNTEER' && (
              <div className="flex p-1 bg-monday-snow rounded-full border border-monday-pebble text-xs font-medium">
                <button
                  type="button"
                  onClick={() => { setAuthMode('LOGIN'); setError(''); }}
                  className={`px-3.5 py-1 rounded-full transition ${authMode === 'LOGIN' ? 'bg-monday-violet text-white' : 'text-monday-slate'}`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode('REGISTER'); setError(''); }}
                  className={`px-3.5 py-1 rounded-full transition flex items-center space-x-1 ${authMode === 'REGISTER' ? 'bg-monday-violet text-white' : 'text-monday-slate'}`}
                >
                  <UserPlus className="w-3 h-3" />
                  <span>New Student</span>
                </button>
              </div>
            )}
          </div>

          {error && (
            <div role="alert" className="p-3 rounded-[6px] bg-monday-peony/60 border border-monday-cotton text-xs text-monday-ink flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 text-monday-violet shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {authMode === 'LOGIN' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4 text-sm">
              <div>
                <label htmlFor="login-email" className="block font-medium text-monday-ink mb-1.5">University Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-monday-iron absolute left-3 top-2.5" aria-hidden="true" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder={activeRoleObj.demoEmail}
                    className="input-monday !pl-9 !py-2.5"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="block font-medium text-monday-ink mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-monday-iron absolute left-3 top-2.5" aria-hidden="true" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="input-monday !pl-9 !pr-10 !py-2.5"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-monday-slate hover:text-monday-ink"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={loading} className="btn-primary w-full !py-3">
                <span>{loading ? 'Verifying Credentials...' : `Enter ${activeRoleObj.title} Workspace`}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-fullname" className="block font-medium text-monday-ink mb-1">Full Name *</label>
                  <input
                    id="reg-fullname"
                    type="text"
                    value={regForm.full_name}
                    onChange={e => setRegForm({ ...regForm, full_name: e.target.value })}
                    placeholder="e.g., Ananya Sharma"
                    className="input-monday"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="reg-no" className="block font-medium text-monday-ink mb-1">LPU Reg No</label>
                  <input
                    id="reg-no"
                    type="text"
                    value={regForm.reg_no}
                    onChange={e => setRegForm({ ...regForm, reg_no: e.target.value })}
                    placeholder="e.g., 12104567"
                    className="input-monday"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-email" className="block font-medium text-monday-ink mb-1">LPU Email *</label>
                  <input
                    id="reg-email"
                    type="email"
                    value={regForm.email}
                    onChange={e => setRegForm({ ...regForm, email: e.target.value })}
                    placeholder="student@lpu.in"
                    className="input-monday"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="reg-password" className="block font-medium text-monday-ink mb-1">Password *</label>
                  <input
                    id="reg-password"
                    type="password"
                    value={regForm.password}
                    onChange={e => setRegForm({ ...regForm, password: e.target.value })}
                    placeholder="Create a strong password"
                    className="input-monday"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-bio" className="block font-medium text-monday-ink mb-1">Skills & Bio</label>
                <textarea
                  id="reg-bio"
                  rows={2}
                  value={regForm.bio}
                  onChange={e => setRegForm({ ...regForm, bio: e.target.value })}
                  placeholder="Stage management, sound tech, registration desk, hospitality..."
                  className="input-monday"
                />
              </div>

              <button type="submit" disabled={loading} className="btn-primary w-full !py-3">
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>{loading ? 'Creating Profile...' : 'Register & Enter Student Portal'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
