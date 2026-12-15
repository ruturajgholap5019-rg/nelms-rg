import {
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Network,
  ShieldCheck,
  UserRound,
  Workflow,
} from 'lucide-react';
import { PORTAL_DIRECTORY } from '@/lib/portals';

const portalIcons = {
  PLATFORM: ShieldCheck,
  UNIVERSITY: Building2,
  COLLEGE: GraduationCap,
  EXTERNAL_PROVIDER: BookOpenCheck,
  EVALUATOR: ClipboardCheck,
  STUDENT: UserRound,
} as const;

const capabilities = [
  {
    number: '01',
    title: 'Academic structure',
    description: 'Manage institutions, programmes, curriculum versions, course offerings, and academic approvals.',
  },
  {
    number: '02',
    title: 'Learning delivery',
    description: 'Organise learning sessions, attendance, activity submissions, and evidence review.',
  },
  {
    number: '03',
    title: 'Credit recognition',
    description: 'Track verified learning, credit decisions, recognition requests, and programme progress.',
  },
  {
    number: '04',
    title: 'Governance & reporting',
    description: 'Keep institutional responsibilities, audit history, and scoped reports in one system.',
  },
];

const lifecycle = [
  ['01', 'Discover', 'Approved courses and learning opportunities'],
  ['02', 'Participate', 'Sessions, activities, and verified attendance'],
  ['03', 'Evaluate', 'Evidence review and outcome assessment'],
  ['04', 'Recognise', 'Credit decisions and academic progression'],
];

