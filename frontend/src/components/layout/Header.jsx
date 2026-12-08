import React, { useState, useEffect, useRef } from 'react';
import { Bell, Home, LayoutDashboard, LogIn, LogOut, Sun, Moon, Menu, X } from 'lucide-react';
import api from '../../services/api.js';

const ROLE_META = {
  SUPER_ADMIN: { label: 'Authorities', badge: 'bg-monday-lavender text-monday-ink border border-monday-pebble' },
  DEPT_ADMIN: { label: 'Dean', badge: 'bg-monday-periwinkle text-monday-ink border border-monday-pebble' },
  EVENT_COORDINATOR: { label: 'Coordinator', badge: 'bg-monday-wash text-monday-violet border border-monday-pebble' },
  VOLUNTEER: { label: 'Student', badge: 'bg-monday-mint text-monday-ink border border-monday-pebble' }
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
    <header className="bg-monday-snow/95 backdrop-blur-md border-b border-monday-mist sticky top-0 z-40 transition-colors">
      <div className="w-full px-4 sm:px-8 lg:px-12 h-[72px] flex items-center justify-between gap-4">

        <button
          type="button"
          onClick={() => onToggleView('HOME')}
          className="flex items-center space-x-3 text-left group shrink-0"
        >
          <div className="h-9 w-9 rounded-[10px] p-0.5 prism-mark shadow-sm group-hover:scale-105 transition-transform" aria-hidden="true">
            <div className="h-full w-full bg-monday-snow rounded-[8px] flex items-center justify-center font-display font-bold text-sm text-monday-ink">
              ES
            </div>
          </div>
          <div className="flex items-center space-x-2.5">
            <span className="font-display font-semibold text-xl tracking-tight text-monday-ink group-hover:text-monday-violet transition-colors whitespace-nowrap">
              EventSphere
            </span>
            <span className="hidden sm:inline-flex pill-status bg-monday-wash text-monday-violet">LPU Pilot</span>
          </div>
        </button>

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-2 text-xs font-medium">
          {navItems.map(({ id, label, icon: Icon, onClick }) => (
            <button
              key={id}
              type="button"
              onClick={onClick}
              aria-current={viewMode === id ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2 rounded-full transition-all ${
                viewMode === id
                  ? 'bg-monday-periwinkle text-monday-violet font-semibold'
                  : 'text-monday-slate hover:text-monday-ink hover:bg-monday-cloud'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="btn-secondary !px-3.5 !py-1.5 !text-xs border-monday-pebble"
          >
            {theme === 'dark'
              ? <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              : <Moon className="w-3.5 h-3.5 text-monday-violet" aria-hidden="true" />}
            <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>

          {!currentUser ? (
            <button type="button" onClick={() => onOpenLogin()} className="btn-primary !px-5 !py-2 !text-xs">
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Get Started</span>
            </button>
          ) : (
            <>
              <span className={`hidden lg:inline-flex pill-status ${roleInfo?.badge || 'bg-monday-cloud text-monday-ink'}`}>
                {roleInfo?.label || currentUser.role}
              </span>

              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setShowNotifMenu(v => !v)}
                  aria-expanded={showNotifMenu}
                  aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
                  className="p-2 rounded-full hover:bg-monday-cloud text-monday-slate relative transition"
                >
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span className="absolute top-0.5 right-0.5 h-3.5 w-3.5 bg-monday-violet text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {showNotifMenu && (
                  <div
                    role="region"
                    aria-label="Notifications"
                    className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-monday-snow rounded-3xl shadow-monday-hover border border-monday-mist py-3 z-50 animate-fade-up"
                  >
                    <div className="px-4 py-2 border-b border-monday-pebble font-bold text-xs text-monday-ink flex justify-between items-center">
                      <span>Notifications</span>
                      <span className="text-monday-iron font-normal">{notifications.length} total</span>
                    </div>
                    <div className="max-h-64 overflow-y-auto divide-y divide-monday-pebble/60">
                      {notifications.length === 0 ? (
                        <p className="px-4 py-4 text-xs text-monday-slate text-center">No notifications</p>
                      ) : (
                        notifications.map(n => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => !n.is_read && markAsRead(n.id)}
                            className={`w-full text-left px-4 py-2.5 text-xs transition ${
                              n.is_read ? 'text-monday-slate' : 'bg-monday-periwinkle/50 text-monday-ink font-medium hover:bg-monday-periwinkle'
                            }`}
                          >
                            <div className="font-bold">{n.title}</div>
                            <div className="text-monday-slate text-[11px] mt-0.5">{n.message}</div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="hidden xl:flex items-center space-x-2.5 pl-2.5 border-l border-monday-pebble">
                <div className="h-8 w-8 rounded-full bg-monday-violet text-white flex items-center justify-center text-xs font-bold shrink-0" aria-hidden="true">
                  {currentUser.full_name ? currentUser.full_name[0] : 'U'}
                </div>
                <div className="text-left">
                  <div className="text-xs font-bold text-monday-ink leading-tight whitespace-nowrap">
                    {currentUser.full_name?.split(' ')[0] || 'User'}
                  </div>
                  <div className="text-[10px] text-monday-slate leading-none">{currentUser.email}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={onLogout}
                className="hidden md:inline-flex btn-secondary !px-4 !py-1.5 !text-xs"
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
            className="md:hidden p-2 rounded-full hover:bg-monday-cloud text-monday-ink"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav id="mobile-nav" aria-label="Mobile navigation" className="md:hidden border-t border-monday-mist bg-monday-snow px-4 py-3 space-y-1.5 text-xs animate-fade-up">
          {navItems.map(({ id, label, icon: Icon, onClick }) => (
            <button
              key={id}
              type="button"
              onClick={onClick}
              aria-current={viewMode === id ? 'page' : undefined}
              className={`w-full flex items-center space-x-2 px-3.5 py-2.5 rounded-full font-medium ${
                viewMode === id ? 'bg-monday-periwinkle text-monday-violet font-semibold' : 'text-monday-slate hover:bg-monday-cloud'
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
              className="w-full flex items-center space-x-2 px-3.5 py-2.5 rounded-full text-monday-ink hover:bg-monday-cloud font-medium"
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
