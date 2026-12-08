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
    <div className="animate-spin rounded-full h-9 w-9 p-0.5 prism-mark" aria-hidden="true">
      <div className="h-full w-full rounded-full bg-monday-cloud"></div>
    </div>
    <p className="text-xs text-monday-slate font-medium">{label}</p>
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
    <div className="min-h-screen bg-monday-cloud text-monday-ink flex flex-col font-sans overflow-x-hidden">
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
                <div className="flex flex-wrap items-center justify-between gap-4 bg-monday-snow px-6 py-4 rounded-3xl border border-monday-mist text-xs shadow-monday">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-medium text-monday-slate">Signed in as:</span>
                    <span className="pill-status bg-monday-wash text-monday-violet font-bold">
                      {ROLE_DISPLAY[currentUser.role] || currentUser.role}
                    </span>
                    <span className="text-monday-fog hidden sm:inline" aria-hidden="true">•</span>
                    <span className="text-monday-ink font-medium hidden sm:inline">{currentUser.full_name} ({currentUser.email})</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button onClick={() => setViewMode('LOGIN')} className="btn-secondary !px-4 !py-1.5 !text-xs">
                      Switch Role
                    </button>
                    <button onClick={() => setViewMode('HOME')} className="px-3 py-1.5 rounded-full text-monday-violet hover:underline font-medium whitespace-nowrap">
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

      <footer className="bg-monday-snow border-t border-monday-mist mt-16">
        <div className="prism-divider w-full opacity-75" aria-hidden="true"></div>
        <div className="w-full px-4 sm:px-8 lg:px-12 py-6 flex flex-col sm:flex-row justify-between items-center text-xs text-monday-slate gap-3">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
            <span className="font-display font-bold text-monday-ink text-sm tracking-tight">EventSphere</span>
            <span aria-hidden="true">•</span>
            <span>Lovely Professional University (LPU) Pilot</span>
            <span className="pill-status bg-monday-cloud text-monday-slate border border-monday-pebble">v1.0.0</span>
          </div>
          <div className="text-monday-iron text-center sm:text-right">
            OR-Tools CP-SAT Optimization • SHA-256 Verifiable Duty Records
          </div>
        </div>
      </footer>
    </div>
  );
}
