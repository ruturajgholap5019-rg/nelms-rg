import { ArrowLeft, CircleHelp } from 'lucide-react';
import { AppShell, PageHeader, StatusBadge } from '@nclms/ui';
import { institutionSlugSchema } from '@nclms/validation';
import {
  getCollegeNav,
  getEvaluatorNav,
  getPlatformNav,
  getProviderNav,
  getStudentNav,
  getUniversityNav,
} from '@/lib/navigation';

type PortalSectionContext =
  | { portal: 'platform' | 'evaluator'; section: string[] }
  | {
      portal: 'college' | 'provider' | 'student' | 'university';
      slug: string;
      section: string[];
    };

type PortalSectionPageProps = PortalSectionContext & {
  children?: React.ReactNode;
};

function humanize(value: string): string {
  return value
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function PortalSectionPage(props: PortalSectionPageProps) {
  const { portal, section, children } = props;
  const slug = 'slug' in props ? props.slug : undefined;
  const parsedSlug = slug === undefined ? undefined : institutionSlugSchema.safeParse(slug);

  if (parsedSlug && !parsedSlug.success) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl items-center justify-center px-6">
        <div className="w-full rounded-2xl border border-border bg-surface p-8 text-center shadow-sm">
          <CircleHelp className="mx-auto h-8 w-8 text-muted" aria-hidden="true" />
          <h1 className="mt-4 text-lg font-semibold text-ink">Invalid institution code</h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            Check the institution-specific portal address and try again.
          </p>
          <a
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-navy px-4 py-2.5 text-sm font-medium text-white transition hover:bg-navy/90"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Return to portal directory
          </a>
        </div>
      </main>
    );
  }

  const tenantSlug = parsedSlug?.success ? parsedSlug.data : undefined;
  const basePath =
    portal === 'platform'
      ? '/platform'
      : portal === 'evaluator'
        ? '/evaluator'
        : `/${portal}/${tenantSlug}`;
  const pagePath = `${basePath}/${section.join('/')}`;
  const navGroups =
    portal === 'platform'
      ? getPlatformNav(pagePath)
      : portal === 'evaluator'
        ? getEvaluatorNav(section[0])
        : portal === 'college'
          ? getCollegeNav(tenantSlug!, section[0])
          : portal === 'university'
            ? getUniversityNav(tenantSlug!, section[0])
            : portal === 'provider'
              ? getProviderNav(tenantSlug!, section[0])
              : [{ heading: 'Student', items: getStudentNav(tenantSlug!, section[0]) }];
  const navItem = navGroups.flatMap((group) => group.items).find((item) => item.href === pagePath);
  const title = navItem?.label ?? section.map(humanize).join(' / ');
  const portalTitle =
    portal === 'platform'
      ? 'Platform Administration'
      : portal === 'university'
        ? 'University Authority'
        : portal === 'college'
          ? 'College Portal'
          : portal === 'provider'
            ? 'External Provider'
            : portal === 'evaluator'
              ? 'Evaluator Workspace'
              : 'Student Portal';
  const institutionName =
    portal === 'platform'
      ? 'NCLMS Platform'
      : portal === 'evaluator'
        ? 'Assigned Evaluation Scope'
        : `${portal === 'university' ? 'University' : portal === 'provider' ? 'Provider' : 'College'} (${tenantSlug})`;
  const userName =
    portal === 'platform'
      ? 'Platform Operator'
      : portal === 'university'
        ? 'Academic Officer'
        : portal === 'college'
          ? 'College Coordinator'
          : portal === 'provider'
            ? 'Provider Coordinator'
            : portal === 'evaluator'
              ? 'Assigned Evaluator'
              : 'Student';
  const userRole =
    portal === 'platform'
      ? 'Platform Admin'
      : portal === 'university'
        ? 'University Admin'
        : portal === 'college'
          ? 'College Admin'
          : portal === 'provider'
            ? 'External Provider'
            : portal === 'evaluator'
              ? 'Evaluator'
              : 'Student';

  return (
    <AppShell
      portalTitle={portalTitle}
      institutionName={institutionName}
      institutionCode={tenantSlug?.toUpperCase() ?? (portal === 'evaluator' ? 'EVAL' : undefined)}
      userName={userName}
      userRole={userRole}
      navGroups={navGroups}
    >
      <div className="mx-auto max-w-7xl">
        <PageHeader
          title={title}
          description={`${portalTitle} workspace`}
          breadcrumbs={[
            { label: portalTitle, href: basePath },
            { label: title },
          ]}
          actions={<StatusBadge label={children ? 'Available' : 'Screen not connected'} tone={children ? 'success' : 'warning'} />}
        />
        {children ?? (
          <section className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(260px,0.8fr)]">
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-canvas text-muted">
                <CircleHelp className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-5 text-xl font-semibold tracking-tight text-ink">
                This workspace does not have a dedicated screen yet
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
                The sidebar destination is recognized, but its interactive page is not connected in
                this build. No record was changed. Use an available workspace or return to the
                portal overview.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href={basePath}
                  className="inline-flex items-center gap-2 rounded-lg bg-navy px-4 py-2.5 text-sm font-medium text-white transition hover:bg-navy/90"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Return to overview
                </a>
                {(portal === 'college' || portal === 'university') && (
                  <a
                    href={`${basePath}/reports`}
                    className="inline-flex items-center rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-canvas"
                  >
                    Open reports
                  </a>
                )}
              </div>
            </div>
            <aside className="rounded-2xl bg-navy p-6 text-white sm:p-7">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/60">
                NCLMS workspace
              </p>
              <h3 className="mt-3 text-lg font-semibold">Your records remain protected</h3>
              <p className="mt-2 text-sm leading-6 text-white/70">
                This message is about the missing screen only. Access to institutional records
                continues to be checked by the API.
              </p>
              <a
                href="/"
                className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-white underline-offset-4 hover:underline"
              >
                Portal directory <span aria-hidden="true">→</span>
              </a>
            </aside>
          </section>
        )}
      </div>
    </AppShell>
  );
}
