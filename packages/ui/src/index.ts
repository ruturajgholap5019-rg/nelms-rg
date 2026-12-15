'use client';

export const NCLMS_TOKENS = {
  colors: {
    primaryInk: '#18364D',
    deepNavy: '#142B3D',
    tealAccent: '#1D7775',
    blueAccent: '#356B91',
    canvas: '#F5F7FA',
    surface: '#FFFFFF',
    border: '#E5EBF0',
    mutedText: '#647484',
    success: '#287A55',
    warning: '#A66B17',
    danger: '#B54747',
  },
  layout: {
    sidebarWidthPx: 272,
    collapsedSidebarWidthPx: 76,
    topbarHeightPx: 76,
    contentMaxWidthPx: 1440,
  },
} as const;

export * from './components/Button';
export * from './components/StatusBadge';
export * from './components/PageHeader';
export * from './components/StatePanel';
export * from './components/DataTable';
export * from './components/SlideOverDrawer';
export * from './components/AppShell';
export * from './components/StudentShell';
