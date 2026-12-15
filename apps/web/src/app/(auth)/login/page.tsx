'use client';

import { useState, type FormEvent } from 'react';
import { Button, StatusBadge } from '@nclms/ui';

export default function LoginPage() {
  const [institutionSlug, setInstitutionSlug] = useState('');
  const [accessToken, setAccessToken] = useState('');

  function saveSession(event: FormEvent) {
    event.preventDefault();
    window.localStorage.setItem('nclms_institution_slug', institutionSlug.trim());
    window.localStorage.setItem('nclms_access_token', accessToken.trim());
    window.location.assign(`/student/${institutionSlug.trim()}`);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-md rounded border border-border bg-surface p-6">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-muted">NCLMS Identity</p>
            <h1 className="mt-1 text-lg font-semibold text-ink">Institutional Sign In</h1>
          </div>
          <StatusBadge label="Identity Boundary" tone="info" />
        </div>

        <form className="mt-5 space-y-4" onSubmit={saveSession}>
          <div>
            <label             htmlFor="institutionSlug" className="block text-xs font-medium text-ink">
              Institution Slug
            </label>
            <input
              id="institutionSlug"
              name="institutionSlug"
              value={institutionSlug}
              onChange={(event) => setInstitutionSlug(event.target.value)}
              placeholder="college-a"
              className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-teal focus:outline-none focus:ring-1 focus:ring-teal"
            />
          </div>

          <div>
            <label             htmlFor="accessToken" className="block text-xs font-medium text-ink">
              Development Access Token
            </label>
            <input
              id="accessToken"
              name="accessToken"
              type="password"
              value={accessToken}
              onChange={(event) => setAccessToken(event.target.value)}
              autoComplete="off"
              placeholder="Bearer token"
              className="mt-1 w-full rounded border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-teal focus:outline-none focus:ring-1 focus:ring-teal"
            />
          </div>

          <div className="pt-1">
            <Button type="submit" variant="primary" className="w-full">
              Open Institution Portal
            </Button>
          </div>
        </form>

        <p className="mt-4 text-xs text-muted">
          Students should sign in through their college-specific path:{' '}
          <span className="font-mono text-ink">/student/{'{collegeShortCode}'}</span>.
        </p>
      </div>
    </main>
  );
}
