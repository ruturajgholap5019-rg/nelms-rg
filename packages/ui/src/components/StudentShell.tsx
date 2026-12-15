'use client';

import * as React from 'react';
import { Menu, X } from 'lucide-react';
import type { NavItem } from './AppShell';

export interface StudentShellProps {
  institutionName: string;
  collegeShortCode: string;
  studentName?: string;
  studentId?: string;
  navItems: readonly NavItem[];
  children: React.ReactNode;
}

export function StudentShell({
  institutionName,
  collegeShortCode,
  studentName = 'Student Account',
  studentId = 'NCLMS-PENDING',
  navItems,
  children,
}: StudentShellProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-[60px] max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle student menu"
              className="rounded p-1.5 text-ink hover:bg-canvas md:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <span className="rounded bg-navy px-2 py-0.5 text-xs font-semibold text-white">
              NCLMS Student
            </span>
            <span className="truncate text-sm font-semibold text-ink">{institutionName}</span>
            <span className="hidden rounded border border-border bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-muted sm:inline">
              /{collegeShortCode}
            </span>
          </div>

          <div className="text-right">
            <p className="text-xs font-medium text-ink">{studentName}</p>
            <p className="font-mono text-[11px] text-muted">{studentId}</p>
          </div>
        </div>

        {/* Desktop horizontal student navigation */}
        <nav aria-label="Student portal navigation" className="hidden border-t border-border bg-canvas/50 md:block">
          <div className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 sm:px-6">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-xs font-medium transition-colors ${
                  item.active
                    ? 'border-teal text-teal'
                    : 'border-transparent text-muted hover:text-ink'
                }`}
              >
                {item.label}
              </a>
            ))}
          </div>
        </nav>

        {/* Mobile student navigation */}
        {mobileOpen ? (
          <nav aria-label="Mobile student navigation" className="border-t border-border bg-surface px-4 py-2 md:hidden">
            <ul className="space-y-1">
              {navItems.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className={`block rounded px-3 py-2 text-sm ${
                      item.active ? 'bg-teal/10 font-medium text-teal' : 'text-ink hover:bg-canvas'
                    }`}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
