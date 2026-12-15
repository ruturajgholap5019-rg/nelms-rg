import { AppShell, PageHeader, StatePanel, StatusBadge } from '@nclms/ui';
import { getPlatformNav } from '@/lib/navigation';

export default function PlatformDashboardPage() {
  return (
    <AppShell
      portalTitle="Platform Admin"
      institutionName="NCLMS Central Platform"
      institutionCode="PLATFORM"
      userName="Platform Admin"
      userRole="Platform Super Admin"
      navGroups={getPlatformNav('/platform')}
    >
      <PageHeader
        title="Platform Overview"
        description="Institution onboarding, global configuration, and governed support oversight."
        breadcrumbs={[{ label: 'Platform' }, { label: 'Overview' }]}
        actions={<StatusBadge label="Phase 2 Shell" tone="info" />}
      />

      <StatePanel
        variant="empty"
        title="No institutions onboarded yet"
        description="Institution registry and database persistence will be connected in Phase 3–4."
        actionLabel="View Portal Directory"
        actionHref="/"
      />
    </AppShell>
  );
}
