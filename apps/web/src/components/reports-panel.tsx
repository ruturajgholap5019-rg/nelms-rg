'use client';

import { useEffect, useState } from 'react';
import { Button, StatePanel, StatusBadge } from '@nclms/ui';

type Dashboard = {
  generatedAt: string;
  institutionName: string;
  overview: {
    currentEnrolments: number;
    currentStudents: number;
    attendanceRecords: number;
    activityLogs: number;
    creditLedgerByStatus: Record<string, number>;
  };
  abcApaarDataPresence: {
    studentsWithApaarId: number;
    studentsMissingApaarId: number;
    studentsWithAbcAccountReference: number;
    studentsMissingAbcAccountReference: number;
    interpretation: string;
  };
};

type ExportRecord = {
  id: string;
  reportType: string;
  status: string;
  lastError: string | null;
  createdAt: string;
  completedAt: string | null;
};

type EmailStatus = {
  id: string;
  status: string;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  createdAt: string;
  processedAt: string | null;
};

type PanelState = 'idle' | 'loading' | 'ready' | 'error' | 'denied';

export function ReportsPanel({ slug }: { slug: string }) {
  const [token, setToken] = useState('');
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [exports, setExports] = useState<ExportRecord[]>([]);
  const [emailStatuses, setEmailStatuses] = useState<EmailStatus[]>([]);
  const [reportType, setReportType] = useState('INSTITUTION_OVERVIEW');
  const [state, setState] = useState<PanelState>('idle');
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
      const [dashboardResponse, exportResponse, notificationResponse] = await Promise.all([
        fetch(`${base}/institutions/${slug}/reports/dashboard`, { headers }),
        fetch(`${base}/institutions/${slug}/reports/exports`, { headers }),
        fetch(`${base}/institutions/${slug}/notifications/outbox`, { headers }),
      ]);
      if ([dashboardResponse, exportResponse, notificationResponse].some((response) => response.status === 403)) {
        setState('denied');
        return;
      }
      if (![dashboardResponse, exportResponse, notificationResponse].every((response) => response.ok)) {
        throw new Error('Could not load institutional reports');
      }
      setDashboard(await dashboardResponse.json() as Dashboard);
      setExports(await exportResponse.json() as ExportRecord[]);
      setEmailStatuses(await notificationResponse.json() as EmailStatus[]);
      setState('ready');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not load institutional reports');
      setState('error');
    }
  }

  async function requestExport() {
    if (!token) {
      setState('denied');
      return;
    }
    setMessage('');
    try {
      const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
      const response = await fetch(`${base}/institutions/${slug}/reports/exports`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ reportType }),
      });
      if (response.status === 403) {
        setState('denied');
        return;
      }
      if (!response.ok) throw new Error('Could not request the report export');
      setMessage('Export queued. Refresh to check its status.');
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not request the report export');
    }
  }

  async function downloadExport(exportId: string) {
    try {
      const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
      const response = await fetch(`${base}/institutions/${slug}/reports/exports/${exportId}/download`, {
        headers: { authorization: `Bearer ${token}` },
      });
      if (response.status === 403) {
        setState('denied');
        return;
      }
      if (!response.ok) throw new Error('Export is not ready for download');
      const result = await response.json() as { fileName: string; contentType: string; content: string };
      const url = URL.createObjectURL(new Blob([result.content], { type: result.contentType }));
      const link = document.createElement('a');
      link.href = url;
      link.download = result.fileName;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not download the report');
    }
  }

  if (state === 'idle') {
    return <StatePanel variant="empty" title="Load institutional reports" description="View tenant-scoped aggregate activity and local ABC/APAAR identifier presence." actionLabel="Load reports" onAction={load} />;
  }
  if (state === 'denied') {
    return <StatePanel variant="denied" title="Report access required" description="Sign in with an institution membership that grants report:export." />;
  }
  if (state === 'loading') {
    return <div className="rounded border border-border bg-surface p-6 text-sm text-muted" aria-busy="true">Loading reports…</div>;
  }
  if (state === 'error') {
    return <StatePanel variant="error" title="Could not load reports" description={message || 'Check the institution context and API connection.'} actionLabel="Try again" onAction={load} />;
  }
  if (!dashboard) return <StatePanel variant="empty" title="No report data" description="Refresh to load the institution report snapshot." actionLabel="Refresh" onAction={load} />;

  const overviewRows: Array<[string, number]> = [
    ['Current enrolments', dashboard.overview.currentEnrolments],
    ['Current students', dashboard.overview.currentStudents],
    ['Attendance records', dashboard.overview.attendanceRecords],
    ['Activity logs', dashboard.overview.activityLogs],
  ];

  return (
    <section className="space-y-5">
      {message ? <p className="text-sm text-muted" role="status">{message}</p> : null}
      {dashboard.overview.currentEnrolments === 0 ? (
        <StatePanel variant="empty" title="No current enrolments" description="The report is available; current enrolment metrics will appear when this institution has active records." />
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {overviewRows.map(([label, value]) => (
          <div key={label} className="rounded border border-border bg-surface p-4">
            <p className="text-xs font-medium text-muted">{label}</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">{value}</p>
          </div>
        ))}
      </div>
      <div className="rounded border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-ink">ABC/APAAR local data presence</h2>
          <span className="text-xs text-muted">Generated {new Date(dashboard.generatedAt).toLocaleString()}</span>
        </div>
        <p className="mt-2 text-sm text-muted">{dashboard.abcApaarDataPresence.interpretation}</p>
        <dl className="mt-3 grid gap-2 sm:grid-cols-2">
          <Metric label="Students with APAAR ID" value={dashboard.abcApaarDataPresence.studentsWithApaarId} />
          <Metric label="Students missing APAAR ID" value={dashboard.abcApaarDataPresence.studentsMissingApaarId} />
          <Metric label="Students with ABC reference" value={dashboard.abcApaarDataPresence.studentsWithAbcAccountReference} />
          <Metric label="Students missing ABC reference" value={dashboard.abcApaarDataPresence.studentsMissingAbcAccountReference} />
        </dl>
      </div>
      <div className="rounded border border-border bg-surface p-4">
        <h2 className="font-semibold text-ink">Asynchronous aggregate export</h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label htmlFor="reportType" className="sr-only">Report type</label>
          <select id="reportType" value={reportType} onChange={(event) => setReportType(event.target.value)} className="rounded border border-border bg-surface px-3 py-2 text-sm">
            <option value="INSTITUTION_OVERVIEW">Institution overview</option>
            <option value="ABC_APAAR_DATA_PRESENCE">ABC/APAAR data presence</option>
          </select>
          <Button variant="primary" onClick={requestExport}>Request export</Button>
          <Button variant="secondary" onClick={load}>Refresh</Button>
        </div>
        {exports.length ? (
          <div className="mt-3 space-y-2">
            {exports.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2">
                <div>
                  <p className="text-sm font-medium text-ink">{item.reportType.replaceAll('_', ' ')}</p>
                  {item.lastError ? <p className="text-xs text-danger">{item.lastError}</p> : null}
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge label={item.status} tone={item.status === 'COMPLETED' ? 'success' : item.status === 'FAILED' ? 'danger' : 'warning'} />
                  {item.status === 'COMPLETED' ? <Button variant="secondary" onClick={() => void downloadExport(item.id)}>Download CSV</Button> : null}
                </div>
              </div>
            ))}
          </div>
        ) : <p className="mt-3 text-sm text-muted">No exports requested yet.</p>}
      </div>
      <div className="rounded border border-border bg-surface p-4">
        <h2 className="font-semibold text-ink">Email outbox status</h2>
        {emailStatuses.length ? (
          <div className="mt-3 space-y-2">
            {emailStatuses.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2">
                <p className="text-xs text-muted">Attempts {item.attempts}/{item.maxAttempts}{item.lastError ? ` · ${item.lastError}` : ''}</p>
                <StatusBadge label={item.status} tone={item.status === 'COMPLETED' ? 'success' : item.status === 'FAILED' ? 'danger' : 'warning'} />
              </div>
            ))}
          </div>
        ) : <p className="mt-3 text-sm text-muted">No email notifications have been queued.</p>}
      </div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="flex justify-between gap-3 rounded bg-canvas px-3 py-2 text-sm"><dt className="text-muted">{label}</dt><dd className="font-mono font-medium text-ink">{value}</dd></div>;
}
