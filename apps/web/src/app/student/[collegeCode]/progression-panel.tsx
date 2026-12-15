'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Button, StatePanel, StatusBadge } from '@nclms/ui';

type Grievance = { id: string; subject: string; status: string; description: string };
type Document = { id: string; serialNumber: string; documentType: string; status: string; issuedAt: string };

export function ProgressionPanel({ slug }: { slug: string }) {
  const [token, setToken] = useState('');
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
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
      const [grievanceResponse, documentResponse] = await Promise.all([
        fetch(`${base}/institutions/${slug}/progression/grievances/self`, { headers }),
        fetch(`${base}/institutions/${slug}/progression/documents/self`, { headers }),
      ]);
      if (grievanceResponse.status === 403 || documentResponse.status === 403) {
        setState('denied');
        return;
      }
      if (!grievanceResponse.ok || !documentResponse.ok) throw new Error('Could not load progression records');
      setGrievances(await grievanceResponse.json() as Grievance[]);
      setDocuments(await documentResponse.json() as Document[]);
      setState('ready');
    } catch {
      setState('error');
    }
  }

  async function submitGrievance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
      const response = await fetch(`${base}/institutions/${slug}/progression/grievances`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          category: form.get('category')?.toString(),
          subject: form.get('subject')?.toString(),
          description: form.get('description')?.toString(),
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { message?: string } | null;
        throw new Error(body?.message ?? 'Grievance submission failed');
      }
      setMessage('Grievance submitted.');
      event.currentTarget.reset();
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Grievance submission failed');
    }
  }

  if (state === 'idle') return <StatePanel variant="empty" title="Load lifecycle records" description="View documents and submit academic grievances." actionLabel="Load records" onAction={load} />;
  if (state === 'denied') return <StatePanel variant="denied" title="Student lifecycle access required" description="Sign in with a verified current student profile." />;
  if (state === 'loading') return <div className="rounded border border-border bg-surface p-6 text-sm text-muted" aria-busy="true">Loading lifecycle records…</div>;
  if (state === 'error') return <StatePanel variant="error" title="Could not load lifecycle records" description="Check the institution context and API connection." actionLabel="Try again" onAction={load} />;

  return (
    <section className="mt-5 space-y-4">
      {message ? <p className="text-sm text-muted" role="status">{message}</p> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded border border-border bg-surface p-4">
          <h2 className="font-semibold text-ink">Academic documents</h2>
          {documents.length ? <div className="mt-3 space-y-2">{documents.map((document) => (
            <div key={document.id} className="flex items-center justify-between rounded border border-border px-3 py-2">
              <div><p className="text-sm font-medium text-ink">{document.documentType}</p><p className="text-xs text-muted">{document.serialNumber}</p></div>
              <StatusBadge label={document.status} tone={document.status === 'ISSUED' || document.status === 'REISSUED' ? 'success' : 'danger'} />
            </div>
          ))}</div> : <p className="mt-3 text-sm text-muted">No issued documents yet.</p>}
        </div>
        <div className="rounded border border-border bg-surface p-4">
          <h2 className="font-semibold text-ink">Submit grievance</h2>
          <form className="mt-3 space-y-3" onSubmit={submitGrievance}>
            <input name="category" required minLength={3} placeholder="Category" className="w-full rounded border border-border px-3 py-2 text-sm" />
            <input name="subject" required minLength={3} maxLength={160} placeholder="Subject" className="w-full rounded border border-border px-3 py-2 text-sm" />
            <textarea name="description" required minLength={20} maxLength={5000} rows={4} placeholder="Describe the issue" className="w-full rounded border border-border px-3 py-2 text-sm" />
            <Button type="submit" variant="primary">Submit grievance</Button>
          </form>
        </div>
      </div>
      <div className="rounded border border-border bg-surface p-4">
        <h2 className="font-semibold text-ink">My grievances</h2>
        {grievances.length ? <div className="mt-3 space-y-2">{grievances.map((grievance) => (
          <div key={grievance.id} className="flex items-center justify-between rounded border border-border px-3 py-2">
            <div><p className="text-sm font-medium text-ink">{grievance.subject}</p><p className="text-xs text-muted">{grievance.description.slice(0, 100)}</p></div>
            <StatusBadge label={grievance.status} tone={grievance.status === 'RESOLVED' || grievance.status === 'CLOSED' ? 'success' : 'warning'} />
          </div>
        ))}</div> : <p className="mt-3 text-sm text-muted">No grievances submitted.</p>}
      </div>
    </section>
  );
}
