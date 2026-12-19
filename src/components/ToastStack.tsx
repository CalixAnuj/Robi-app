import React from 'react';
import { CheckCircle2, Info, AlertTriangle, XCircle } from 'lucide-react';
import type { ToastItem } from '../lib/types';

interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastStack: React.FC<ToastStackProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 lg:bottom-5 right-4 z-[80] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const Icon =
          t.tone === 'success'
            ? CheckCircle2
            : t.tone === 'warning'
            ? AlertTriangle
            : t.tone === 'danger'
            ? XCircle
            : Info;
        const colorClass =
          t.tone === 'success'
            ? 'text-emerald-400'
            : t.tone === 'warning'
            ? 'text-amber-400'
            : t.tone === 'danger'
            ? 'text-rose-400'
            : 'accent-text';

        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onDismiss(t.id)}
            className="pointer-events-auto robi-modal px-4 py-3 flex items-center gap-3 text-left text-sm robi-fade-up cursor-pointer hover:opacity-95"
          >
            <Icon className={`w-4 h-4 shrink-0 ${colorClass}`} />
            <span className="leading-snug flex-1" style={{ color: 'var(--text-primary)' }}>
              {t.message}
            </span>
          </button>
        );
      })}
    </div>
  );
};
