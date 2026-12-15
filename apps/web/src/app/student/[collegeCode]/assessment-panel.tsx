'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Button, StatePanel, StatusBadge } from '@nclms/ui';

type Journal = { id: string; title: string; status: string; content: string };
type Evidence = { id: string; title: string; fileName: string; status: string };

export function AssessmentPanel({ slug }: { slug: string }) {
  const [token, setToken] = useState('');
  const [journal, setJournal] = useState<Journal[]>([]);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error' | 'denied'>('idle');
  const [message, setMessage] = useState('');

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
      const headers = { authorization: `Bearer ${token}` };
      const [journalResponse, evidenceResponse] = await Promise.all([
        fetch(`${base}/institutions/${slug}/assessment/journal/self`, { headers }),
        fetch(`${base}/institutions/${slug}/assessment/evidence/self`, { headers }),
      ]);
      if (journalResponse.status === 403 || evidenceResponse.status === 403) {
        setState('denied');
        return;
      }
      if (!journalResponse.ok || !evidenceResponse.ok) throw new Error('Could not load assessment records');
      setJournal(await journalResponse.json() as Journal[]);
      setEvidence(await evidenceResponse.json() as Evidence[]);
      setState('ready');
    } catch {
      setState('error');
    }
  }

  async function submitJournal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
      const response = await fetch(`${base}/institutions/${slug}/assessment/journal`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          courseEnrolmentId: form.get('courseEnrolmentId')?.toString(),
          title: form.get('title')?.toString(),
          content: form.get('content')?.toString(),
          submit: form.get('submit') === 'on',
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { message?: string } | null;
        throw new Error(body?.message ?? 'Journal save failed');
      }
      setMessage('Journal entry saved.');
      event.currentTarget.reset();
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Journal save failed');
    }
  }

  if (state === 'idle') return <StatePanel variant="empty" title="Load assessment records" description="View journal entries and evidence submissions." actionLabel="Load records" onAction={load} />;
  if (state === 'denied') return <StatePanel variant="denied" title="Student assessment access required" description="Sign in with a verified student profile." />;
  if (state === 'loading') return <div className="rounded border border-border bg-surface p-6 text-sm text-muted" aria-busy="true">Loading assessment records…</div>;
  if (state === 'error') return <StatePanel variant="error" title="Could not load assessment records" description="Check the institution context and API connection." actionLabel="Try again" onAction={load} />;

  return (
    <section className="mt-5 space-y-4">
      {message ? <p className="text-sm text-muted" role="status">{message}</p> : null}
      <div className="rounded border border-border bg-surface p-4">
        <h2 className="font-semibold text-ink">Learning journal</h2>
        <form className="mt-3 grid gap-3" onSubmit={submitJournal}>
          <input name="courseEnrolmentId" required placeholder="Course enrolment ID" className="rounded border border-border px-3 py-2 text-sm" />
          <input name="title" required minLength={3} maxLength={160} placeholder="Entry title" className="rounded border border-border px-3 py-2 text-sm" />
          <textarea name="content" required minLength={20} maxLength={10000} rows={4} placeholder="Reflection and learning evidence" className="rounded border border-border px-3 py-2 text-sm" />
          <label className="flex items-center gap-2 text-sm text-muted"><input name="submit" type="checkbox" /> Submit for review</label>
          <div><Button type="submit" variant="primary">Save journal entry</Button></div>
        </form>
        {journal.length ? (
          <div className="mt-4 space-y-2">{journal.map((entry) => (
            <div key={entry.id} className="flex items-center justify-between rounded border border-border px-3 py-2">
              <div><p className="text-sm font-medium text-ink">{entry.title}</p><p className="text-xs text-muted">{entry.content.slice(0, 100)}</p></div>
              <StatusBadge label={entry.status} tone={entry.status === 'ACCEPTED' ? 'success' : 'warning'} />
            </div>
          ))}</div>
        ) : <p className="mt-3 text-sm text-muted">No journal entries yet.</p>}
      </div>

      <div className="rounded border border-border bg-surface p-4">
        <h2 className="font-semibold text-ink">Evidence submissions</h2>
        {evidence.length ? (
          <div className="mt-3 space-y-2">{evidence.map((item) => (
            <div key={item.id} className="flex items-center justify-between rounded border border-border px-3 py-2">
              <div><p className="text-sm font-medium text-ink">{item.title}</p><p className="text-xs text-muted">{item.fileName}</p></div>
              <StatusBadge label={item.status} tone={item.status === 'VERIFIED' ? 'success' : item.status === 'REJECTED' ? 'danger' : 'warning'} />
            </div>
          ))}</div>
        ) : <p className="mt-3 text-sm text-muted">No evidence metadata submissions yet.</p>}
      </div>
    </section>
  );
}
