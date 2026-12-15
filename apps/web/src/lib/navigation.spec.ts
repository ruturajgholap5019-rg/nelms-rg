import { describe, expect, it } from 'vitest';
import {
  getCollegeNav,
  getEvaluatorNav,
  getPlatformNav,
  getProviderNav,
  getStudentNav,
  getUniversityNav,
} from './navigation';

describe('portal navigation builders', () => {
  it('scopes university, college, provider, and student links to the active slug', () => {
    expect(getUniversityNav('univ-1')[0]?.items[1]?.href).toBe('/university/univ-1/colleges');
    expect(getCollegeNav('col-a')[0]?.items[1]?.href).toBe('/college/col-a/students');
    expect(getProviderNav('prov-x')[0]?.items[2]?.href).toBe('/provider/prov-x/courses');
    expect(getStudentNav('col-a')[1]?.href).toBe('/student/col-a/basket');
  });

  it('marks active route item for platform and evaluator portals', () => {
    const platform = getPlatformNav('/platform');
    expect(platform[0]?.items[0]?.active).toBe(true);
    const evaluator = getEvaluatorNav('grading');
    expect(evaluator[0]?.items[2]?.active).toBe(true);
  });
});
