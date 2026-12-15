'use client';

import * as React from 'react';
import { AlertCircle, FileQuestion, Inbox, ShieldAlert } from 'lucide-react';
import { Button } from './Button';

export type StateVariant = 'empty' | 'error' | 'denied' | 'not-found';

export interface StatePanelProps {
  variant: StateVariant;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionHref?: string;
}

const ICONS: Record<StateVariant, React.ComponentType<{ className?: string }>> = {
  empty: Inbox,
  error: AlertCircle,
  denied: ShieldAlert,
  'not-found': FileQuestion,
};

const ICON_STYLES: Record<StateVariant, string> = {
  empty: 'bg-[#F0F5F6] text-[#527B7B]',
  error: 'bg-[#FFF0F0] text-[#B54747]',
  denied: 'bg-[#FFF7E9] text-[#A66B17]',
  'not-found': 'bg-[#F0F4F7] text-[#647484]',
};

export function StatePanel({
  variant,
  title,
  description,
  actionLabel,
  onAction,
  actionHref,
}: StatePanelProps) {
  const Icon = ICONS[variant];

  return (
    <div
      role={variant === 'error' || variant === 'denied' ? 'alert' : 'status'}
      className="flex min-h-[250px] flex-col items-center justify-center rounded-2xl border border-[#E5EBF0] bg-white px-6 py-12 text-center shadow-[0_2px_12px_rgba(20,43,61,0.025)]"
    >
      <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${ICON_STYLES[variant]}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="mt-5 text-[15px] font-semibold tracking-[-0.01em] text-[#243F54]">{title}</h2>
      <p className="mt-2 max-w-md text-[13px] leading-6 text-slate-500">{description}</p>
      {actionLabel && onAction ? (
        <div className="mt-5"><Button variant="secondary" size="sm" onClick={onAction}>{actionLabel}</Button></div>
      ) : null}
      {actionLabel && actionHref && !onAction ? (
        <a href={actionHref} className="mt-5 inline-flex min-h-9 items-center rounded-xl border border-[#DCE5EA] bg-white px-4 text-xs font-semibold text-[#29465B] shadow-sm transition hover:bg-[#F7FAFB]">
          {actionLabel}
        </a>
      ) : null}
    </div>
  );
}

export function TableSkeleton({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading table data" className="overflow-hidden rounded-2xl border border-[#E5EBF0] bg-white">
      <div className="border-b border-[#E8EDF1] bg-[#F8FAFC] px-5 py-4"><div className="h-3 w-40 animate-pulse rounded-full bg-[#E4EAF0]" /></div>
      <div className="divide-y divide-[#EDF1F4]">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div key={rowIdx} className="grid gap-4 px-5 py-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {Array.from({ length: columns }).map((__, colIdx) => <div key={colIdx} className="h-3 animate-pulse rounded-full bg-[#F0F3F6]" />)}
          </div>
        ))}
      </div>
    </div>
  );
}
