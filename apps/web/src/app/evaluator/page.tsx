import { AppShell, PageHeader, StatusBadge } from '@nclms/ui';
import { getEvaluatorNav } from '@/lib/navigation';
import { EvaluatorDeliveryPanel } from './evaluator-delivery-panel';
import { EvaluatorAssessmentPanel } from './evaluator-assessment-panel';

export default function EvaluatorDashboardPage() {
  return (
    <AppShell
      portalTitle="Evaluator Workspace"
      institutionName="Assigned Evaluation Scope"
      institutionCode="EVAL"
      userName="Assigned Evaluator"
      userRole="Evaluator"
      navGroups={getEvaluatorNav()}
    >
      <PageHeader
        title="Assigned Evaluations"
        description="Review student evidence, learning outcomes, and submit rubric-based assessments."
        breadcrumbs={[{ label: 'Evaluator' }, { label: 'Assigned Batches' }]}
        actions={<StatusBadge label="Phase 7 Review" tone="success" />}
      />

      <EvaluatorDeliveryPanel />
      <EvaluatorAssessmentPanel />
    </AppShell>
  );
}
