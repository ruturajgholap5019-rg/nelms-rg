import { PortalSectionPage } from '@/components/portal-section-page';

export default async function CollegeSectionPage({
  params,
}: {
  params: Promise<{ slug: string; section: string[] }>;
}) {
  const { slug, section } = await params;
  return <PortalSectionPage portal="college" slug={slug} section={section} />;
}
