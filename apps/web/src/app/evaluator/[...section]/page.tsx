import { PortalSectionPage } from '@/components/portal-section-page';
import { EvaluatorAssessmentPanel } from '../evaluator-assessment-panel';

export default async function EvaluatorSectionPage({
  params,
}: {
  params: Promise<{ section: string[] }>;
}) {
  const { section } = await params;
  const content =
    section[0] === 'evidence' || section[0] === 'grading' ? (
      <EvaluatorAssessmentPanel />
    ) : undefined;
  return (
    <PortalSectionPage portal="evaluator" section={section}>
      {content}
    </PortalSectionPage>
  );
}
