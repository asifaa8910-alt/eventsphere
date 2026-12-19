export const ROLE_LABELS = {
  VOLUNTEER: 'Students',
  EVENT_COORDINATOR: 'Coordinators',
  DEPT_ADMIN: 'Deans',
  SUPER_ADMIN: 'Authorities'
};

export const getEventStatusClass = (status) => {
  if (status === 'STAFFING_FINALIZED' || status === 'COMPLETED') return 'bg-camp-pulse text-white';
  if (status === 'RECRUITMENT_OPEN') return 'bg-camp-orange text-white';
  return 'bg-camp-cream text-camp-ember';
};

export const formatTime = (iso) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
