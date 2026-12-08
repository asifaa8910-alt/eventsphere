import React, { useEffect } from 'react';

export default function Modal({
  children,
  onClose,
  titleId,
  backdropClass = 'bg-monday-ink/40 backdrop-blur-sm',
  cardClass = 'bg-monday-snow rounded-3xl border border-monday-mist max-w-md w-full p-6 shadow-monday-hover space-y-4'
}) {
  useEffect(() => {
    if (!onClose) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (onClose && e.target === e.currentTarget) onClose();
      }}
      className={`fixed inset-0 ${backdropClass} flex items-center justify-center p-4 z-50`}
    >
      <div className={`${cardClass} animate-fade-up`}>{children}</div>
    </div>
  );
}
