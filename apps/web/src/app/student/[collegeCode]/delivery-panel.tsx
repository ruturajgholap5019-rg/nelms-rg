'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Button, StatePanel, StatusBadge } from '@nclms/ui';

type Profile = {
  fullName: string;
  enrolments: Array<{
    id: string;
    academicYear: string;
    verificationStatus: string;
    courseEnrolments: Array<{ id: string; status: string }>;
  }>;
};
type Activity = {
  id: string;
  narrative: string;
  claimedHours: string;
  verifiedHours: string | null;
  status: string;
  createdAt: string;
};
type CatalogActivity = {
  id: string;
  status: string;
  minimumHours: string | null;
  maximumHours: string | null;
  activityBankItem: { code: string; title: string; description: string };
};
type Session = {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  status: string;
  room: string | null;
  meetingUrl: string | null;
};
type Attendance = {
  id: string;
  capturedAt: string;
  verifiedMinutes: number;
  session: { title: string; startsAt: string };
};

export function StudentDeliveryPanel({ slug }: { slug: string }) {
  const [token, setToken] = useState('');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [catalog, setCatalog] = useState<CatalogActivity[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error' | 'denied'>('idle');
  const [message, setMessage] = useState('');
  const [checkInToken, setCheckInToken] = useState('');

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
      const [profileResponse, activityResponse, catalogResponse, sessionResponse, attendanceResponse] = await Promise.all([
        fetch(`${base}/institutions/${slug}/students/self`, { headers }),
        fetch(`${base}/institutions/${slug}/sessions/activities/self`, { headers }),
        fetch(`${base}/institutions/${slug}/sessions/activities/catalog`, { headers }),
        fetch(`${base}/institutions/${slug}/sessions/sessions/self`, { headers }),
        fetch(`${base}/institutions/${slug}/sessions/attendance/self`, { headers }),
      ]);
      if ([profileResponse, activityResponse, catalogResponse, sessionResponse, attendanceResponse].some((response) => response.status === 403)) {
        setState('denied');
        return;
      }
      if (![profileResponse, activityResponse, catalogResponse, sessionResponse, attendanceResponse].every((response) => response.ok)) {
        throw new Error('Could not load student learning records');
      }
      setProfile(await profileResponse.json() as Profile);
      setActivities(await activityResponse.json() as Activity[]);
      setCatalog(await catalogResponse.json() as CatalogActivity[]);
      setSessions(await sessionResponse.json() as Session[]);
      setAttendance(await attendanceResponse.json() as Attendance[]);
      setState('ready');
    } catch {
      setState('error');
    }
  }

  async function submitCheckIn(event: FormEvent) {
    event.preventDefault();
    setMessage('');
    try {
      const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
      const response = await fetch(`${base}/institutions/${slug}/sessions/attendance/check-in`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ token: checkInToken }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { message?: string } | null;
        throw new Error(body?.message ?? 'Attendance check-in failed');
      }
      setMessage('Attendance recorded successfully.');
      setCheckInToken('');
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Attendance check-in failed');
    }
  }

  async function submitActivity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    const form = new FormData(event.currentTarget);
    const studentEnrolmentId = form.get('studentEnrolmentId')?.toString();
    const courseEnrolmentId = form.get('courseEnrolmentId')?.toString();
    const activityBankVersionId = form.get('activityBankVersionId')?.toString();
    const claimedHours = Number(form.get('claimedHours'));
    const narrative = form.get('narrative')?.toString() ?? '';
    if (!studentEnrolmentId || !activityBankVersionId) {
      setMessage('Select an enrolment and activity.');
      return;
    }
    try {
      const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
      const response = await fetch(`${base}/institutions/${slug}/sessions/activities`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          studentEnrolmentId,
          courseEnrolmentId: courseEnrolmentId || undefined,
          activityBankVersionId,
          claimedHours,
          narrative,
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { message?: string } | null;
        throw new Error(body?.message ?? 'Activity submission failed');
      }
      setMessage('Activity submitted for review.');
      event.currentTarget.reset();
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Activity submission failed');
    }
  }

  if (state === 'idle') {
    return (
      <div className="mt-5">
        <StatePanel
          variant="empty"
          title="Load your learning records"
          description="Sign in, then load your institution-scoped sessions, attendance, and activity submissions."
          actionLabel="Load records"
          onAction={load}
        />
      </div>
    );
  }
  if (state === 'denied') {
    return (
      <div className="mt-5">
        <StatePanel
          variant="denied"
          title="Student access required"
          description="Sign in as a student linked to this college and verify your current enrolment."
        />
      </div>
    );
  }
  if (state === 'loading') {
    return (
      <div className="mt-5" aria-busy="true">
        <div className="rounded border border-border bg-surface p-6 text-sm text-muted">
          Loading learning records…
        </div>
      </div>
    );
  }
  if (state === 'error') {
    return (
      <div className="mt-5">
        <StatePanel
          variant="error"
          title="Could not load learning records"
          description="Check the API connection and your institutional sign-in."
          actionLabel="Try again"
          onAction={load}
        />
      </div>
    );
  }

  const currentEnrolments = profile?.enrolments ?? [];
  const courseEnrolments = currentEnrolments.flatMap((enrolment) =>
    enrolment.courseEnrolments.map((course) => ({
      id: course.id,
      label: `${enrolment.academicYear} · ${course.status}`,
      studentEnrolmentId: enrolment.id,
    })),
  );

  return (
    <section className="mt-5 space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded border border-border bg-surface p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-ink">Upcoming sessions</h2>
            <StatusBadge label={`${sessions.length} open`} tone={sessions.length ? 'info' : 'neutral'} />
          </div>
          {sessions.length ? (
            <div className="mt-3 space-y-2">
              {sessions.map((session) => (
                <div key={session.id} className="rounded border border-border px-3 py-2">
                  <p className="text-sm font-medium text-ink">{session.title}</p>
                  <p className="mt-1 text-xs text-muted">{new Date(session.startsAt).toLocaleString()} · {session.status}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted">No enrolled sessions are planned or open.</p>
          )}
        </div>

        <div className="rounded border border-border bg-surface p-4">
          <h2 className="font-semibold text-ink">Scan attendance code</h2>
          <form className="mt-3 flex gap-2" onSubmit={submitCheckIn}>
            <input
              value={checkInToken}
              onChange={(event) => setCheckInToken(event.target.value)}
              minLength={32}
              maxLength={256}
              placeholder="Paste the current session code"
              className="min-w-0 flex-1 rounded border border-border px-3 py-2 text-sm"
              required
            />
            <Button type="submit" variant="primary">Check in</Button>
          </form>
          {message ? <p className="mt-2 text-sm text-muted" role="status">{message}</p> : null}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded border border-border bg-surface p-4">
          <h2 className="font-semibold text-ink">Attendance</h2>
          {attendance.length ? (
            <div className="mt-3 space-y-2">
              {attendance.map((record) => (
                <div key={record.id} className="flex items-center justify-between rounded border border-border px-3 py-2">
                  <div>
                    <p className="text-sm font-medium text-ink">{record.session.title}</p>
                    <p className="text-xs text-muted">{new Date(record.capturedAt).toLocaleString()}</p>
                  </div>
                  <StatusBadge label={`${record.verifiedMinutes} min`} tone={record.verifiedMinutes > 0 ? 'success' : 'neutral'} />
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted">No attendance records yet.</p>
          )}
        </div>

        <div className="rounded border border-border bg-surface p-4">
          <h2 className="font-semibold text-ink">Submit activity</h2>
          {catalog.length && currentEnrolments.length ? (
            <form className="mt-3 space-y-3" onSubmit={submitActivity}>
              <select name="studentEnrolmentId" className="w-full rounded border border-border px-3 py-2 text-sm" required>
                <option value="">Select academic enrolment</option>
                {currentEnrolments.map((enrolment) => (
                  <option key={enrolment.id} value={enrolment.id}>{enrolment.academicYear} · {enrolment.verificationStatus}</option>
                ))}
              </select>
              {courseEnrolments.length ? (
                <select name="courseEnrolmentId" className="w-full rounded border border-border px-3 py-2 text-sm">
                  <option value="">Unlinked activity</option>
                  {courseEnrolments.map((course) => (
                    <option key={course.id} value={course.id}>{course.label}</option>
                  ))}
                </select>
              ) : null}
              <select name="activityBankVersionId" className="w-full rounded border border-border px-3 py-2 text-sm" required>
                <option value="">Select approved activity</option>
                {catalog.map((activity) => (
                  <option key={activity.id} value={activity.id}>{activity.activityBankItem.code} · {activity.activityBankItem.title}</option>
                ))}
              </select>
              <input name="claimedHours" type="number" min="0.25" max="10000" step="0.25" placeholder="Claimed hours" className="w-full rounded border border-border px-3 py-2 text-sm" required />
              <textarea name="narrative" minLength={20} maxLength={5000} rows={4} placeholder="Describe the learning and evidence" className="w-full rounded border border-border px-3 py-2 text-sm" required />
              <Button type="submit" variant="primary">Submit for review</Button>
            </form>
          ) : (
            <p className="mt-3 text-sm text-muted">Approved activities or a verified current enrolment are not available yet.</p>
          )}
        </div>
      </div>

      <div className="rounded border border-border bg-surface p-4">
        <h2 className="font-semibold text-ink">My activity submissions</h2>
        {activities.length ? (
          <div className="mt-3 space-y-2">
            {activities.map((activity) => (
              <div key={activity.id} className="flex items-center justify-between rounded border border-border px-3 py-2">
                <div>
                  <p className="text-sm text-ink">{activity.narrative.slice(0, 120)}</p>
                  <p className="text-xs text-muted">{activity.claimedHours} claimed · {activity.verifiedHours ? `${activity.verifiedHours} verified` : 'verification pending'}</p>
                </div>
                <StatusBadge label={activity.status} tone={activity.status === 'VERIFIED' ? 'success' : activity.status === 'REJECTED' ? 'danger' : 'warning'} />
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">No activity submissions yet.</p>
        )}
      </div>
    </section>
  );
}
