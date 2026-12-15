'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Button, StatePanel, StatusBadge } from '@nclms/ui';

type Evidence = {
  id: string;
  title: string;
  fileName: string;
  status: string;
  courseEnrolment: { studentEnrolment: { student: { fullName: string } } };
};
type Submission = {
  id: string;
  totalScore: string;
  status: string;
  courseEnrolment: { studentEnrolment: { student: { fullName: string } } };
};

export function EvaluatorAssessmentPanel() {
  const [slug, setSlug] = useState('');
  const [token, setToken] = useState('');
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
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
      const headers = { authorization: `Bearer ${token}` };
      const [evidenceResponse, submissionResponse] = await Promise.all([
        fetch(`${base}/institutions/${slug}/assessment/evidence/pending`, { headers }),
        fetch(`${base}/institutions/${slug}/assessment/submissions/pending`, { headers }),
      ]);
      if (evidenceResponse.status === 403 || submissionResponse.status === 403) {
        setState('denied');
        return;
      }
      if (!evidenceResponse.ok || !submissionResponse.ok) throw new Error('Could not load assessment queues');
      setEvidence(await evidenceResponse.json() as Evidence[]);
      setSubmissions(await submissionResponse.json() as Submission[]);
      setState('ready');
    } catch {
      setState('error');
    }
  }

  async function reviewEvidence(event: FormEvent<HTMLFormElement>, evidenceId: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
      const response = await fetch(`${base}/institutions/${slug}/assessment/evidence/${evidenceId}/review`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ decision: form.get('decision')?.toString(), reason: form.get('reason')?.toString() }),
      });
      if (!response.ok) throw new Error('Evidence review failed');
      setMessage('Evidence review submitted.');
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Evidence review failed');
    }
  }

  async function moderate(event: FormEvent<HTMLFormElement>, submissionId: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
      const response = await fetch(`${base}/institutions/${slug}/assessment/submissions/${submissionId}/moderate`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ decision: form.get('decision')?.toString(), reason: form.get('reason')?.toString() }),
      });
      if (!response.ok) throw new Error('Assessment moderation failed');
      setMessage('Assessment moderation submitted.');
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Assessment moderation failed');
    }
  }

  if (state === 'idle') return (
    <div className="mt-5">
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <input value={slug} onChange={(event) => setSlug(event.target.value)} placeholder="Institution slug" className="rounded border border-border px-3 py-2 text-sm" />
        <input value={token} onChange={(event) => setToken(event.target.value)} type="password" placeholder="Access token" className="rounded border border-border px-3 py-2 text-sm" />
      </div>
      <StatePanel variant="empty" title="Load assessment queues" description="Enter the institution context and assigned evaluator token." actionLabel="Load queues" onAction={load} />
    </div>
  );
  if (state === 'denied') return <StatePanel variant="denied" title="Evaluator scope required" description="Use an assigned evaluator or trainer account." />;
  if (state === 'loading') return <div className="rounded border border-border bg-surface p-6 text-sm text-muted" aria-busy="true">Loading assessment queues…</div>;
  if (state === 'error') return <StatePanel variant="error" title="Could not load assessment queues" description="Check the institution slug, token, and API connection." actionLabel="Try again" onAction={load} />;

  return (
    <section className="mt-5 space-y-4">
      {message ? <p className="text-sm text-muted" role="status">{message}</p> : null}
      <div className="rounded border border-border bg-surface p-4">
        <h2 className="font-semibold text-ink">Evidence review queue</h2>
        {evidence.length ? evidence.map((item) => (
          <div key={item.id} className="mt-3 rounded border border-border p-3">
            <div className="flex items-center justify-between"><div><p className="text-sm font-medium">{item.courseEnrolment.studentEnrolment.student.fullName}</p><p className="text-xs text-muted">{item.title} · {item.fileName}</p></div><StatusBadge label={item.status} tone="warning" /></div>
            <form className="mt-3 grid gap-2 md:grid-cols-4" onSubmit={(event) => void reviewEvidence(event, item.id)}>
              <select name="decision" className="rounded border border-border px-3 py-2 text-sm"><option value="VERIFIED">Verify</option><option value="UNDER_REVIEW">Under review</option><option value="RETURNED">Return</option><option value="REJECTED">Reject</option></select>
              <input name="reason" minLength={5} required placeholder="Reason" className="rounded border border-border px-3 py-2 text-sm md:col-span-2" />
              <Button type="submit" variant="primary">Submit</Button>
            </form>
          </div>
        )) : <p className="mt-3 text-sm text-muted">No evidence awaiting review.</p>}
      </div>
      <div className="rounded border border-border bg-surface p-4">
        <h2 className="font-semibold text-ink">Assessment moderation queue</h2>
        {submissions.length ? submissions.map((submission) => (
          <div key={submission.id} className="mt-3 rounded border border-border p-3">
            <div className="flex items-center justify-between"><p className="text-sm font-medium">{submission.courseEnrolment.studentEnrolment.student.fullName}</p><StatusBadge label={`${submission.totalScore} marks`} tone="info" /></div>
            <form className="mt-3 grid gap-2 md:grid-cols-4" onSubmit={(event) => void moderate(event, submission.id)}>
              <select name="decision" className="rounded border border-border px-3 py-2 text-sm"><option value="APPROVED">Approve</option><option value="RETURNED">Return</option><option value="REJECTED">Reject</option></select>
              <input name="reason" minLength={5} required placeholder="Moderation reason" className="rounded border border-border px-3 py-2 text-sm md:col-span-2" />
              <Button type="submit" variant="primary">Submit</Button>
            </form>
          </div>
        )) : <p className="mt-3 text-sm text-muted">No assessments awaiting moderation.</p>}
      </div>
    </section>
  );
}
