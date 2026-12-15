import { ForbiddenException, ConflictException, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { AuditService } from '../modules/audit/audit.service';
import { AcademicService } from '../modules/academic/academic.service';
import { CourseService } from '../modules/course/course.service';
import { EnrolmentService } from '../modules/enrolment/enrolment.service';
import { IdentityService } from '../modules/identity/identity.service';
import { InstitutionService } from '../modules/institution/institution.service';
import { StudentService } from '../modules/student/student.service';
import { ActivityService } from '../modules/activity/activity.service';
import { SessionService } from '../modules/session/session.service';
import { CreditService } from '../modules/credit/credit.service';
import {
  DeliveryMode,
  InstitutionType,
  PERMISSIONS,
  PortalScope,
  StudentIdentifierType,
} from '@nclms/types';

const integrationEnabled =
  process.env.NCLMS_DB_INTEGRATION === '1' && Boolean(process.env.DATABASE_URL);
const databaseDescribe = integrationEnabled ? describe : describe.skip;

databaseDescribe('PostgreSQL integration: Phase 3–6 workflows', () => {
  let prisma: PrismaService;
  let audit: AuditService;
  let institutions: InstitutionService;
  let identity: IdentityService;
  let students: StudentService;
  let academics: AcademicService;
  let courses: CourseService;
  let enrolments: EnrolmentService;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    audit = new AuditService(prisma);
    institutions = new InstitutionService(prisma, audit);
    identity = new IdentityService(prisma, audit);
    students = new StudentService(prisma, audit);
    academics = new AcademicService(prisma, audit);
    courses = new CourseService(prisma, audit);
    enrolments = new EnrolmentService(prisma, audit);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it(
    'persists tenant, identity, registry, academic, course approval, basket, waitlist, and batch workflows',
    async () => {
      const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
      const university = await institutions.createInstitution(
        { userId: `synthetic-platform-${suffix}` } as never,
        {
          code: `UNI_${suffix}`,
          slug: `uni-${suffix}`,
          name: `Synthetic University ${suffix}`,
          type: InstitutionType.UNIVERSITY,
        },
      );
      const collegeA = await institutions.createInstitution(
        { userId: `synthetic-platform-${suffix}` } as never,
        {
          code: `COLA_${suffix}`,
          slug: `college-a-${suffix}`,
          name: `Synthetic College A ${suffix}`,
          type: InstitutionType.AFFILIATED_COLLEGE,
        },
      );
      const collegeB = await institutions.createInstitution(
        { userId: `synthetic-platform-${suffix}` } as never,
        {
          code: `COLB_${suffix}`,
          slug: `college-b-${suffix}`,
          name: `Synthetic College B ${suffix}`,
          type: InstitutionType.AFFILIATED_COLLEGE,
        },
      );
      const provider = await institutions.createInstitution(
        { userId: `synthetic-platform-${suffix}` } as never,
        {
          code: `PROV_${suffix}`,
          slug: `provider-${suffix}`,
          name: `Synthetic Provider ${suffix}`,
          type: InstitutionType.EXTERNAL_PROVIDER,
        },
      );

      await prisma.institutionRelationship.create({
        data: {
          parentInstitutionId: university.id,
          childInstitutionId: collegeA.id,
          relationshipType: 'AFFILIATION',
          effectiveFrom: new Date(Date.now() - 60_000),
        },
      });

      const createUser = async (tag: string, institutionId: string, scope: PortalScope) => {
        const user = await prisma.user.create({
          data: {
            authProviderId: `synthetic-${tag}-${suffix}`,
            email: `${tag}-${suffix}@example.invalid`,
            fullName: `Synthetic ${tag} ${suffix}`,
            status: 'ACTIVE',
          },
        });
        const permissions = [
          PERMISSIONS.INSTITUTION_READ,
          PERMISSIONS.STUDENT_READ,
          PERMISSIONS.STUDENT_WRITE,
          PERMISSIONS.COURSE_READ,
          PERMISSIONS.COURSE_WRITE,
          PERMISSIONS.COURSE_APPROVE,
          PERMISSIONS.ACTIVITY_READ,
          PERMISSIONS.ACTIVITY_WRITE,
          PERMISSIONS.ACTIVITY_REVIEW,
          PERMISSIONS.ATTENDANCE_READ,
          PERMISSIONS.ATTENDANCE_CORRECT,
          PERMISSIONS.CREDIT_RECOMMEND,
          PERMISSIONS.CREDIT_APPROVE,
          PERMISSIONS.CREDIT_RECOGNISE,
        ];
        const role = await prisma.role.create({
          data: {
            institutionId,
            code: scope === PortalScope.UNIVERSITY ? 'UNIVERSITY_ADMIN' : 'COLLEGE_ADMIN',
            name: `Synthetic ${scope} Administrator`,
            portalScope: scope,
            isSystem: true,
            permissions,
          },
        });
        await prisma.userMembership.create({
          data: { userId: user.id, institutionId, roleId: role.id },
        });
        return identity.resolvePrincipal(user.authProviderId);
      };

      const [principalA, principalB, universityPrincipal, providerPrincipal] = await Promise.all([
        createUser('college-a-admin', collegeA.id, PortalScope.COLLEGE),
        createUser('college-b-admin', collegeB.id, PortalScope.COLLEGE),
        createUser('university-admin', university.id, PortalScope.UNIVERSITY),
        createUser('external-provider-admin', provider.id, PortalScope.EXTERNAL_PROVIDER),
      ]);
      const tenantA = await identity.authorizeTenantAccess(principalA, collegeA.slug, [
        PERMISSIONS.STUDENT_WRITE,
      ]);
      const tenantB = await identity.authorizeTenantAccess(principalB, collegeB.slug, [
        PERMISSIONS.STUDENT_WRITE,
      ]);
      const providerTenant = await identity.authorizeTenantAccess(providerPrincipal, provider.slug, [
        PERMISSIONS.CREDIT_RECOMMEND,
      ]);
      const governedTenant = await identity.authorizeTenantAccess(
        universityPrincipal,
        collegeA.slug,
        [PERMISSIONS.INSTITUTION_READ],
      );
      expect(governedTenant.institutionId).toBe(collegeA.id);
      await expect(
        identity.authorizeTenantAccess(principalA, collegeB.slug, [PERMISSIONS.INSTITUTION_READ]),
      ).rejects.toBeInstanceOf(ForbiddenException);

      await expect(
        prisma.institution.create({
          data: {
            code: `DUP_${suffix}`,
            slug: university.slug,
            name: `Synthetic duplicate ${suffix}`,
            type: InstitutionType.UNIVERSITY,
          },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });

      const register = (tenant: typeof tenantA, principal: typeof principalA, tag: string) =>
        students.registerStudent(principal, tenant, {
          fullName: `Synthetic Student ${tag} ${suffix}`,
          email: `${tag}-${suffix}@example.invalid`,
          admissionYear: 2026,
          academicYear: '2026-27',
          yearOfStudy: 1,
          semester: 1,
          identifiers: [{
            type: StudentIdentifierType.UNIVERSITY_PRN,
            value: `SYN-${tag}-${suffix}`,
          }],
        });
      const studentA = await register(tenantA, principalA, 'a');
      const studentAList = await students.listInstitutionStudents(tenantA, { page: 1, pageSize: 20 });
      expect(
        (studentAList.items as Array<{ studentId: string }>).some(
          (item) => item.studentId === studentA.student.id,
        ),
      ).toBe(true);
      await expect(register(tenantA, principalA, 'a')).rejects.toBeInstanceOf(ConflictException);
      await expect(
        students.verifyEnrolmentProfile(principalA, tenantB, studentA.enrolment.id, {
          decision: 'VERIFIED',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      const studentB = await register(tenantB, principalB, 'b');
      const studentBList = await students.listInstitutionStudents(tenantB, { page: 1, pageSize: 20 });
      const collegeBStudentIds = (studentBList.items as Array<{ studentId: string }>).map(
        (item) => item.studentId,
      );
      expect(collegeBStudentIds).toContain(studentB.student.id);
      expect(collegeBStudentIds).not.toContain(studentA.student.id);
      const capacityStudent = await register(tenantA, principalA, 'capacity');

      const academicYear = await academics.createAcademicYear(principalA, tenantA, {
        code: '2026-27',
        startDate: new Date('2026-07-01T00:00:00.000Z'),
        endDate: new Date('2027-06-30T00:00:00.000Z'),
        isCurrent: true,
      });
      const programme = await academics.createProgramme(principalA, tenantA, {
        code: `BSC_${suffix}`,
        name: `Synthetic Science ${suffix}`,
        discipline: 'Synthetic verification',
        durationYears: 3,
        totalSemesters: 6,
      });
      const category = await courses.createCategory(principalA, tenantA, {
        code: `CORE_${suffix}`,
        name: `Synthetic Core ${suffix}`,
        isCreditBearing: true,
        isActivityOnly: false,
      });
      const curriculum = await academics.createCurriculumVersion(principalA, tenantA, {
        programmeId: programme.id,
        versionCode: 'TEST-1',
        effectiveFrom: new Date('2026-07-01T00:00:00.000Z'),
        totalRequiredCredits: 20,
        semesterMaxCredits: 10,
        categoryRequirements: [{ categoryId: category.id, minCredits: 0, maxCredits: 10 }],
      });

      for (const enrolment of [studentA.enrolment, studentB.enrolment, capacityStudent.enrolment]) {
        await prisma.studentEnrolment.update({
          where: { id: enrolment.id },
          data: { curriculumVersionId: curriculum.id },
        });
      }
      await prisma.student.update({ where: { id: studentA.student.id }, data: { email: principalA.email } });
      await students.verifyEnrolmentProfile(principalA, tenantA, studentA.enrolment.id, {
        decision: 'VERIFIED',
      });
      await students.verifyEnrolmentProfile(principalB, tenantB, studentB.enrolment.id, {
        decision: 'VERIFIED',
      });
      await students.verifyEnrolmentProfile(principalA, tenantA, capacityStudent.enrolment.id, {
        decision: 'VERIFIED',
      });
      await students.linkAuthenticatedStudent(principalA, tenantA, studentA.enrolment.id);
      const credits = new CreditService(prisma, audit);
      const rule = await credits.createRule(principalA, tenantA, {
        curriculumVersionId: curriculum.id,
        reference: `Synthetic credit rule ${suffix}`,
        semesterMaxCredits: 30,
        externalCreditMax: 12,
        effectiveFrom: new Date('2026-07-01T00:00:00.000Z'),
      });
      expect(rule.versionNumber).toBe(1);
      expect(await prisma.studentEnrolment.findUnique({ where: { id: studentA.enrolment.id } })).not.toBeNull();
      const recognition = await credits.submitRecognition(providerPrincipal, providerTenant, {
        studentEnrolmentId: studentA.enrolment.id,
        sourceInstitutionId: provider.id,
        proposedCredits: 4,
        evidenceReference: `provider-evidence-${suffix}`,
      });
      const decided = await credits.decideRecognition(principalA, tenantA, recognition.id, {
        decision: 'APPROVED',
        reasonCode: 'COURSE_EQUIVALENT',
        reason: `Synthetic recognition approved ${suffix}`,
        recognisedCredits: 4,
      });
      expect(decided.status).toBe('APPROVED');
      const recognisedEntry = await prisma.creditLedgerEntry.findFirstOrThrow({
        where: { recognitionRequestId: recognition.id, status: 'CREDIT_RECOGNISED' },
      });
      const application = await credits.applyToProgramme(principalA, tenantA, {
        ledgerEntryId: recognisedEntry.id,
        curriculumVersionId: curriculum.id,
        requirementKey: 'MAJOR_CORE',
        appliedCredits: 4,
        reason: `Synthetic programme application ${suffix}`,
      });
      expect(application.appliedCredits.toString()).toBe('4');
      const summary = await credits.summary(principalA, tenantA, studentA.student.id);
      expect(summary.recognised).toBe(4);
      expect(summary.applied).toBe(4);
      await expect(credits.reverseLedger(principalA, tenantA, recognisedEntry.id, {
        ledgerEntryId: recognisedEntry.id,
        reason: `Synthetic reversal ${suffix}`,
      })).resolves.toMatchObject({ status: 'REVERSED' });

      const createOffering = async (
        code: string,
        credits: number,
        slot: string,
        capacity = 20,
        requiresApproval = false,
      ) => {
        const proposed = await courses.proposeCourseVersion(principalA, tenantA, {
          categoryId: category.id,
          code: `${code}_${suffix}`,
          title: `Synthetic ${code} ${suffix}`,
          proposedCredits: credits,
          theoryHours: credits,
          practicalHours: 0,
          experientialHours: 0,
          deliveryMode: DeliveryMode.IN_PERSON,
          learningOutcomes: [{ code: 'LO1', description: `Verified synthetic ${code} outcome` }],
        });
        expect(proposed.version.approvalStatus).toBe('PENDING');
        const approved = await courses.reviewCourseVersion(
          principalA,
          tenantA,
          proposed.version.id,
          { decision: 'APPROVED', approvedCredits: credits },
        );
        expect(approved.approvalStatus).toBe('APPROVED');
        const offering = await courses.createCourseOffering(principalA, tenantA, {
          courseVersionId: approved.id,
          academicYearId: academicYear.id,
          semester: 1,
          capacity,
          requiresApproval,
          scheduleSlot: slot,
          isPublished: true,
        });
        return { approved, offering };
      };

      const courseA = await createOffering('COURSEA', 6, 'MON-10:00');
      const courseB = await createOffering('COURSEB', 6, 'TUE-10:00');
      const courseC = await createOffering('COURSEC', 2, 'MON-10:00');
      const courseD = await createOffering('COURSED', 2, 'FRI-10:00', 1);
      const courseE = await createOffering('COURSEE', 1, 'SAT-10:00', 20, true);

      const activities = new ActivityService(prisma, audit);
      await expect(
        activities.createActivity(principalA, tenantA, {
          code: `NOPOL_${suffix}`,
          title: 'Unreferenced later-review activity',
          activityType: 'EXPERIENTIAL',
          eligibleForLaterAcademicReview: true,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      const activity = await activities.createActivity(principalA, tenantA, {
        code: `ACT_${suffix}`,
        courseVersionId: courseA.approved.id,
        title: `Synthetic practical activity ${suffix}`,
        description: 'Synthetic activity record for integration verification',
        activityType: 'PRACTICAL',
        deliveryFormat: 'LAB',
        minimumHours: 1,
        maximumHours: 4,
        completionCriteria: 'Complete the recorded practical task',
        participationMethod: 'FACULTY_VERIFICATION',
        eligibleForLaterAcademicReview: false,
      });
      const activityV1 = activity.versions[0]!;
      expect(activityV1.status).toBe('DRAFT');
      const outcomeA = await prisma.learningOutcome.findFirstOrThrow({
        where: { courseVersionId: courseA.approved.id },
      });
      const outcomeB = await prisma.learningOutcome.findFirstOrThrow({
        where: { courseVersionId: courseB.approved.id },
      });
      const mapping = await activities.addOutcomeMapping(principalA, tenantA, activity.id, activityV1.id, {
        learningOutcomeId: outcomeA.id,
      });
      expect(mapping.learningOutcome.courseVersionId).toBe(courseA.approved.id);
      await expect(
        activities.addOutcomeMapping(principalA, tenantA, activity.id, activityV1.id, {
          learningOutcomeId: outcomeA.id,
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      await expect(
        activities.addOutcomeMapping(principalA, tenantA, activity.id, activityV1.id, {
          learningOutcomeId: outcomeB.id,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(activities.getActivity(tenantB, activity.id)).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        activities.createActivity(principalB, tenantB, {
          code: `CROSS_${suffix}`,
          courseVersionId: courseA.approved.id,
          title: 'Cross-tenant course activity',
          activityType: 'PRACTICAL',
          eligibleForLaterAcademicReview: false,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);

      await activities.updateDraftVersion(principalA, tenantA, activity.id, activityV1.id, {
        maximumHours: 5,
      });
      const submittedV1 = await activities.submitVersion(principalA, tenantA, activity.id, activityV1.id);
      expect(submittedV1.status).toBe('SUBMITTED');
      await expect(
        activities.updateDraftVersion(principalA, tenantA, activity.id, activityV1.id, { title: 'Mutated submitted version' }),
      ).rejects.toBeInstanceOf(ConflictException);
      const approvedV1 = await activities.reviewVersion(principalA, tenantA, activity.id, activityV1.id, {
        decision: 'APPROVED',
      });
      expect(approvedV1.status).toBe('APPROVED');
      const activeV1 = await activities.activateVersion(principalA, tenantA, activity.id, activityV1.id);
      expect(activeV1.status).toBe('ACTIVE');

      const version2 = await activities.createVersion(principalA, tenantA, activity.id, {
        courseVersionId: courseA.approved.id,
        title: `Revised practical activity ${suffix}`,
        activityType: 'PRACTICAL',
        minimumHours: 2,
        maximumHours: 6,
        eligibleForLaterAcademicReview: false,
      });
      expect(version2.version.versionNumber).toBe(2);
      expect(version2.version.status).toBe('DRAFT');
      await expect(
        activities.updateDraftVersion(principalA, tenantA, activity.id, activityV1.id, { title: 'Change approved history' }),
      ).rejects.toBeInstanceOf(ConflictException);
      const activityHistory = await activities.getActivity(tenantA, activity.id);
      expect(activityHistory.versions.map((version) => version.status)).toEqual(['DRAFT', 'ACTIVE']);
      expect(activityHistory.versions).toHaveLength(2);
      expect(activityHistory.versions[1]!.outcomeMappings).toHaveLength(1);
      await activities.submitVersion(principalA, tenantA, activity.id, version2.version.id);
      await activities.reviewVersion(principalA, tenantA, activity.id, version2.version.id, { decision: 'APPROVED' });
      await expect(
        activities.activateVersion(principalA, tenantA, activity.id, version2.version.id),
      ).rejects.toBeInstanceOf(ConflictException);
      await expect(
        activities.suspendVersion(principalA, tenantA, activity.id, activityV1.id, ''),
      ).rejects.toBeInstanceOf(BadRequestException);
      const suspendedV1 = await activities.suspendVersion(
        principalA,
        tenantA,
        activity.id,
        activityV1.id,
        'Synthetic integration suspension reason',
      );
      expect(suspendedV1.status).toBe('SUSPENDED');
      const activeV2 = await activities.activateVersion(principalA, tenantA, activity.id, version2.version.id);
      expect(activeV2.status).toBe('ACTIVE');
      const archivedV1 = await activities.archiveVersion(
        principalA,
        tenantA,
        activity.id,
        activityV1.id,
        'Synthetic integration archive reason',
      );
      expect(archivedV1.status).toBe('ARCHIVED');

      const rejected = await activities.createActivity(principalA, tenantA, {
        code: `REJ_${suffix}`,
        title: 'Synthetic rejected activity',
        activityType: 'FIELD',
        eligibleForLaterAcademicReview: false,
      });
      const rejectedV1 = rejected.versions[0]!;
      await activities.submitVersion(principalA, tenantA, rejected.id, rejectedV1.id);
      await expect(
        activities.reviewVersion(principalA, tenantA, rejected.id, rejectedV1.id, { decision: 'REJECTED' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      const rejectedVersion = await activities.reviewVersion(principalA, tenantA, rejected.id, rejectedV1.id, {
        decision: 'REJECTED',
        reason: 'Synthetic policy review rejection',
      });
      expect(rejectedVersion.status).toBe('REJECTED');
      expect(await prisma.auditLog.count({ where: { entityType: 'ActivityBankVersion', entityId: activityV1.id } })).toBeGreaterThan(0);

      const policyReferenced = await activities.createActivity(principalA, tenantA, {
        code: `POLICY_${suffix}`,
        title: 'Policy-referenced learning activity',
        activityType: 'EXPERIENTIAL',
        eligibleForLaterAcademicReview: true,
        eligibilityPolicyReference: `Synthetic institution policy ${suffix}`,
      });
      const policyVersion = policyReferenced.versions[0]!;
      await activities.submitVersion(principalA, tenantA, policyReferenced.id, policyVersion.id);
      const policyApproved = await activities.reviewVersion(principalA, tenantA, policyReferenced.id, policyVersion.id, {
        decision: 'APPROVED',
      });
      expect(policyApproved).toMatchObject({
        eligibleForLaterAcademicReview: true,
        eligibilityPolicyReference: `Synthetic institution policy ${suffix}`,
        status: 'APPROVED',
      });

      const basket = await enrolments.getCourseBasket(tenantA, studentA.enrolment.id);
      const testOfferings = [courseA, courseB, courseC, courseD, courseE].map(
        (item) => item.offering.id,
      );
      const testBasket = basket.filter((item) => testOfferings.includes(item.offeringId));
      expect(testBasket).toHaveLength(5);
      expect(testBasket.every((item) => item.eligible)).toBe(true);

      const selectedA = await enrolments.selectCourse(principalA, tenantA, {
        studentEnrolmentId: studentA.enrolment.id,
        courseOfferingId: courseA.offering.id,
      });
      expect(selectedA.status).toBe('ENROLLED');
      const approvalRequired = await enrolments.selectCourse(principalA, tenantA, {
        studentEnrolmentId: studentA.enrolment.id,
        courseOfferingId: courseE.offering.id,
      });
      expect(approvalRequired.status).toBe('PENDING_APPROVAL');
      await expect(
        enrolments.selectCourse(principalA, tenantA, {
          studentEnrolmentId: studentA.enrolment.id,
          courseOfferingId: courseB.offering.id,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        enrolments.selectCourse(principalA, tenantA, {
          studentEnrolmentId: studentA.enrolment.id,
          courseOfferingId: courseC.offering.id,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      const batch = await enrolments.createBatch(principalA, tenantA, {
        courseOfferingId: courseA.offering.id,
        code: `BATCH_${suffix}`,
        capacity: 1,
        scheduleSlot: 'MON-10:00',
      });
      const allocated = await enrolments.allocateBatch(principalA, tenantA, {
        courseEnrolmentId: selectedA.id,
        batchId: batch.id,
        reason: 'Synthetic PostgreSQL integration allocation',
      });
      expect(allocated.batchId).toBe(batch.id);

      const sessions = new SessionService(prisma, audit);
      const delivery = new (await import('../modules/session/delivery.service')).DeliveryService(prisma, audit);
      const session = await sessions.create(principalA, tenantA, {
        batchId: batch.id,
        title: `Synthetic learning session ${suffix}`,
        startsAt: new Date('2026-12-20T10:00:00.000Z'),
        endsAt: new Date('2026-12-20T11:00:00.000Z'),
      });
      expect(session.status).toBe('PLANNED');
      const openSession = await sessions.update(principalA, tenantA, session.id, { status: 'OPEN' });
      expect(openSession.status).toBe('OPEN');
      const challenge = await delivery.issueChallenge(principalA, tenantA, session.id, { expiresInSeconds: 90 });
      const checkedIn = await delivery.checkIn(principalA, tenantA, { token: challenge.token });
      expect(checkedIn.verifiedMinutes).toBe(0);
      await expect(delivery.checkIn(principalA, tenantA, { token: challenge.token })).rejects.toBeInstanceOf(ConflictException);
      await expect(
        sessions.create(principalA, tenantA, {
          batchId: batch.id,
          title: 'Overlapping session',
          startsAt: new Date('2026-12-20T10:30:00.000Z'),
          endsAt: new Date('2026-12-20T11:30:00.000Z'),
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      const cancelled = await sessions.update(principalA, tenantA, session.id, {
        status: 'CANCELLED',
      });
      expect(cancelled.status).toBe('CANCELLED');
      const replacement = await sessions.create(principalA, tenantA, {
        batchId: batch.id,
        title: 'Replacement after cancellation',
        startsAt: new Date('2026-12-20T10:30:00.000Z'),
        endsAt: new Date('2026-12-20T11:30:00.000Z'),
      });
      expect(replacement.status).toBe('PLANNED');
      await sessions.update(principalA, tenantA, replacement.id, { activityBankVersionId: activeV2.id });
      await expect(
        sessions.create(principalB, tenantB, {
          batchId: batch.id,
          title: 'Cross-tenant session',
          startsAt: new Date('2026-12-21T10:00:00.000Z'),
          endsAt: new Date('2026-12-21T11:00:00.000Z'),
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(sessions.update(principalB, tenantB, replacement.id, { title: 'Cross tenant update' }))
        .rejects.toBeInstanceOf(NotFoundException);
      await expect(
        enrolments.allocateBatch(principalA, tenantB, {
          courseEnrolmentId: selectedA.id,
          batchId: batch.id,
          reason: 'Cross-tenant isolation check',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);

      const filled = await enrolments.selectCourse(principalA, tenantA, {
        studentEnrolmentId: capacityStudent.enrolment.id,
        courseOfferingId: courseD.offering.id,
      });
      expect(filled.status).toBe('ENROLLED');
      const waitlisted = await enrolments.selectCourse(principalA, tenantA, {
        studentEnrolmentId: studentA.enrolment.id,
        courseOfferingId: courseD.offering.id,
      });
      expect(waitlisted.status).toBe('WAITLISTED');

      const persistedVersion = await prisma.courseVersion.findUniqueOrThrow({
        where: { id: courseA.approved.id },
      });
      const persistedIdentifier = await prisma.studentIdentifier.findFirstOrThrow({
        where: { studentId: studentA.student.id },
      });
      expect(persistedVersion.approvedCredits).toBe(6);
      expect(persistedIdentifier.issuingInstitutionId).toBe(collegeA.id);
      expect(await prisma.auditLog.count({ where: { institutionId: collegeA.id } })).toBeGreaterThan(0);

      const bulkJob = await students.bulkImportStudents(principalA, tenantA, {
        fileName: `synthetic-${suffix}.csv`,
        rows: [
          { fullName: `Bulk Student ${suffix}`, email: `bulk-${suffix}@example.invalid`, admissionYear: 2026, academicYear: '2026-27' },
          {
            fullName: `Duplicate ${suffix}`,
            email: `different-${suffix}@example.invalid`,
            admissionYear: 2026,
            academicYear: '2026-27',
            identifiers: [{ type: StudentIdentifierType.UNIVERSITY_PRN, value: `SYN-a-${suffix}` }],
          },
          { fullName: 'X', admissionYear: 'invalid', academicYear: 'bad' },
        ],
      });
      expect(bulkJob.createdCount).toBe(1);
      expect(bulkJob.duplicateCount).toBe(1);
      expect(bulkJob.errorCount).toBe(1);

      await prisma.student.update({
        where: { id: capacityStudent.student.id },
        data: { userId: `historical-user-${suffix}` },
      });
      const sourceOriginalId = capacityStudent.student.nclmsStudentId;
      const preMergeAuditCount = await prisma.auditLog.count({
        where: { entityType: 'Student', entityId: capacityStudent.student.id },
      });
      const mergedSource = await students.mergeDuplicateStudents(principalA, tenantA, {
        sourceStudentId: capacityStudent.student.id,
        targetStudentId: studentA.student.id,
        reason: 'Synthetic duplicate identity acceptance test',
      });
      expect(mergedSource.mergedIntoStudentId).toBe(studentA.student.id);
      expect(mergedSource.nclmsStudentId).toBe(sourceOriginalId);
      expect(mergedSource.userId).toBe(`historical-user-${suffix}`);
      expect(await prisma.studentIdentifier.count({ where: { studentId: capacityStudent.student.id } })).toBe(0);
      expect(await prisma.studentIdentifier.count({ where: { studentId: studentA.student.id } })).toBeGreaterThanOrEqual(2);
      expect(await prisma.studentEnrolment.findUniqueOrThrow({ where: { id: capacityStudent.enrolment.id } })).toMatchObject({
        studentId: studentA.student.id,
        curriculumVersionId: curriculum.id,
      });
      expect(await prisma.courseEnrolment.findFirst({ where: { studentEnrolmentId: capacityStudent.enrolment.id, courseOfferingId: courseD.offering.id } })).not.toBeNull();
      expect(await prisma.auditLog.count({ where: { entityType: 'Student', entityId: capacityStudent.student.id } })).toBe(preMergeAuditCount);
      const mergeAuditCount = await prisma.auditLog.count({
        where: { action: 'STUDENT_IDENTITY_MERGED', entityId: studentA.student.id },
      });
      expect(mergeAuditCount).toBe(1);
      await students.mergeDuplicateStudents(principalA, tenantA, {
        sourceStudentId: capacityStudent.student.id,
        targetStudentId: studentA.student.id,
        reason: 'Idempotent retry of successful synthetic merge',
      });
      await Promise.all([
        students.mergeDuplicateStudents(principalA, tenantA, {
          sourceStudentId: capacityStudent.student.id,
          targetStudentId: studentA.student.id,
          reason: 'Concurrent idempotent retry one',
        }),
        students.mergeDuplicateStudents(principalA, tenantA, {
          sourceStudentId: capacityStudent.student.id,
          targetStudentId: studentA.student.id,
          reason: 'Concurrent idempotent retry two',
        }),
      ]);
      expect(await prisma.auditLog.count({
        where: { action: 'STUDENT_IDENTITY_MERGED', entityId: studentA.student.id },
      })).toBe(mergeAuditCount);

      const createMergePair = async (tag: string) => {
        const source = await prisma.student.create({
          data: { nclmsStudentId: `NCLMS-MERGE-${tag}-${suffix}`, fullName: `Merge source ${tag} ${suffix}` },
        });
        const target = await prisma.student.create({
          data: { nclmsStudentId: `NCLMS-MERGE-TARGET-${tag}-${suffix}`, fullName: `Merge target ${tag} ${suffix}` },
        });
        const [sourceEnrolment, targetEnrolment] = await Promise.all([
          prisma.studentEnrolment.create({ data: { studentId: source.id, institutionId: collegeA.id, admissionYear: 2026, academicYear: '2026-27' } }),
          prisma.studentEnrolment.create({ data: { studentId: target.id, institutionId: collegeA.id, admissionYear: 2026, academicYear: '2026-27' } }),
        ]);
        return { source, target, sourceEnrolment, targetEnrolment };
      };

      const conflictPair = await createMergePair('CONFLICT');
      const conflictingIdentifier = {
        type: StudentIdentifierType.APAAR_ID,
        value: `SHARED-${suffix}`,
        issuingInstitutionId: null,
      };
      await prisma.studentIdentifier.create({ data: { ...conflictingIdentifier, studentId: conflictPair.source.id } });
      await prisma.studentIdentifier.create({ data: { ...conflictingIdentifier, studentId: conflictPair.target.id } });
      await expect(students.mergeDuplicateStudents(principalA, tenantA, {
        sourceStudentId: conflictPair.source.id,
        targetStudentId: conflictPair.target.id,
        reason: 'Conflict must preserve both student identities',
      })).rejects.toBeInstanceOf(ConflictException);
      expect((await prisma.student.findUniqueOrThrow({ where: { id: conflictPair.source.id } })).mergedIntoStudentId).toBeNull();
      expect(await prisma.studentEnrolment.findUniqueOrThrow({ where: { id: conflictPair.sourceEnrolment.id } })).toMatchObject({ studentId: conflictPair.source.id });
      expect(await prisma.studentIdentifier.count({ where: { studentId: conflictPair.source.id } })).toBe(1);

      const rollbackPair = await createMergePair('ROLLBACK');
      const rollbackIdentifier = await prisma.studentIdentifier.create({
        data: { studentId: rollbackPair.source.id, type: StudentIdentifierType.ABC_ACCOUNT_REF, value: `ROLLBACK-${suffix}`, issuingInstitutionId: collegeA.id },
      });
      const auditFailure = {
        record: audit.record.bind(audit),
        recordInTransaction: async () => { throw new Error('injected audit write failure'); },
      } as unknown as AuditService;
      const failingMergeService = new StudentService(prisma, auditFailure);
      await expect(failingMergeService.mergeDuplicateStudents(principalA, tenantA, {
        sourceStudentId: rollbackPair.source.id,
        targetStudentId: rollbackPair.target.id,
        reason: 'Injected audit failure must roll back all writes',
      })).rejects.toThrow('injected audit write failure');
      expect((await prisma.student.findUniqueOrThrow({ where: { id: rollbackPair.source.id } })).mergedIntoStudentId).toBeNull();
      expect(await prisma.studentIdentifier.findUniqueOrThrow({ where: { id: rollbackIdentifier.id } })).toMatchObject({ studentId: rollbackPair.source.id });
      expect(await prisma.studentEnrolment.findUniqueOrThrow({ where: { id: rollbackPair.sourceEnrolment.id } })).toMatchObject({ studentId: rollbackPair.source.id });
    },
    120_000,
  );
});
