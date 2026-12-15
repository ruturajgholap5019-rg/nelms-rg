import { AppShell, PageHeader, StatePanel } from '@nclms/ui';
import { institutionSlugSchema } from '@nclms/validation';
import { ReportsPanel } from '@/components/reports-panel';
import { getCollegeNav } from '@/lib/navigation';

export default async function CollegeReportsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const parsed = institutionSlugSchema.safeParse(slug);
  if (!parsed.success) {
    return <main className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center px-6"><StatePanel variant="not-found" title="Invalid college code" description="The requested college identifier is invalid." actionLabel="Return to directory" actionHref="/" /></main>;
  }

  return (
    <AppShell
      portalTitle="College Portal"
      institutionName={`College (${parsed.data})`}
      institutionCode={parsed.data.toUpperCase()}
      userName="College Coordinator"
      userRole="College Admin"
      navGroups={getCollegeNav(parsed.data, 'reports')}
    >
      <PageHeader title="Reports & Notifications" description="Institution-scoped aggregate dashboards, asynchronous exports, and email delivery status." breadcrumbs={[{ label: 'College' }, { label: parsed.data }, { label: 'Reports' }]} />
      <ReportsPanel slug={parsed.data} />
    </AppShell>
  );
}
