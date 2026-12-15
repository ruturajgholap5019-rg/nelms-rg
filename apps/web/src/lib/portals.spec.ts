import { describe, expect, it } from 'vitest';
import { PORTAL_DIRECTORY, buildStudentPortalPath } from './portals';

describe('portals', () => {
  it('lists all 6 governed portal workspaces', () => {
    expect(PORTAL_DIRECTORY).toHaveLength(6);
  });

  it('builds valid student portal paths and rejects invalid codes', () => {
    expect(buildStudentPortalPath('college-a')).toBe('/student/college-a');
    expect(() => buildStudentPortalPath('College_A')).toThrow();
  });
});
