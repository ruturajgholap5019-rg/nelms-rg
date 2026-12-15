'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Button, StatePanel, StatusBadge } from '@nclms/ui';

type PendingActivity = {
  id: string;
  claimedHours: string;
  narrative: string;
  status: string;
  student: { fullName: string };
  activityBankVersion: { activityBankItem: { code: string; title: string } };
};

export function EvaluatorDeliveryPanel() {
  const [slug, setSlug] = useState('');
  const [token, setToken] = useState('');
  const [activities, setActivities] = useState<PendingActivity[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error' | 'denied'>('idle');
  const [message, setMessage] = useState('');

  useEffect(() => {
    setSlug(window.localStorage.getItem('nclms_institution_slug') ?? '');
    setToken(window.localStorage.getItem('nclms_access_token') ?? '');
  }, []);

  async function load() {
    if (!slug || !token) {
      setState('denied');
      return;
    }
    setState('loading');
    try {
      const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
      const response = await fetch(`${base}/institutions/${slug}/sessions/activities/pending`, {
        headers: { authorization: `Bearer ${token}` },
      });
      if (response.status === 403) {
        setState('denied');
        return;
      }
      if (!response.ok) throw new Error('Could not load evaluator queue');
      setActivities(await response.json() as PendingActivity[]);
      setState('ready');
    } catch {
      setState('error');
    }
  }

  async function review(event: FormEvent<HTMLFormElement>, activityId: string) {
    event.preventDefault();
    setMessage('');
    const form = new FormData(event.currentTarget);
    const decision = form.get('decision')?.toString();
    const reason = form.get('reason')?.toString() ?? '';
    const verifiedHoursValue = form.get('verifiedHours')?.toString();
    try {
      const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
      const response = await fetch(`${base}/institutions/${slug}/sessions/activities/${activityId}/review`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          decision,
          reason,
          verifiedHours: decision === 'VERIFIED' && verifiedHoursValue ? Number(verifiedHoursValue) : undefined,
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { message?: string } | null;
        throw new Error(body?.message ?? 'Review failed');
      }
      setMessage('Activity review submitted.');
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Review failed');
    }
  }

  if (state === 'idle') {
    return (
      <div className="mt-5">
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <input value={slug} onChange={(event) => setSlug(event.target.value)} placeholder="Institution slug" className="rounded border border-border px-3 py-2 text-sm" />
          <input value={token} onChange={(event) => setToken(event.target.value)} placeholder="Access token" type="password" className="rounded border border-border px-3 py-2 text-sm" />
        </div>
        <StatePanel variant="empty" title="Load assigned evidence" description="Enter the institution context and authenticated evaluator token." actionLabel="Load queue" onAction={load} />
      </div>
    );
  }
  if (state === 'denied') return <StatePanel variant="denied" title="Evaluator assignment required" description="Use an evaluator or trainer account assigned to a batch." />;
  if (state === 'loading') return <div className="rounded border border-border bg-surface p-6 text-sm text-muted" aria-busy="true">Loading assigned evidence…</div>;
  if (state === 'error') return <StatePanel variant="error" title="Could not load evidence" description="Check the institution slug, token, and API connection." actionLabel="Try again" onAction={load} />;

  return (
    <section className="mt-5 space-y-4">
      {message ? <p className="text-sm text-muted" role="status">{message}</p> : null}
      {activities.length ? activities.map((activity) => (
        <div key={activity.id} className="rounded border border-border bg-surface p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-medium text-ink">{activity.student.fullName}</p>
              <p className="mt-1 text-sm text-muted">{activity.activityBankVersion.activityBankItem.code} · {activity.activityBankVersion.activityBankItem.title}</p>
              <p className="mt-2 text-sm text-ink">{activity.narrative}</p>
              <p className="mt-2 text-xs text-muted">{activity.claimedHours} hours claimed</p>
            </div>
            <StatusBadge label={activity.status} tone="warning" />
          </div>
          <form className="mt-4 grid gap-3 md:grid-cols-4" onSubmit={(event) => void review(event, activity.id)}>
            <select name="decision" className="rounded border border-border px-3 py-2 text-sm" required>
              <option value="VERIFIED">Verify</option>
              <option value="RETURNED">Return</option>
              <option value="REJECTED">Reject</option>
            </select>
            <input name="verifiedHours" type="number" min="0" step="0.25" placeholder="Verified hours" className="rounded border border-border px-3 py-2 text-sm" />
            <input name="reason" minLength={5} maxLength={1000} placeholder="Decision reason" className="rounded border border-border px-3 py-2 text-sm md:col-span-1" required />
            <Button type="submit" variant="primary">Submit</Button>
          </form>
        </div>
      )) : <StatePanel variant="empty" title="No assigned submissions" description="There are no submitted activities awaiting your review." actionLabel="Refresh" onAction={load} />}
    </section>
  );
}
