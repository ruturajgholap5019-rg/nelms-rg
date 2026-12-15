'use client';

import * as React from 'react';
import { Bell, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';

export interface NavItem {
  label: string;
  href: string;
  active?: boolean;
}

export interface NavGroup {
  heading: string;
  items: readonly NavItem[];
}

export interface AppShellProps {
  portalTitle: string;
  institutionName: string;
  institutionCode?: string;
  userName?: string;
  userRole?: string;
  navGroups: readonly NavGroup[];
  children: React.ReactNode;
}

export function AppShell({
  portalTitle,
  institutionName,
  institutionCode,
  userName = 'Signed-in User',
  userRole = 'Staff',
  navGroups,
  children,
}: AppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const renderNav = () => (
    <nav aria-label={`${portalTitle} navigation`} className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {navGroups.map((group) => (
        <div key={group.heading}>
          {!sidebarCollapsed ? (
            <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-white/55">
              {group.heading}
            </p>
          ) : null}
          <ul className="mt-1.5 space-y-0.5">
            {group.items.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className={`block truncate rounded px-2.5 py-1.5 text-sm transition-colors ${
                    item.active
                      ? 'bg-teal text-white font-medium'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                  title={sidebarCollapsed ? item.label : undefined}
                >
                  {sidebarCollapsed ? item.label.slice(0, 2).toUpperCase() : item.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop Sidebar (240px expanded / 64px collapsed) */}
      <aside
        className={`hidden shrink-0 flex-col bg-navy text-white transition-all md:flex ${
          sidebarCollapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div className="flex h-[60px] items-center justify-between border-b border-white/10 px-3.5">
          {!sidebarCollapsed ? (
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold uppercase tracking-wider text-white">
                NCLMS
              </p>
              <p className="truncate text-[11px] text-white/65">{portalTitle}</p>
            </div>
          ) : (
            <span className="mx-auto text-xs font-semibold">NC</span>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded p-1 text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {renderNav()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
          <div className="flex w-64 flex-col bg-navy text-white">
            <div className="flex h-[60px] items-center justify-between border-b border-white/10 px-4">
              <span className="text-xs font-semibold uppercase tracking-wider">
                NCLMS • {portalTitle}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="rounded p-1 text-white/75 hover:bg-white/10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {renderNav()}
          </div>
          <button
            type="button"
            className="flex-1 cursor-default bg-ink/40"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      ) : null}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[60px] shrink-0 items-center justify-between border-b border-border bg-surface px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="rounded p-1.5 text-ink hover:bg-canvas md:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold text-ink">{institutionName}</span>
                {institutionCode ? (
                  <span className="rounded border border-border bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-muted">
                    {institutionCode}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Notifications"
              className="rounded border border-border bg-surface p-1.5 text-muted hover:bg-canvas hover:text-ink"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="hidden border-l border-border pl-3 text-right sm:block">
              <p className="text-xs font-medium text-ink">{userName}</p>
              <p className="text-[11px] text-muted">{userRole}</p>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
