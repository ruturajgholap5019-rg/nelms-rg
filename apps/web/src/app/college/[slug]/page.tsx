import { AppShell, PageHeader, StatePanel, StatusBadge } from '@nclms/ui';
import { institutionSlugSchema } from '@nclms/validation';
import { getCollegeNav } from '@/lib/navigation';

export default async function CollegeDashboardPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const parsed = institutionSlugSchema.safeParse(slug);

  if (!parsed.success) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center px-6">
        <StatePanel
          variant="not-found"
          title="Invalid college code"
          description="The requested college identifier does not match the canonical institutional slug format."
          actionLabel="Return to directory"
          actionHref="/"
        />
      </main>
    );
  }

  return (
    <AppShell
      portalTitle="College Portal"
      institutionName={`College (${parsed.data})`}
      institutionCode={parsed.data.toUpperCase()}
      userName="College Coordinator"
      userRole="College Admin"
      navGroups={getCollegeNav(parsed.data)}
    >
      <PageHeader
        title="College Operations Dashboard"
        description="Student registry, course offerings, credit ledger, and external recognition decisions."
        breadcrumbs={[{ label: 'College' }, { label: parsed.data }, { label: 'Dashboard' }]}
        actions={<StatusBadge label="Phase 2 Shell" tone="info" />}
      />

      <StatePanel
        variant="empty"
        title="No active semester records"
        description="Student enrolments, course baskets, and pending recognition requests will load here in Phase 4–9."
      />
    </AppShell>
  );
}
