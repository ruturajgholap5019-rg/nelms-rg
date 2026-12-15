import { PortalSectionPage } from '@/components/portal-section-page';
import { ProviderDeliveryPanel } from '../provider-delivery-panel';

export default async function ProviderSectionPage({
  params,
}: {
  params: Promise<{ slug: string; section: string[] }>;
}) {
  const { slug, section } = await params;
  const content =
    section[0] === 'attendance' ? <ProviderDeliveryPanel slug={slug} /> : undefined;
  return (
    <PortalSectionPage portal="provider" slug={slug} section={section}>
      {content}
    </PortalSectionPage>
  );
}
