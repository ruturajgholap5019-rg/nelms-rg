import { AppShell, PageHeader, StatePanel, StatusBadge } from '@nclms/ui';
import { institutionSlugSchema } from '@nclms/validation';
import { getUniversityNav } from '@/lib/navigation';

export default async function UniversityDashboardPage({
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
          title="Invalid university code"
          description="The requested university identifier does not match the canonical institutional slug format."
          actionLabel="Return to directory"
          actionHref="/"
        />
      </main>
    );
  }

  return (
    <AppShell
      portalTitle="University Authority"
      institutionName={`University (${parsed.data})`}
      institutionCode={parsed.data.toUpperCase()}
      userName="Academic Officer"
      userRole="University Admin"
      navGroups={getUniversityNav(parsed.data)}
    >
      <PageHeader
        title="Academic Authority Dashboard"
        description="Governed colleges, curriculum versions, credit policies, and external provider approvals."
        breadcrumbs={[{ label: 'University' }, { label: parsed.data }, { label: 'Dashboard' }]}
        actions={<StatusBadge label="Phase 2 Shell" tone="info" />}
      />

      <StatePanel
        variant="empty"
        title="Awaiting institution data"
        description="Affiliated colleges, programme structures, and credit policies will appear here once Phase 4–5 modules are connected."
      />
    </AppShell>
  );
}
