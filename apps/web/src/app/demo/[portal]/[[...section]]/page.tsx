import { notFound } from 'next/navigation';
import { DemoWorkspace } from '@/components/demo-workspace';

const portals = ['platform','university','college','student','provider','evaluator'] as const;
type Portal = (typeof portals)[number];

const slugs: Record<Portal,string> = {
  platform:'nclms-platform',
  university:'demo-university',
  college:'modern-college',
  student:'modern-college',
  provider:'deepentra-provider',
  evaluator:'evaluator-scope',
};

export default async function DemoPortalPage({ params }: { params: Promise<{ portal: string; section?: string[] }> }) {
  const { portal, section = [] } = await params;
  if (!portals.includes(portal as Portal)) notFound();
  const selected = portal as Portal;
  return <DemoWorkspace portal={selected} slug={slugs[selected]} section={section} />;
}
