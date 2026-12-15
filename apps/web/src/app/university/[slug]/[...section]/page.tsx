import { PortalSectionPage } from '@/components/portal-section-page';

export default async function UniversitySectionPage({
  params,
}: {
  params: Promise<{ slug: string; section: string[] }>;
}) {
  const { slug, section } = await params;
  return <PortalSectionPage portal="university" slug={slug} section={section} />;
}
