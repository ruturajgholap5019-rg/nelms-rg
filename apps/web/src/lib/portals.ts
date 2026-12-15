import { PortalScope } from '@nclms/types';
import { institutionSlugSchema } from '@nclms/validation';

export interface PortalEntry {
  scope: PortalScope;
  label: string;
  routePattern: string;
  previewHref: string;
  description: string;
}

export const PORTAL_DIRECTORY: readonly PortalEntry[] = [
  {
    scope: PortalScope.PLATFORM,
    label: 'Platform Administration',
    routePattern: '/platform/*',
    previewHref: '/platform',
    description: 'Platform onboarding, global configuration, and governed support.',
  },
  {
    scope: PortalScope.UNIVERSITY,
    label: 'University / Academic Authority',
    routePattern: '/university/{slug}/*',
    previewHref: '/university/demo-univ',
    description: 'Governed colleges, programmes, curriculum versions, and credit policies.',
  },
  {
    scope: PortalScope.COLLEGE,
    label: 'College Administration',
    routePattern: '/college/{slug}/*',
    previewHref: '/college/demo-college',
    description: 'Student registry, course offerings, credit ledger, and recognition decisions.',
  },
  {
    scope: PortalScope.EXTERNAL_PROVIDER,
    label: 'External Learning Provider',
    routePattern: '/provider/{slug}/*',
    previewHref: '/provider/demo-provider',
    description: 'Approved course delivery, batches, attendance, and recognition submissions.',
  },
  {
    scope: PortalScope.EVALUATOR,
    label: 'Evaluator / Mentor',
    routePattern: '/evaluator/*',
    previewHref: '/evaluator',
    description: 'Assigned batches, evidence verification, rubrics, and assessment.',
  },
  {
    scope: PortalScope.STUDENT,
    label: 'Student Portal',
    routePattern: '/student/{collegeShortCode}/*',
    previewHref: '/student/demo-college',
    description: 'Institution-scoped course basket, activity logs, credits, and certificates.',
  },
];

export function buildStudentPortalPath(collegeShortCode: string): string {
  const validCode = institutionSlugSchema.parse(collegeShortCode);
  return `/student/${validCode}`;
}
