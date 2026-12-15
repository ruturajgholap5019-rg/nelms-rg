import 'reflect-metadata';
import { UnauthorizedException } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { PrismaService } from '../common/prisma.service';
import { AppModule } from '../app.module';
import { HttpExceptionFilter } from '../common/http-exception.filter';
import { AUTH_PROVIDER, type AuthProvider } from '../modules/identity/auth-provider.interface';
import { InstitutionType, PERMISSIONS, PortalScope } from '@nclms/types';

const enabled = process.env.NCLMS_DB_INTEGRATION === '1' && Boolean(process.env.DATABASE_URL);
const suite = enabled ? describe : describe.skip;

class ControlledTestAuthProvider implements AuthProvider {
  constructor(private readonly tokenMap: Map<string, { authProviderId: string; email: string }>) {}

  async verifyToken(token: string) {
    const claims = this.tokenMap.get(token);
    if (!claims) throw new UnauthorizedException('Invalid test token');
    return claims;
  }
}

suite('Authenticated HTTP integration: tenant authorization', () => {
  let prisma: PrismaService;
  let moduleRef: TestingModule;
  let app: Awaited<ReturnType<TestingModule['createNestApplication']>>;
  let baseUrl: string;
  const tokens = new Map<string, { authProviderId: string; email: string }>();

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const university = await prisma.institution.create({
      data: { code: `AUTUNI_${suffix}`, slug: `aut-uni-${suffix}`, name: 'Auth Test University', type: InstitutionType.UNIVERSITY },
    });
    const collegeA = await prisma.institution.create({
      data: { code: `AUTCA_${suffix}`, slug: `aut-college-a-${suffix}`, name: 'Auth Test College A', type: InstitutionType.AFFILIATED_COLLEGE },
    });
    const collegeB = await prisma.institution.create({
      data: { code: `AUTCB_${suffix}`, slug: `aut-college-b-${suffix}`, name: 'Auth Test College B', type: InstitutionType.AFFILIATED_COLLEGE },
    });
    const provider = await prisma.institution.create({
      data: { code: `AUTPROV_${suffix}`, slug: `aut-provider-${suffix}`, name: 'Auth Test Provider', type: InstitutionType.EXTERNAL_PROVIDER },
    });
    const providerB = await prisma.institution.create({
      data: { code: `AUTPROVB_${suffix}`, slug: `aut-provider-b-${suffix}`, name: 'Auth Test Provider B', type: InstitutionType.EXTERNAL_PROVIDER },
    });
    const evaluator = await prisma.institution.create({
      data: { code: `AUTEVAL_${suffix}`, slug: `aut-evaluator-${suffix}`, name: 'Auth Test Evaluator', type: InstitutionType.RECOGNISED_INSTITUTION },
    });
    await prisma.institutionRelationship.create({
      data: { parentInstitutionId: university.id, childInstitutionId: collegeA.id, relationshipType: 'AFFILIATION', effectiveFrom: new Date(Date.now() - 60_000) },
    });

    const createIdentity = async (roleTag: string, institutionId: string, scope: PortalScope, permissions: string[]) => {
      const authProviderId = `test-auth-${roleTag}-${suffix}`;
      const email = `${roleTag}-${suffix}@example.invalid`;
      const user = await prisma.user.create({
        data: { authProviderId, email, fullName: `Test ${roleTag}`, status: 'ACTIVE' },
      });
      const role = await prisma.role.create({
        data: { institutionId, code: `TEST_${roleTag.toUpperCase()}_${suffix}`, name: `Test ${roleTag}`, portalScope: scope, permissions },
      });
      await prisma.userMembership.create({ data: { userId: user.id, institutionId, roleId: role.id } });
      const token = `controlled-test-token-${roleTag}-${suffix}`;
      tokens.set(token, { authProviderId, email });
      return token;
    };

    const [universityToken, collegeAToken, collegeBToken, studentToken, providerToken, providerBToken, evaluatorToken, noCoursePermissionToken, activityManagerToken, activityReaderToken, reportExporterToken, reportPeerToken] = await Promise.all([
      createIdentity('university-admin', university.id, PortalScope.UNIVERSITY, [PERMISSIONS.INSTITUTION_READ]),
      createIdentity('college-admin-a', collegeA.id, PortalScope.COLLEGE, [PERMISSIONS.INSTITUTION_READ, PERMISSIONS.STUDENT_READ, PERMISSIONS.STUDENT_WRITE, PERMISSIONS.COURSE_READ, PERMISSIONS.COURSE_WRITE]),
      createIdentity('college-admin-b', collegeB.id, PortalScope.COLLEGE, [PERMISSIONS.INSTITUTION_READ]),
      createIdentity('student', collegeA.id, PortalScope.STUDENT, [PERMISSIONS.INSTITUTION_READ]),
      createIdentity('provider', provider.id, PortalScope.EXTERNAL_PROVIDER, [PERMISSIONS.INSTITUTION_READ]),
      createIdentity('provider-b', providerB.id, PortalScope.EXTERNAL_PROVIDER, [PERMISSIONS.INSTITUTION_READ]),
      createIdentity('evaluator', evaluator.id, PortalScope.EVALUATOR, [PERMISSIONS.INSTITUTION_READ, PERMISSIONS.ASSESSMENT_EVALUATE]),
      createIdentity('college-reader', collegeA.id, PortalScope.COLLEGE, [PERMISSIONS.INSTITUTION_READ, PERMISSIONS.COURSE_READ]),
      createIdentity('activity-manager', collegeA.id, PortalScope.COLLEGE, [PERMISSIONS.ACTIVITY_READ, PERMISSIONS.ACTIVITY_WRITE, PERMISSIONS.ACTIVITY_APPROVE]),
      createIdentity('activity-reader', collegeA.id, PortalScope.COLLEGE, [PERMISSIONS.ACTIVITY_READ]),
      createIdentity('report-exporter', collegeA.id, PortalScope.COLLEGE, [PERMISSIONS.INSTITUTION_READ, PERMISSIONS.REPORT_EXPORT]),
      createIdentity('report-peer', collegeA.id, PortalScope.COLLEGE, [PERMISSIONS.INSTITUTION_READ, PERMISSIONS.REPORT_EXPORT]),
    ]);

    moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AUTH_PROVIDER)
      .useValue(new ControlledTestAuthProvider(tokens))
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
    tokens.set('invalid-database-identity-token', {
      authProviderId: `missing-user-${suffix}`,
      email: 'missing@example.invalid',
    });

    // Store non-secret route/role test cases on the map for the assertions below.
    tokens.set('__meta__', {
      authProviderId: JSON.stringify({
        universitySlug: `aut-uni-${suffix}`,
        collegeASlug: `aut-college-a-${suffix}`,
        collegeBSlug: `aut-college-b-${suffix}`,
        providerSlug: `aut-provider-${suffix}`,
        providerBSlug: `aut-provider-b-${suffix}`,
        evaluatorSlug: `aut-evaluator-${suffix}`,
        universityToken,
        collegeAToken,
        collegeBToken,
        studentToken,
        providerToken,
        providerBToken,
        evaluatorToken,
        noCoursePermissionToken,
        activityManagerToken,
        activityReaderToken,
        reportExporterToken,
        reportPeerToken,
      }),
      email: '',
    });
  });

  afterAll(async () => {
    await app?.close();
    await moduleRef?.close();
    await prisma?.$disconnect();
  });

  async function request(path: string, token?: string, init: RequestInit = {}) {
    return fetch(`${baseUrl}${path}`, {
      ...init,
      headers: { ...(init.body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...init.headers },
    });
  }

  function getMeta() {
    return JSON.parse(tokens.get('__meta__')!.authProviderId) as Record<string, string>;
  }

  it('enforces authentication, role permissions, tenant context and URL-scope boundaries over HTTP', async () => {
    const meta = getMeta();
    const unauthenticated = await request(`/api/v1/institutions/${meta.collegeASlug}/context`);
    expect(unauthenticated.status).toBe(401);

    const invalidIdentity = await request(`/api/v1/institutions/${meta.collegeASlug}/context`, 'not-a-controlled-token');
    expect(invalidIdentity.status).toBe(401);
    const unknownDatabaseIdentity = await request(
      `/api/v1/institutions/${meta.collegeASlug}/context`,
      'invalid-database-identity-token',
    );
    expect(unknownDatabaseIdentity.status).toBe(401);

    const invalidTenant = await request('/api/v1/institutions/INVALID_SLUG!/context', meta.collegeAToken);
    expect(invalidTenant.status).toBe(400);
    const missingTenantRoute = await request('/api/v1/institutions/context', meta.collegeAToken);
    expect(missingTenantRoute.status).toBe(404);

    const universityAccess = await request(`/api/v1/institutions/${meta.collegeASlug}/context`, meta.universityToken);
    expect(universityAccess.status).toBe(200);
    expect((await universityAccess.json() as { institutionSlug: string }).institutionSlug).toBe(meta.collegeASlug);

    const collegeAccess = await request(`/api/v1/institutions/${meta.collegeASlug}/context`, meta.collegeAToken);
    expect(collegeAccess.status).toBe(200);

    const crossCollege = await request(`/api/v1/institutions/${meta.collegeBSlug}/context`, meta.collegeAToken);
    expect(crossCollege.status).toBe(403);

    const crossProvider = await request(`/api/v1/institutions/${meta.collegeASlug}/context`, meta.providerToken);
    expect(crossProvider.status).toBe(403);

    const providerOwnContext = await request(`/api/v1/institutions/${meta.providerSlug}/context`, meta.providerToken);
    expect(providerOwnContext.status).toBe(200);
    const providerToProvider = await request(`/api/v1/institutions/${meta.providerBSlug}/context`, meta.providerToken);
    expect(providerToProvider.status).toBe(403);

    const evaluatorCrossTenant = await request(`/api/v1/institutions/${meta.collegeASlug}/context`, meta.evaluatorToken);
    expect(evaluatorCrossTenant.status).toBe(403);
    const evaluatorStudentList = await request(`/api/v1/institutions/${meta.evaluatorSlug}/students`, meta.evaluatorToken);
    expect(evaluatorStudentList.status).toBe(403);
    const evaluatorCourseWrite = await request(`/api/v1/institutions/${meta.evaluatorSlug}/courses/categories`, meta.evaluatorToken, {
      method: 'POST', body: JSON.stringify({ code: 'EVAL', name: 'Evaluator cannot create courses' }),
    });
    expect(evaluatorCourseWrite.status).toBe(403);

    const studentListDenied = await request(`/api/v1/institutions/${meta.collegeASlug}/students`, meta.studentToken);
    expect(studentListDenied.status).toBe(403);
    const studentWriteDenied = await request(`/api/v1/institutions/${meta.collegeASlug}/students`, meta.studentToken, {
      method: 'POST', body: JSON.stringify({ fullName: 'Unauthorized student write', admissionYear: 2026, academicYear: '2026-27' }),
    });
    expect(studentWriteDenied.status).toBe(403);
    const unlinkedStudentSelfRoute = await request(`/api/v1/institutions/${meta.collegeASlug}/students/self`, meta.studentToken);
    expect(unlinkedStudentSelfRoute.status).toBe(404);

    const live = await request('/api/v1/health/live');
    expect(live.status).toBe(200);
    expect(live.headers.get('x-content-type-options')).toBe('nosniff');
    expect(live.headers.get('x-frame-options')).toBe('DENY');
    expect(live.headers.get('referrer-policy')).toBe('no-referrer');
    expect(live.headers.get('cache-control')).toBe('no-store');
    const ready = await request('/api/v1/health/ready');
    expect(ready.status).toBe(200);
    expect((await ready.json() as { checks: { database: string } }).checks.database).toBe('up');

    const rolePermissionDenied = await request(`/api/v1/institutions/${meta.collegeASlug}/courses/categories`, meta.noCoursePermissionToken, {
      method: 'POST', body: JSON.stringify({ code: 'NOPE', name: 'Not permitted' }),
    });
    expect(rolePermissionDenied.status).toBe(403);
  });

  it('exposes the versioned Activity Bank through tenant-scoped authenticated routes', async () => {
    const meta = getMeta();
    const unauthenticated = await request(`/api/v1/institutions/${meta.collegeASlug}/activities`);
    expect(unauthenticated.status).toBe(401);
    const deniedRead = await request(`/api/v1/institutions/${meta.collegeASlug}/activities`, meta.noCoursePermissionToken);
    expect(deniedRead.status).toBe(403);

    const createdResponse = await request(`/api/v1/institutions/${meta.collegeASlug}/activities`, meta.activityManagerToken, {
      method: 'POST',
      body: JSON.stringify({
        code: `HTTP-ACT-${Date.now()}`,
        title: 'HTTP integration practical activity',
        activityType: 'PRACTICAL',
        eligibleForLaterAcademicReview: false,
        institutionId: 'client-supplied-institution-must-be-ignored',
      }),
    });
    expect(createdResponse.status).toBe(201);
    const created = await createdResponse.json() as {
      id: string;
      institutionId: string;
      versions: Array<{ id: string; status: string }>;
    };
    const createdV1 = created.versions[0]!;
    expect(created.institutionId).not.toBe('client-supplied-institution-must-be-ignored');
    expect(createdV1.status).toBe('DRAFT');

    const crossTenant = await request(`/api/v1/institutions/${meta.collegeBSlug}/activities/${created.id}`, meta.activityManagerToken);
    expect(crossTenant.status).toBe(403);

    const submit = await request(
      `/api/v1/institutions/${meta.collegeASlug}/activities/${created.id}/versions/${createdV1.id}/submit`,
      meta.activityManagerToken,
      { method: 'POST' },
    );
    expect(submit.status).toBe(201);
    const reviewDenied = await request(
      `/api/v1/institutions/${meta.collegeASlug}/activities/${created.id}/versions/${createdV1.id}/review`,
      meta.noCoursePermissionToken,
      { method: 'POST', body: JSON.stringify({ decision: 'APPROVED' }) },
    );
    expect(reviewDenied.status).toBe(403);
    const approved = await request(
      `/api/v1/institutions/${meta.collegeASlug}/activities/${created.id}/versions/${createdV1.id}/review`,
      meta.activityManagerToken,
      { method: 'POST', body: JSON.stringify({ decision: 'APPROVED' }) },
    );
    expect(approved.status).toBe(201);
    const activated = await request(
      `/api/v1/institutions/${meta.collegeASlug}/activities/${created.id}/versions/${createdV1.id}/activate`,
      meta.activityManagerToken,
      { method: 'POST' },
    );
    expect(activated.status).toBe(201);
    const list = await request(`/api/v1/institutions/${meta.collegeASlug}/activities?status=ACTIVE`, meta.activityManagerToken);
    expect(list.status).toBe(200);
    expect((await list.json() as { items: Array<{ id: string }> }).items.some((item) => item.id === created.id)).toBe(true);
  });

  it('protects session scheduling with existing activity permissions and tenant scope', async () => {
    const meta = getMeta();
    const deniedWrite = await request(`/api/v1/institutions/${meta.collegeASlug}/sessions`, meta.activityReaderToken, {
      method: 'POST', body: JSON.stringify({}),
    });
    expect(deniedWrite.status).toBe(403);
    const allowedList = await request(`/api/v1/institutions/${meta.collegeASlug}/sessions`, meta.activityManagerToken);
    expect(allowedList.status).toBe(200);
    const crossTenant = await request(`/api/v1/institutions/${meta.collegeBSlug}/sessions`, meta.activityManagerToken);
    expect(crossTenant.status).toBe(403);
  });

  it('requires student ownership for student self routes', async () => {
    const meta = getMeta();
    const own = await request(`/api/v1/institutions/${meta.collegeASlug}/sessions/activities/self`, meta.studentToken);
    expect(own.status).toBe(200);
    expect(await own.json()).toEqual([]);
    const crossTenant = await request(`/api/v1/institutions/${meta.collegeBSlug}/sessions/activities/self`, meta.studentToken);
    expect(crossTenant.status).toBe(403);
  });

  it('protects reports and exports with tenant scope and report permission', async () => {
    const meta = getMeta();
    const denied = await request(
      `/api/v1/institutions/${meta.collegeASlug}/reports/dashboard`,
      meta.studentToken,
    );
    expect(denied.status).toBe(403);

    const crossTenant = await request(
      `/api/v1/institutions/${meta.collegeBSlug}/reports/dashboard`,
      meta.reportExporterToken,
    );
    expect(crossTenant.status).toBe(403);

    const dashboard = await request(
      `/api/v1/institutions/${meta.collegeASlug}/reports/dashboard`,
      meta.reportExporterToken,
    );
    expect(dashboard.status).toBe(200);
    expect((await dashboard.json() as { institutionName: string }).institutionName).toBe('Auth Test College A');

    const createdResponse = await request(
      `/api/v1/institutions/${meta.collegeASlug}/reports/exports`,
      meta.reportExporterToken,
      {
        method: 'POST',
        body: JSON.stringify({
          reportType: 'INSTITUTION_OVERVIEW',
          institutionId: 'client-supplied-institution-must-be-ignored',
        }),
      },
    );
    expect(createdResponse.status).toBe(201);
    const created = await createdResponse.json() as { id: string; status: string };
    const persisted = await prisma.reportExport.findUniqueOrThrow({ where: { id: created.id } });
    const outboxEvent = await prisma.outboxEvent.findFirstOrThrow({
      where: { aggregateType: 'ReportExport', aggregateId: created.id },
    });
    expect(persisted.institutionId).not.toBe('client-supplied-institution-must-be-ignored');
    expect(persisted.institutionId).toBeTruthy();
    expect(outboxEvent.institutionId).toBe(persisted.institutionId);
    expect(outboxEvent.status).toBe('PENDING');

    const ownStatus = await request(
      `/api/v1/institutions/${meta.collegeASlug}/reports/exports/${created.id}`,
      meta.reportExporterToken,
    );
    expect(ownStatus.status).toBe(200);
    const notReady = await request(
      `/api/v1/institutions/${meta.collegeASlug}/reports/exports/${created.id}/download`,
      meta.reportExporterToken,
    );
    expect(notReady.status).toBe(409);
    const foreignRead = await request(
      `/api/v1/institutions/${meta.collegeASlug}/reports/exports/${created.id}`,
      meta.reportPeerToken,
    );
    expect(foreignRead.status).toBe(404);
    const outboxStatus = await request(
      `/api/v1/institutions/${meta.collegeASlug}/notifications/outbox`,
      meta.reportExporterToken,
    );
    expect(outboxStatus.status).toBe(200);
    expect(JSON.stringify(await outboxStatus.json())).not.toContain('payload');
    const notificationDenied = await request(
      `/api/v1/institutions/${meta.collegeASlug}/notifications/outbox`,
      meta.studentToken,
    );
    expect(notificationDenied.status).toBe(403);
  });
});
