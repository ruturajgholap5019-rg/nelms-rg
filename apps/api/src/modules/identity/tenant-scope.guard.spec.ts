import { BadRequestException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { IdentityService } from './identity.service';
import { TenantScopeGuard } from './tenant-scope.guard';

describe('TenantScopeGuard', () => {
  let reflector: Reflector;
  let identityServiceMock: { authorizeTenantAccess: jest.Mock };
  let guard: TenantScopeGuard;

  beforeEach(() => {
    reflector = new Reflector();
    identityServiceMock = {
      authorizeTenantAccess: jest.fn().mockResolvedValue({
        institutionId: 'inst-1',
        institutionSlug: 'college-a',
      }),
    };
    guard = new TenantScopeGuard(reflector, identityServiceMock as unknown as IdentityService);
  });

  function mockContext(req: Record<string, unknown>): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => req,
      }),
      getHandler: () => (() => {}),
      getClass: () => class {},
    } as unknown as ExecutionContext;
  }

  it('rejects unauthenticated requests with 401', async () => {
    const ctx = mockContext({ params: { slug: 'college-a' }, header: () => undefined });
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects invalid institution slug with 400', async () => {
    const ctx = mockContext({
      principal: { userId: 'u1' },
      params: { slug: 'INVALID_SLUG!' },
      header: () => undefined,
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(BadRequestException);
  });

  it('resolves tenant context via IdentityService and attaches req.tenant', async () => {
    const req: Record<string, unknown> = {
      principal: { userId: 'u1' },
      params: { slug: 'college-a' },
      header: () => undefined,
      requestId: 'req-1',
    };
    const ok = await guard.canActivate(mockContext(req));
    expect(ok).toBe(true);
    expect(req.tenant).toEqual({
      institutionId: 'inst-1',
      institutionSlug: 'college-a',
    });
  });

  it('scopes student self-delivery routes to institution membership', async () => {
    const req: Record<string, unknown> = {
      principal: {
        userId: 'student-1',
        memberships: [{ portalScope: 'STUDENT' }],
      },
      params: { slug: 'college-a' },
      header: () => undefined,
      url: '/api/v1/institutions/college-a/sessions/attendance/self',
    };
    const reflector = new Reflector();
    reflector.getAllAndOverride = jest
      .fn()
      .mockImplementation((_key: string) => _key === 'nclms:required_permissions' ? ['student:read'] : 'slug');
    const guardWithMetadata = new TenantScopeGuard(reflector, identityServiceMock as unknown as IdentityService);
    await guardWithMetadata.canActivate(mockContext(req));
    expect(identityServiceMock.authorizeTenantAccess).toHaveBeenCalledWith(
      req.principal,
      'college-a',
      ['institution:read'],
      undefined,
    );
  });
});
