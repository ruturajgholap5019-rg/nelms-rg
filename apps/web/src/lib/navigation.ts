import type { NavGroup, NavItem } from '@nclms/ui';

export function getPlatformNav(activePath = '/platform'): NavGroup[] {
  return [
    {
      heading: 'Platform',
      items: [
        { label: 'Overview', href: '/platform', active: activePath === '/platform' },
        { label: 'Institutions', href: '/platform/institutions', active: activePath === '/platform/institutions' },
        { label: 'Relationships', href: '/platform/relationships', active: activePath === '/platform/relationships' },
        { label: 'Users & Roles', href: '/platform/users', active: activePath === '/platform/users' },
      ],
    },
    {
      heading: 'Governance',
      items: [
        { label: 'Audit Review', href: '/platform/audit', active: activePath === '/platform/audit' },
        { label: 'System Settings', href: '/platform/settings', active: activePath === '/platform/settings' },
      ],
    },
  ];
}

export function getUniversityNav(slug: string, activePath = ''): NavGroup[] {
  const base = `/university/${slug}`;
  return [
    {
      heading: 'Governance',
      items: [
        { label: 'Dashboard', href: base, active: activePath === '' },
        { label: 'Colleges', href: `${base}/colleges`, active: activePath === 'colleges' },
        { label: 'Programmes & Curricula', href: `${base}/programmes`, active: activePath === 'programmes' },
        { label: 'Credit Policies', href: `${base}/policies`, active: activePath === 'policies' },
      ],
    },
    {
      heading: 'Approvals & Oversight',
      items: [
        { label: 'External Providers', href: `${base}/providers`, active: activePath === 'providers' },
        { label: 'Course Approvals', href: `${base}/course-approvals`, active: activePath === 'course-approvals' },
        { label: 'Recognition & Transfers', href: `${base}/oversight`, active: activePath === 'oversight' },
        { label: 'Reports & Audit', href: `${base}/reports`, active: activePath === 'reports' },
      ],
    },
  ];
}

export function getCollegeNav(slug: string, activePath = ''): NavGroup[] {
  const base = `/college/${slug}`;
  return [
    {
      heading: 'Students & Academics',
      items: [
        { label: 'Dashboard', href: base, active: activePath === '' },
        { label: 'Student Registry', href: `${base}/students`, active: activePath === 'students' },
        { label: 'Enrolment & Basket', href: `${base}/enrolment`, active: activePath === 'enrolment' },
        { label: 'Courses & Batches', href: `${base}/courses`, active: activePath === 'courses' },
      ],
    },
    {
      heading: 'Delivery & Credits',
      items: [
        { label: 'Attendance & Hours', href: `${base}/attendance`, active: activePath === 'attendance' },
        { label: 'Assessment', href: `${base}/assessment`, active: activePath === 'assessment' },
        { label: 'Credit Ledger', href: `${base}/credits`, active: activePath === 'credits' },
        { label: 'Recognition Requests', href: `${base}/recognition`, active: activePath === 'recognition' },
        { label: 'Progression & Transfers', href: `${base}/progression`, active: activePath === 'progression' },
      ],
    },
    {
      heading: 'Administration',
      items: [
        { label: 'Certificates', href: `${base}/certificates`, active: activePath === 'certificates' },
        { label: 'Reports', href: `${base}/reports`, active: activePath === 'reports' },
        { label: 'Settings', href: `${base}/settings`, active: activePath === 'settings' },
      ],
    },
  ];
}

export function getProviderNav(slug: string, activePath = ''): NavGroup[] {
  const base = `/provider/${slug}`;
  return [
    {
      heading: 'Provider Operations',
      items: [
        { label: 'Dashboard', href: base, active: activePath === '' },
        { label: 'Profile & Approval', href: `${base}/profile`, active: activePath === 'profile' },
        { label: 'Courses & Offerings', href: `${base}/courses`, active: activePath === 'courses' },
        { label: 'Batches & Roster', href: `${base}/batches`, active: activePath === 'batches' },
      ],
    },
    {
      heading: 'Delivery & Recognition',
      items: [
        { label: 'Attendance', href: `${base}/attendance`, active: activePath === 'attendance' },
        { label: 'Evidence & Assessment', href: `${base}/assessment`, active: activePath === 'assessment' },
        { label: 'Recognition Requests', href: `${base}/recognition`, active: activePath === 'recognition' },
      ],
    },
  ];
}

export function getEvaluatorNav(activePath = ''): NavGroup[] {
  return [
    {
      heading: 'Evaluation Workspace',
      items: [
        { label: 'Assigned Batches', href: '/evaluator', active: activePath === '' },
        { label: 'Evidence Queue', href: '/evaluator/evidence', active: activePath === 'evidence' },
        { label: 'Rubrics & Grading', href: '/evaluator/grading', active: activePath === 'grading' },
        { label: 'Decision Log', href: '/evaluator/history', active: activePath === 'history' },
      ],
    },
  ];
}

export function getStudentNav(collegeCode: string, activePath = ''): NavItem[] {
  const base = `/student/${collegeCode}`;
  return [
    { label: 'Overview', href: base, active: activePath === '' },
    { label: 'Course Basket', href: `${base}/basket`, active: activePath === 'basket' },
    { label: 'Activity & Journal', href: `${base}/activities`, active: activePath === 'activities' },
    { label: 'Attendance', href: `${base}/attendance`, active: activePath === 'attendance' },
    { label: 'Credit Wallet', href: `${base}/credits`, active: activePath === 'credits' },
    { label: 'Requests', href: `${base}/requests`, active: activePath === 'requests' },
    { label: 'Certificates', href: `${base}/certificates`, active: activePath === 'certificates' },
  ];
}
