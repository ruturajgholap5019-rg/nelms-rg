'use client';

import * as React from 'react';
import { Bell, ChevronDown, Command, Menu, PanelLeftClose, PanelLeftOpen, Search, X } from 'lucide-react';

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

  const renderNav = (mobile = false) => (
    <nav aria-label={`${portalTitle} navigation`} className="flex-1 space-y-7 overflow-y-auto px-3 py-5">
      {navGroups.map((group) => (
        <div key={group.heading}>
          {!sidebarCollapsed || mobile ? (
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
              {group.heading}
            </p>
          ) : null}
          <ul className="space-y-1">
            {group.items.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  aria-current={item.active ? 'page' : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`group relative flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-[13px] transition-colors duration-150 ${
                    item.active
                      ? 'bg-white/[0.12] font-semibold text-white shadow-sm before:absolute before:bottom-2 before:left-0 before:top-2 before:w-[3px] before:rounded-r-full before:bg-teal-300'
                      : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
                  }`}
                  title={sidebarCollapsed && !mobile ? item.label : undefined}
                >
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-semibold tracking-wide ${
                    item.active ? 'bg-teal-400/20 text-teal-100' : 'bg-white/[0.06] text-slate-400 group-hover:text-white'
                  }`}>
                    {item.label.slice(0, 1).toUpperCase()}
                  </span>
                  {!sidebarCollapsed || mobile ? <span className="min-w-0 flex-1 truncate">{item.label}</span> : null}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#172B3A]">
      <aside className={`fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-white/10 bg-[#142B3D] text-white shadow-[8px_0_32px_rgba(15,35,52,0.06)] transition-[width] duration-200 md:flex ${
        sidebarCollapsed ? 'w-[76px]' : 'w-[272px]'
      }`}>
        <div className="flex h-[76px] shrink-0 items-center gap-3 border-b border-white/[0.08] px-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1D7775] text-sm font-bold tracking-tight text-white shadow-lg shadow-black/10">
            NC
          </div>
          {!sidebarCollapsed ? (
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold tracking-[0.02em] text-white">NCLMS</p>
              <p className="mt-0.5 truncate text-[10px] font-medium uppercase tracking-[0.13em] text-slate-400">Academic workspace</p>
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((value) => !value)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>
        {!sidebarCollapsed ? (
          <div className="border-b border-white/[0.08] px-5 py-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-500">Current workspace</p>
            <p className="mt-2 truncate text-sm font-semibold text-slate-100">{portalTitle}</p>
            <p className="mt-1 truncate text-xs text-slate-400">{institutionName}</p>
          </div>
        ) : null}
        {renderNav()}
        <div className="border-t border-white/[0.08] p-4">
          {!sidebarCollapsed ? (
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">NCLMS workspace</p>
              <p className="mt-1 text-xs leading-5 text-slate-300">A connected view of learning and academic records.</p>
            </div>
          ) : <div className="mx-auto h-2 w-2 rounded-full bg-teal-400" />}
        </div>
      </aside>

      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
          <div className="flex w-[min(86vw,320px)] flex-col bg-[#142B3D] text-white shadow-2xl">
            <div className="flex h-[76px] items-center justify-between border-b border-white/[0.08] px-5">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1D7775] text-xs font-bold">NC</div>
                <div><p className="text-sm font-semibold">NCLMS</p><p className="text-[10px] text-slate-400">{portalTitle}</p></div>
              </div>
              <button type="button" onClick={() => setMobileMenuOpen(false)} aria-label="Close navigation" className="rounded-lg p-2 text-slate-300 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNav(true)}
          </div>
          <button type="button" className="flex-1 bg-slate-950/55" aria-label="Close navigation menu" onClick={() => setMobileMenuOpen(false)} />
        </div>
      ) : null}

      <div className={`min-h-screen transition-[padding] duration-200 ${sidebarCollapsed ? 'md:pl-[76px]' : 'md:pl-[272px]'}`}>
        <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-[#E7ECF1] bg-white/95 px-4 backdrop-blur-xl sm:px-7 lg:px-9">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => setMobileMenuOpen(true)} aria-label="Open navigation" className="rounded-xl border border-[#E5EBF0] p-2 text-slate-600 hover:bg-slate-50 md:hidden">
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-[#203B52]">{institutionName}</p>
              <div className="mt-1 flex items-center gap-2">
                <span className="truncate text-[11px] text-slate-500">{portalTitle}</span>
                {institutionCode ? <span className="rounded-md border border-[#E4EBEF] bg-[#F7F9FB] px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wide text-slate-500">{institutionCode}</span> : null}
              </div>
            </div>
          </div>
          <div className="ml-4 flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="hidden items-center gap-2 rounded-xl border border-[#E7ECF1] bg-[#F8FAFC] px-3 py-2 text-[11px] text-slate-400 lg:flex">
              <Search className="h-3.5 w-3.5" />
              <span>Search workspace</span>
              <span className="ml-3 flex items-center gap-0.5 rounded border border-[#E2E8EE] bg-white px-1.5 py-0.5 font-mono text-[9px] text-slate-500"><Command className="h-2.5 w-2.5" /> K</span>
            </div>
            <button type="button" aria-label="Notifications" className="relative rounded-xl border border-[#E7ECF1] bg-white p-2.5 text-slate-500 transition hover:bg-slate-50 hover:text-[#203B52]">
              <Bell className="h-[17px] w-[17px]" />
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#D28A46]" />
            </button>
            <div className="flex items-center gap-2.5 border-l border-[#E9EEF2] pl-3 sm:pl-4">
              <div className="hidden h-9 w-9 items-center justify-center rounded-full bg-[#E7F1F0] text-xs font-semibold text-[#236C69] sm:flex">
                {userName.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}
              </div>
              <div className="hidden min-w-0 sm:block">
                <p className="max-w-[150px] truncate text-xs font-semibold text-[#263D50]">{userName}</p>
                <p className="mt-0.5 max-w-[150px] truncate text-[10px] text-slate-500">{userRole}</p>
              </div>
              <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 sm:block" />
            </div>
          </div>
        </header>
        <main className="min-h-[calc(100vh-76px)] px-4 py-6 sm:px-7 sm:py-8 lg:px-9">
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
