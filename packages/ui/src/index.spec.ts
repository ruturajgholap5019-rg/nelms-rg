import { describe, expect, it } from 'vitest';
import { NCLMS_TOKENS } from './index';

describe('NCLMS_TOKENS', () => {
  it('defines institutional slate and deep teal palette', () => {
    expect(NCLMS_TOKENS.colors.primaryInk).toBe('#172B3A');
    expect(NCLMS_TOKENS.colors.deepNavy).toBe('#203B52');
    expect(NCLMS_TOKENS.colors.tealAccent).toBe('#137C78');
    expect(NCLMS_TOKENS.layout.sidebarWidthPx).toBe(240);
    expect(NCLMS_TOKENS.layout.topbarHeightPx).toBe(60);
  });
});
