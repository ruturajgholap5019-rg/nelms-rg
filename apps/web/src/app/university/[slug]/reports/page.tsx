import { AppShell, PageHeader, StatePanel } from '@nclms/ui';
import { institutionSlugSchema } from '@nclms/validation';
import { ReportsPanel } from '@/components/reports-panel';
import { getUniversityNav } from '@/lib/navigation';

export default async function UniversityReportsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const parsed = institutionSlugSchema.safeParse(slug);
  if (!parsed.success) {
    return <main className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center px-6"><StatePanel variant="not-found" title="Invalid university code" description="The requested university identifier is invalid." actionLabel="Return to directory" actionHref="/" /></main>;
  }

  return (
    <AppShell
      portalTitle="University Authority"
      institutionName={`University (${parsed.data})`}
      institutionCode={parsed.data.toUpperCase()}
      userName="Academic Officer"
      userRole="University Admin"
      navGroups={getUniversityNav(parsed.data, 'reports')}
    >
      <PageHeader title="Reports & Notifications" description="Reports are scoped to the canonical institution resolved by your authenticated access." breadcrumbs={[{ label: 'University' }, { label: parsed.data }, { label: 'Reports' }]} />
      <ReportsPanel slug={parsed.data} />
    </AppShell>
  );
}