export default function HomePage() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#F7F9FC] text-[#172B3A]">
      <header className="relative z-10 border-b border-[#E3EAF0] bg-white/90">
        <div className="mx-auto flex h-[76px] max-w-[1240px] items-center justify-between px-5 sm:px-8">
          <a href="/" className="flex items-center gap-3" aria-label="NCLMS home">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#183B56] text-sm font-bold tracking-tight text-white">
              NC
            </span>
            <span>
              <span className="block text-[15px] font-bold tracking-[0.01em]">NCLMS</span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#718292]">
                Academic credit ecosystem
              </span>
            </span>
          </a>
          <nav className="hidden items-center gap-8 text-[13px] font-medium text-[#536779] md:flex" aria-label="Main navigation">
            <a href="#workspaces" className="transition hover:text-[#137C78]">Workspaces</a>
            <a href="#capabilities" className="transition hover:text-[#137C78]">Capabilities</a>
            <a href="#lifecycle" className="transition hover:text-[#137C78]">How it works</a>
          </nav>
          <a
            href="/login"
            className="inline-flex items-center gap-2 rounded-lg bg-[#183B56] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#244F6E]"
          >
            Sign in <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </header>

      <section className="relative border-b border-[#E5EBF0] bg-white">
        <div className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full border border-[#E9F0F3]" />
        <div className="pointer-events-none absolute -right-16 -top-16 h-[360px] w-[360px] rounded-full border border-[#E9F0F3]" />
        <div className="relative mx-auto grid max-w-[1240px] gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-16">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#DCEBE9] bg-[#F2F8F7] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.13em] text-[#137C78]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#137C78]" />
              NEP-aligned learning management
            </div>
            <h1 className="mt-7 max-w-[680px] text-[40px] font-semibold leading-[1.12] tracking-[-0.045em] text-[#183B56] sm:text-[54px] lg:text-[60px]">
              One connected system for every stage of learning.
            </h1>
            <p className="mt-6 max-w-[590px] text-[15px] leading-7 text-[#607487] sm:text-[17px]">
              NCLMS brings universities, colleges, learning providers, evaluators, and students into
              one governed academic credit and learning ecosystem.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <a
                href="#workspaces"
                className="inline-flex items-center gap-2 rounded-lg bg-[#137C78] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F6966]"
              >
                Explore workspaces <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href="#lifecycle"
                className="inline-flex items-center gap-2 rounded-lg border border-[#D9E2E9] bg-white px-5 py-3 text-sm font-semibold text-[#29465D] transition hover:border-[#AFC3D0] hover:bg-[#F8FAFC]"
              >
                See the workflow
              </a>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-7 gap-y-3 border-t border-[#E8EDF1] pt-6 text-xs text-[#718292]">
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#137C78]" /> Institution-scoped access</span>
              <span className="inline-flex items-center gap-2"><Network className="h-4 w-4 text-[#137C78]" /> Connected academic roles</span>
            </div>
          </div>

          <div className="relative">
            <div className="rounded-[22px] border border-[#DDE7EC] bg-[#F8FAFC] p-3 shadow-[0_24px_70px_-35px_rgba(24,59,86,0.35)]">
              <div className="rounded-[15px] border border-[#E5EBF0] bg-white p-5 sm:p-6">
                <div className="flex items-center justify-between border-b border-[#EDF1F4] pb-4">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#81909D]">Academic overview</p>
                    <p className="mt-1 text-sm font-semibold text-[#183B56]">Learning lifecycle</p>
                  </div>
                  <span className="rounded-md bg-[#EEF6F5] px-2.5 py-1 text-[10px] font-semibold text-[#137C78]">NCLMS</span>
                </div>
                <div className="mt-5 space-y-3">
                  {lifecycle.map(([number, title, description], index) => (
                    <div key={number} className="flex items-center gap-3 rounded-xl border border-[#E9EEF2] p-3.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EFF5F7] font-mono text-xs font-semibold text-[#315B76]">
                        {number}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#213E54]">{title}</p>
                        <p className="mt-0.5 text-[11px] leading-5 text-[#7A8996]">{description}</p>
                      </div>
                      {index === 3 ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#137C78]" aria-hidden="true" />
                      ) : (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#B6C8D2]" />
                      )}
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex items-center justify-between rounded-lg bg-[#183B56] px-4 py-3 text-white">
                  <div>
                    <p className="text-[10px] font-medium text-white/65">A connected academic journey</p>
                    <p className="mt-0.5 text-xs font-semibold">From learning to recognition</p>
                  </div>
                  <Workflow className="h-5 w-5 text-[#8CD1C8]" aria-hidden="true" />
                </div>
              </div>
            </div>
            <div className="absolute -bottom-5 -left-4 hidden rounded-xl border border-[#DDE7EC] bg-white px-4 py-3 shadow-lg sm:block">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8493A0]">Designed around</p>
              <p className="mt-1 text-xs font-semibold text-[#25445B]">Clear roles. Trusted records.</p>
            </div>
          </div>
        </div>
      </section>

      <section id="workspaces" className="mx-auto max-w-[1240px] px-5 py-16 sm:px-8 sm:py-20">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#137C78]">Role-based access</p>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[#183B56] sm:text-[32px]">Six workspaces. One ecosystem.</h2>
            <p className="mt-3 max-w-[600px] text-sm leading-6 text-[#6B7D8D]">
              Each role works in its own space, with access designed around its institutional responsibilities.
            </p>
          </div>
          <span className="text-xs font-medium text-[#83919D]">Select a workspace to preview</span>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PORTAL_DIRECTORY.map((portal) => {
            const Icon = portalIcons[portal.scope as keyof typeof portalIcons];
            return (
              <a
                key={portal.scope}
                href={portal.previewHref}
                className="group rounded-2xl border border-[#E0E8ED] bg-white p-5 transition duration-200 hover:-translate-y-0.5 hover:border-[#B7D3D0] hover:shadow-[0_14px_36px_-24px_rgba(24,59,86,0.35)] sm:p-6"
              >
                <div className="flex items-start justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF6F5] text-[#137C78] transition group-hover:bg-[#137C78] group-hover:text-white">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-[#9AA8B3] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#137C78]" aria-hidden="true" />
                </div>
                <h3 className="mt-5 text-[15px] font-semibold text-[#203F56]">{portal.label}</h3>
                <p className="mt-2 min-h-[48px] text-[13px] leading-6 text-[#718292]">{portal.description}</p>
                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#137C78]">
                  Open preview <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </a>
            );
          })}
        </div>
        <p className="mt-5 text-[11px] leading-5 text-[#8A98A4]">
          Preview routes use sample institution codes. They do not represent live institutional records or grant production access.
        </p>
      </section>

      <section id="capabilities" className="border-y border-[#E5EBF0] bg-white">
        <div className="mx-auto max-w-[1240px] px-5 py-16 sm:px-8 sm:py-20">
          <div className="max-w-[650px]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#137C78]">Core capabilities</p>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[#183B56] sm:text-[32px]">
              The academic journey, connected end to end.
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#6B7D8D]">
              A structured foundation for managing learning opportunities, institutional review, and credit recognition.
            </p>
          </div>
          <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {capabilities.map((item) => (
              <article key={item.number} className="flex gap-4 border-t border-[#E8EDF1] pt-5">
                <span className="font-mono text-xs font-semibold text-[#137C78]">{item.number}</span>
                <div>
                  <h3 className="text-[15px] font-semibold text-[#24445B]">{item.title}</h3>
                  <p className="mt-2 max-w-[460px] text-[13px] leading-6 text-[#718292]">{item.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="lifecycle" className="mx-auto max-w-[1240px] px-5 py-16 sm:px-8 sm:py-20">
        <div className="rounded-[22px] bg-[#183B56] px-6 py-10 text-white sm:px-10 sm:py-12">
          <div className="max-w-[620px]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8CD1C8]">How NCLMS works</p>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.03em] sm:text-[32px]">Learning becomes a recognised academic record.</h2>
            <p className="mt-3 text-sm leading-6 text-white/65">
              Learning is recorded, reviewed, and recognised through defined institutional responsibilities—not treated as an automatic credit award.
            </p>
          </div>
          <div className="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {lifecycle.map(([number, title, description], index) => (
              <div key={number} className="relative rounded-xl border border-white/15 bg-white/[0.06] p-4">
                <p className="font-mono text-[11px] font-semibold text-[#8CD1C8]">{number}</p>
                <h3 className="mt-4 text-sm font-semibold">{title}</h3>
                <p className="mt-2 text-xs leading-5 text-white/60">{description}</p>
                {index < lifecycle.length - 1 ? (
                  <ArrowRight className="absolute -right-3 top-1/2 z-10 hidden h-5 w-5 -translate-y-1/2 text-[#8CD1C8] lg:block" aria-hidden="true" />
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-[#E3EAF0] bg-white">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-3 px-5 py-7 text-xs text-[#81909D] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p><span className="font-semibold text-[#29465D]">NCLMS</span> · NEP Credit &amp; Learning Management System</p>
          <p>Academic policies and credit approvals remain under the authority of the relevant institution.</p>
        </div>
      </footer>
    </main>
  );
}
