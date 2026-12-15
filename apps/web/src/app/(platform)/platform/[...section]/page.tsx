import { PortalSectionPage } from '@/components/portal-section-page';

export default async function PlatformSectionPage({
  params,
}: {
  params: Promise<{ section: string[] }>;
}) {
  const { section } = await params;
  return <PortalSectionPage portal="platform" section={section} />;
}
