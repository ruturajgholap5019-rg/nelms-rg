import { AppShell, PageHeader, StatePanel, StatusBadge } from '@nclms/ui';
import { institutionSlugSchema } from '@nclms/validation';
import { getProviderNav } from '@/lib/navigation';
import { ProviderDeliveryPanel } from './provider-delivery-panel';

export default async function ProviderDashboardPage({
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
          title="Invalid provider code"
          description="The requested external provider identifier is invalid."
          actionLabel="Return to directory"
          actionHref="/"
        />
      </main>
    );
  }

  return (
    <AppShell
      portalTitle="External Provider"
      institutionName={`Provider (${parsed.data})`}
      institutionCode={parsed.data.toUpperCase()}
      userName="Provider Coordinator"
      userRole="External Provider Admin"
      navGroups={getProviderNav(parsed.data)}
    >
      <PageHeader
        title="Provider Delivery Dashboard"
        description="Approved course offerings, multi-college batches, attendance, and credit recognition submissions."
        breadcrumbs={[{ label: 'Provider' }, { label: parsed.data }, { label: 'Dashboard' }]}
        actions={<StatusBadge label="Phase 7 Delivery" tone="success" />}
      />

      <ProviderDeliveryPanel slug={parsed.data} />
    </AppShell>
  );
}
