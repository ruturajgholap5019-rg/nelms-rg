'use client';

import { useEffect, useState } from 'react';
import { StatePanel, StatusBadge } from '@nclms/ui';

type Report = {
  sessions: number;
  attendanceRecords: number;
  verifiedMinutes: number;
  activitySubmissions: Array<{ status: string; _count: number }>;
};

export function ProviderDeliveryPanel({ slug }: { slug: string }) {
  const [token, setToken] = useState('');
  const [report, setReport] = useState<Report | null>(null);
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
      const response = await fetch(`${base}/institutions/${slug}/sessions/reports/summary`, {
        headers: { authorization: `Bearer ${token}` },
      });
      if (response.status === 403) {
        setState('denied');
        return;
      }
      if (!response.ok) throw new Error('Could not load delivery report');
      setReport(await response.json() as Report);
      setState('ready');
    } catch {
      setState('error');
    }
  }

  if (state === 'idle') return <StatePanel variant="empty" title="Load delivery summary" description="Sign in with an approved provider or institution account." actionLabel="Load summary" onAction={load} />;
  if (state === 'denied') return <StatePanel variant="denied" title="Provider access required" description="Sign in with an account in this provider institution context." />;
  if (state === 'loading') return <div className="rounded border border-border bg-surface p-6 text-sm text-muted" aria-busy="true">Loading delivery summary…</div>;
  if (state === 'error') return <StatePanel variant="error" title="Could not load delivery summary" description="Check the provider context and API connection." actionLabel="Try again" onAction={load} />;
  if (!report) return <StatePanel variant="empty" title="No delivery data" description="No sessions or attendance data are available in this provider context." />;

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <div className="rounded border border-border bg-surface p-4"><p className="text-xs text-muted">Learning sessions</p><p className="mt-1 font-mono text-2xl font-semibold text-ink">{report.sessions}</p></div>
      <div className="rounded border border-border bg-surface p-4"><p className="text-xs text-muted">Attendance records</p><p className="mt-1 font-mono text-2xl font-semibold text-ink">{report.attendanceRecords}</p></div>
      <div className="rounded border border-border bg-surface p-4"><p className="text-xs text-muted">Verified minutes</p><p className="mt-1 font-mono text-2xl font-semibold text-ink">{report.verifiedMinutes}</p></div>
      {report.activitySubmissions.map((item) => (
        <div key={item.status} className="rounded border border-border bg-surface p-4">
          <StatusBadge label={item.status} tone={item.status === 'VERIFIED' ? 'success' : 'warning'} />
          <p className="mt-2 font-mono text-xl font-semibold text-ink">{item._count}</p>
        </div>
      ))}
    </div>
  );
}
