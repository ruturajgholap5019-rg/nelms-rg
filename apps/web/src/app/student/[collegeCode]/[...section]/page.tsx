import { PortalSectionPage } from '@/components/portal-section-page';
import { AssessmentPanel } from '../assessment-panel';
import { CreditPanel } from '../credit-panel';
import { StudentDeliveryPanel } from '../delivery-panel';
import { ProgressionPanel } from '../progression-panel';

export default async function StudentSectionPage({
  params,
}: {
  params: Promise<{ collegeCode: string; section: string[] }>;
}) {
  const { collegeCode, section } = await params;
  let content: React.ReactNode;

  switch (section[0]) {
    case 'activities':
    case 'attendance':
      content = <StudentDeliveryPanel slug={collegeCode} />;
      break;
    case 'assessment':
      content = <AssessmentPanel slug={collegeCode} />;
      break;
    case 'certificates':
    case 'requests':
      content = <ProgressionPanel slug={collegeCode} />;
      break;
    case 'credits':
      content = <CreditPanel slug={collegeCode} />;
      break;
    default:
      content = undefined;
  }

  return (
    <PortalSectionPage portal="student" slug={collegeCode} section={section}>
      {content}
    </PortalSectionPage>
  );
}
