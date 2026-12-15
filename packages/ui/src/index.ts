'use client';

export const NCLMS_TOKENS = {
  colors: {
    primaryInk: '#172B3A',
    deepNavy: '#203B52',
    tealAccent: '#137C78',
    blueAccent: '#356B91',
    canvas: '#F4F6F8',
    surface: '#FFFFFF',
    border: '#DCE3E8',
    mutedText: '#647484',
    success: '#287A55',
    warning: '#A66B17',
    danger: '#B54747',
  },
  layout: {
    sidebarWidthPx: 240,
    topbarHeightPx: 60,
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
