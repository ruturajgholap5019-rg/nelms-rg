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

const ICON_COLORS: Record<StateVariant, string> = {
  empty: 'text-muted',
  error: 'text-danger',
  denied: 'text-warning',
  'not-found': 'text-muted',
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
      className="flex flex-col items-center justify-center rounded border border-border bg-surface px-6 py-10 text-center"
    >
      <Icon className={`h-7 w-7 ${ICON_COLORS[variant]}`} aria-hidden="true" />
      <h2 className="mt-3 text-sm font-semibold text-ink">{title}</h2>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-muted">{description}</p>
      {actionLabel && onAction ? (
        <div className="mt-4">
          <Button variant="secondary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      ) : null}
      {actionLabel && actionHref && !onAction ? (
        <a
          href={actionHref}
          className="mt-4 inline-flex items-center rounded border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-canvas"
        >
          {actionLabel}
        </a>
      ) : null}
    </div>
  );
}

export function TableSkeleton({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading table data" className="overflow-hidden rounded border border-border bg-surface">
      <div className="border-b border-border bg-canvas px-4 py-2.5">
        <div className="h-3.5 w-40 animate-pulse rounded bg-border" />
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div key={rowIdx} className="grid gap-4 px-4 py-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {Array.from({ length: columns }).map((__, colIdx) => (
              <div key={colIdx} className="h-3.5 animate-pulse rounded bg-canvas" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
