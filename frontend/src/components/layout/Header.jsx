import React, { useState, useEffect, useRef } from 'react';
import { Bell, Home, LayoutDashboard, LogIn, LogOut, Sun, Moon, Menu, X } from 'lucide-react';
import api from '../../services/api.js';

const ROLE_META = {
  SUPER_ADMIN: { label: 'Authorities', badge: 'bg-camp-cream text-camp-ember' },
  DEPT_ADMIN: { label: 'Dean', badge: 'bg-camp-cream text-camp-ember' },
  EVENT_COORDINATOR: { label: 'Coordinator', badge: 'bg-camp-cream text-camp-ember' },
  VOLUNTEER: { label: 'Student', badge: 'bg-camp-fog text-camp-ink' }
};

export default function Header({ currentUser, viewMode, theme = 'light', onToggleTheme, onToggleView, onOpenLogin, onLogout }) {
  const [notifications, setNotifications] = useState([]);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const notifRef = useRef(null);

  useEffect(() => {
    if (!currentUser) {
      setNotifications([]);
      return;
    }
    api.getNotifications().then(res => {
      if (res.success) setNotifications(res.data || []);
    }).catch(() => {});
  }, [currentUser]);

  useEffect(() => {
    if (!showNotifMenu) return;
    const onKeyDown = (e) => e.key === 'Escape' && setShowNotifMenu(false);
    const onClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotifMenu(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onClickOutside);
    };
  }, [showNotifMenu]);

  const markAsRead = async (id) => {
    try {
      await api.markNotificationRead(id);
      setNotifications(prev => prev.map(n => (n.id === id ? { ...n, is_read: true } : n)));
    } catch {
      // Ignore transient read error
    }
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;
  const roleInfo = currentUser ? ROLE_META[currentUser.role] : null;

  const navItems = [
    { id: 'HOME', label: 'Home & Clubs', icon: Home, onClick: () => { onToggleView('HOME'); setMobileMenuOpen(false); } },
    { id: 'LOGIN', label: currentUser ? 'Switch Role' : 'Login Page', icon: LogIn, onClick: () => { onOpenLogin(); setMobileMenuOpen(false); } },
    ...(currentUser ? [{ id: 'CONSOLE', label: `${roleInfo?.label} Workspace`, icon: LayoutDashboard, onClick: () => { onToggleView('CONSOLE'); setMobileMenuOpen(false); } }] : [])
  ];

  return (
    <header className="bg-camp-parchment/95 backdrop-blur-md border-b border-camp-linen sticky top-0 z-40 transition-colors">
      <div className="w-full px-4 sm:px-8 lg:px-12 h-16 flex items-center justify-between gap-4">

        <button
          type="button"
          onClick={() => onToggleView('HOME')}
          className="flex items-center space-x-2.5 text-left group shrink-0"
        >
          <span className="h-7 w-7 rounded-lg bg-camp-orange text-white flex items-center justify-center font-semibold text-base shadow-camp-chip transition-transform group-hover:scale-105" aria-hidden="true">
            E
          </span>
          <span className="font-semibold text-lg tracking-tight text-camp-ink whitespace-nowrap">
            EventSphere
          </span>
          <span className="hidden sm:inline-flex pill-camp bg-camp-cream text-camp-ember">LPU</span>
        </button>

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1.5 text-sm font-medium">
          {navItems.map(({ id, label, icon: Icon, onClick }) => (
            <button
              key={id}
              type="button"
              onClick={onClick}
              aria-current={viewMode === id ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap px-3.5 py-2 rounded-full transition-colors ${
                viewMode === id
                  ? 'bg-camp-fog text-camp-ink font-semibold'
                  : 'text-camp-slate hover:text-camp-ink hover:bg-camp-fog/70'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="btn-secondary !px-3.5 !py-1.5 !text-xs"
          >
            {theme === 'dark'
              ? <Sun className="w-3.5 h-3.5 text-camp-orange" aria-hidden="true" />
              : <Moon className="w-3.5 h-3.5 text-camp-slate" aria-hidden="true" />}
            <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>

          {!currentUser ? (
            <button type="button" onClick={() => onOpenLogin()} className="btn-primary !px-4 sm:!px-5 !py-1.5 !text-sm">
              <span>Sign in</span>
            </button>
          ) : (
            <>
              <span className={`hidden lg:inline-flex pill-camp ${roleInfo?.badge || 'bg-camp-fog text-camp-ink'}`}>
                {roleInfo?.label || currentUser.role}
              </span>

              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setShowNotifMenu(v => !v)}
                  aria-expanded={showNotifMenu}
                  aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
                  className="p-2 rounded-full hover:bg-camp-fog text-camp-slate relative transition"
                >
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span className="absolute top-0.5 right-0.5 h-3.5 w-3.5 bg-camp-orange text-white text-[9px] font-semibold rounded-full flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {showNotifMenu && (
                  <div
                    role="region"
                    aria-label="Notifications"
                    className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-camp-paper rounded-xl shadow-camp-sm border border-camp-linen py-3 z-50 animate-fade-up"
                  >
                    <div className="px-4 py-2 border-b border-camp-linen font-semibold text-xs text-camp-ink flex justify-between items-center">
                      <span>Notifications</span>
                      <span className="text-camp-ash font-normal">{notifications.length} total</span>
                    </div>
                    <div className="max-h-64 overflow-y-auto divide-y divide-camp-linen">
                      {notifications.length === 0 ? (
                        <p className="px-4 py-4 text-xs text-camp-slate text-center">No notifications</p>
                      ) : (
                        notifications.map(n => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => !n.is_read && markAsRead(n.id)}
                            className={`w-full text-left px-4 py-2.5 text-xs transition ${
                              n.is_read ? 'text-camp-slate' : 'bg-camp-cream/55 text-camp-ink font-medium hover:bg-camp-cream'
                            }`}
                          >
                            <div className="font-semibold">{n.title}</div>
                            <div className="text-camp-slate text-[11px] mt-0.5">{n.message}</div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="hidden xl:flex items-center space-x-2.5 pl-2.5 border-l border-camp-linen">
                <div className="h-7 w-7 rounded-full bg-camp-ink text-camp-inkText flex items-center justify-center text-xs font-semibold shrink-0" aria-hidden="true">
                  {currentUser.full_name ? currentUser.full_name[0] : 'U'}
                </div>
                <div className="text-left">
                  <div className="text-xs font-semibold text-camp-ink leading-tight whitespace-nowrap">
                    {currentUser.full_name?.split(' ')[0] || 'User'}
                  </div>
                  <div className="text-[11px] text-camp-slate leading-none">{currentUser.email}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={onLogout}
                className="hidden md:inline-flex btn-secondary !px-3.5 !py-1.5 !text-xs"
                title="Sign out and switch role"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Logout</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(v => !v)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav"
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 rounded-full hover:bg-camp-fog text-camp-ink"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav id="mobile-nav" aria-label="Mobile navigation" className="md:hidden border-t border-camp-linen bg-camp-paper px-4 py-3 space-y-1.5 text-sm animate-fade-up">
          {navItems.map(({ id, label, icon: Icon, onClick }) => (
            <button
              key={id}
              type="button"
              onClick={onClick}
              aria-current={viewMode === id ? 'page' : undefined}
              className={`w-full flex items-center space-x-2 px-3.5 py-2.5 rounded-full font-medium ${
                viewMode === id ? 'bg-camp-fog text-camp-ink font-semibold' : 'text-camp-slate hover:bg-camp-fog/70'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
          {currentUser && (
            <button
              type="button"
              onClick={() => { setMobileMenuOpen(false); onLogout(); }}
              className="w-full flex items-center space-x-2 px-3.5 py-2.5 rounded-full text-camp-ink hover:bg-camp-fog font-medium"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Logout</span>
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
