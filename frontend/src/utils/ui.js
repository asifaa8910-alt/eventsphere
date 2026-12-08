export const ROLE_LABELS = {
  VOLUNTEER: 'Students',
  EVENT_COORDINATOR: 'Coordinators',
  DEPT_ADMIN: 'Deans',
  SUPER_ADMIN: 'Authorities'
};

export const getEventStatusClass = (status) => {
  if (status === 'STAFFING_FINALIZED' || status === 'COMPLETED') return 'bg-monday-mint text-monday-ink';
  if (status === 'RECRUITMENT_OPEN') return 'bg-monday-sky text-monday-ink';
  return 'bg-monday-wash text-monday-ink';
};

export const formatTime = (iso) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
