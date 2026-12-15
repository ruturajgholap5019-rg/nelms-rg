'use client';

import { useEffect, useState } from 'react';
import { StatePanel, StatusBadge } from '@nclms/ui';

type CreditSummary = {
  proposed: number;
  approved: number;
  recognised: number;
  applied: number;
  surplus: number;
  rejected: number;
  reversed: number;
  expired: number;
  abcConfirmed: number;
};

export function CreditPanel({ slug }: { slug: string }) {
  const [token, setToken] = useState('');
  const [summary, setSummary] = useState<CreditSummary | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error' | 'denied'>('idle');

  useEffect(() => {
    setToken(window.localStorage.getItem('nclms_access_token') ?? '');
  }, []);

  async function load() {
    if (!token) {
      setState('denied');
      return;
    }
    setState('loading');
    try {
      const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
      const response = await fetch(`${base}/institutions/${slug}/credits/self`, {
        headers: { authorization: `Bearer ${token}` },
      });
      if (response.status === 403) {
        setState('denied');
        return;
      }
      if (!response.ok) throw new Error('Could not load credit summary');
      setSummary(await response.json() as CreditSummary);
      setState('ready');
    } catch {
      setState('error');
    }
  }

  if (state === 'idle') return <StatePanel variant="empty" title="Load credit wallet" description="View proposed, approved, recognised, applied, surplus and reversed credits." actionLabel="Load wallet" onAction={load} />;
  if (state === 'denied') return <StatePanel variant="denied" title="Student credit access required" description="Sign in with a verified student profile in this institution." />;
  if (state === 'loading') return <div className="rounded border border-border bg-surface p-6 text-sm text-muted" aria-busy="true">Loading credit wallet…</div>;
  if (state === 'error') return <StatePanel variant="error" title="Could not load credit wallet" description="Check the institution context and API connection." actionLabel="Try again" onAction={load} />;
  if (!summary) return <StatePanel variant="empty" title="No credit records" description="No ledger entries are available in this institution context." />;

  const items = [
    ['Proposed / Eligible', summary.proposed, 'info'],
    ['Approved', summary.approved, 'warning'],
    ['Recognised', summary.recognised, 'success'],
    ['Applied', summary.applied, 'success'],
    ['Surplus', summary.surplus, 'warning'],
    ['Rejected', summary.rejected, 'danger'],
    ['Reversed', summary.reversed, 'danger'],
    ['ABC Confirmed', summary.abcConfirmed, 'success'],
  ] as const;

  return (
    <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map(([label, value, tone]) => (
        <div key={label} className="rounded border border-border bg-surface p-4">
          <StatusBadge label={label} tone={tone} />
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">{value.toFixed(2)}</p>
        </div>
      ))}
    </div>
  );
}
