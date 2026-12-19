import React from 'react';
import { X } from 'lucide-react';

const TONES = {
  success: 'bg-camp-pulse/15 border-camp-pulse/35 text-camp-ink',
  error: 'bg-camp-alert/15 border-camp-alert/35 text-camp-ink',
  info: 'bg-camp-cream border-camp-orange/25 text-camp-ember'
};

export default function StatusBanner({ feedback, onDismiss }) {
  if (!feedback?.message) return null;
  const tone = TONES[feedback.type] || TONES.info;

  return (
    <div
      role={feedback.type === 'error' ? 'alert' : 'status'}
      aria-live="polite"
      className={`${tone} border rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-3 animate-fade-up`}
    >
      <span className="font-medium">{feedback.message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="p-1 rounded-full hover:bg-camp-fog shrink-0"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
