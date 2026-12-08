import React from 'react';
import { X } from 'lucide-react';

const TONES = {
  success: 'bg-monday-mint/70 border-monday-mist text-monday-ink',
  error: 'bg-monday-peony/80 border-monday-cotton text-monday-ink',
  info: 'bg-monday-periwinkle border-monday-mist text-monday-ink'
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
          className="p-1 rounded-full hover:bg-monday-ink/10 shrink-0"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
