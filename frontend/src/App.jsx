import React, { Suspense, lazy, useState, useEffect } from 'react';
import Header from './components/layout/Header.jsx';
import HomePage from './pages/HomePage.jsx';
import api from './services/api.js';

const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const AdminView = lazy(() => import('./pages/AdminView.jsx'));
const DeptAdminView = lazy(() => import('./pages/DeptAdminView.jsx'));
const CoordinatorView = lazy(() => import('./pages/CoordinatorView.jsx'));
const VolunteerView = lazy(() => import('./pages/VolunteerView.jsx'));

const ROLE_DISPLAY = {
  VOLUNTEER: 'Student',
  EVENT_COORDINATOR: 'Coordinator',
  DEPT_ADMIN: 'Dean',
  SUPER_ADMIN: 'Authorities'
};

const PageLoader = ({ label = 'Loading workspace...' }) => (
  <div className="flex flex-col items-center justify-center min-h-[360px] space-y-3" role="status" aria-live="polite">
    <div className="animate-spin rounded-full h-8 w-8 border-2 border-camp-linen border-t-camp-orange" aria-hidden="true"></div>
    <p className="text-xs text-camp-slate font-medium">{label}</p>
  </div>
);

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('HOME');
  const [loginInitialRole, setLoginInitialRole] = useState('VOLUNTEER');
  const [theme, setTheme] = useState(() => localStorage.getItem('eventsphere_theme') || 'light');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('eventsphere_theme', theme);
  }, [theme]);

  useEffect(() => {
    const token = localStorage.getItem('eventsphere_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api.getMe()
      .then(res => (res.success && res.data ? setCurrentUser(res.data) : api.logout()))
      .catch(() => api.logout())
      .finally(() => setLoading(false));
  }, []);

  const openLoginForRole = (roleId = 'VOLUNTEER') => {
    if (currentUser && currentUser.role === roleId) {
      setViewMode('CONSOLE');
      return;
    }
    setLoginInitialRole(roleId);
    setViewMode('LOGIN');
  };

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
    setViewMode('CONSOLE');
  };

  const handleLogout = () => {
    api.logout();
    setCurrentUser(null);
    setViewMode('LOGIN');
  };

  return (
    <div className="min-h-screen bg-camp-parchment text-camp-ink flex flex-col font-sans overflow-x-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 btn-primary !text-xs"
      >
        Skip to main content
      </a>

      <Header
        currentUser={currentUser}
        viewMode={viewMode}
        theme={theme}
        onToggleTheme={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
        onToggleView={(mode) => setViewMode(mode === 'CONSOLE' && !currentUser ? 'LOGIN' : mode)}
        onOpenLogin={(roleId) => {
          if (roleId) setLoginInitialRole(roleId);
          setViewMode('LOGIN');
        }}
        onLogout={handleLogout}
      />

      <main id="main-content" tabIndex={-1} className="flex-1 w-full px-4 sm:px-8 lg:px-12 py-8 sm:py-10 focus:outline-none">
        {loading ? (
          <PageLoader label="Restoring EventSphere session..." />
        ) : (
          <Suspense fallback={<PageLoader />}>
            {viewMode === 'HOME' ? (
              <HomePage onSelectRole={(role) => openLoginForRole(role)} />
            ) : viewMode === 'LOGIN' || !currentUser ? (
              <LoginPage
                initialRole={loginInitialRole}
                onLoginSuccess={handleLoginSuccess}
                onBackHome={() => setViewMode('HOME')}
              />
            ) : (
              <div className="space-y-8 animate-fade-up">
                <div className="flex flex-wrap items-center justify-between gap-4 card-camp !py-3.5 !px-5 text-sm">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-medium text-camp-slate">Signed in as</span>
                    <span className="pill-camp bg-camp-cream text-camp-ember font-semibold">
                      {ROLE_DISPLAY[currentUser.role] || currentUser.role}
                    </span>
                    <span className="text-camp-ash hidden sm:inline" aria-hidden="true">•</span>
                    <span className="text-camp-ink font-medium hidden sm:inline">{currentUser.full_name} ({currentUser.email})</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button onClick={() => setViewMode('LOGIN')} className="btn-secondary !px-3.5 !py-1.5 !text-xs">
                      Switch Role
                    </button>
                    <button onClick={() => setViewMode('HOME')} className="btn-secondary !px-3.5 !py-1.5 !text-xs !text-camp-ink">
                      ← Campus Home
                    </button>
                  </div>
                </div>

                {currentUser.role === 'SUPER_ADMIN' && <AdminView currentUser={currentUser} />}
                {currentUser.role === 'DEPT_ADMIN' && <DeptAdminView currentUser={currentUser} />}
                {currentUser.role === 'EVENT_COORDINATOR' && <CoordinatorView currentUser={currentUser} />}
                {currentUser.role === 'VOLUNTEER' && <VolunteerView currentUser={currentUser} />}
              </div>
            )}
          </Suspense>
        )}
      </main>

      <footer className="bg-camp-paper border-t border-camp-linen mt-16">
        <div className="w-full px-4 sm:px-8 lg:px-12 py-6 flex flex-col sm:flex-row justify-between items-center text-xs text-camp-slate gap-3">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
            <span className="inline-flex h-6 w-6 rounded-md bg-camp-orange text-white items-center justify-center font-semibold text-xs" aria-hidden="true">E</span>
            <span className="font-semibold text-camp-ink text-sm tracking-tight">EventSphere</span>
            <span aria-hidden="true">•</span>
            <span>Lovely Professional University (LPU) Pilot</span>
            <span className="pill-camp bg-camp-fog text-camp-slate">v1.0.0</span>
          </div>
          <div className="text-camp-ash text-center sm:text-right">
            OR-Tools CP-SAT Optimization • SHA-256 Verifiable Duty Records
          </div>
        </div>
      </footer>
    </div>
  );
}
