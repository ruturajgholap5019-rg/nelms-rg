import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { PrismaModule } from './common/prisma.module';
import { RequestIdMiddleware } from './common/request-id.middleware';
import { SecurityHeadersMiddleware } from './common/security-headers.middleware';
import { AcademicModule } from './modules/academic/academic.module';
import { ActivityModule } from './modules/activity/activity.module';
import { AuditModule } from './modules/audit/audit.module';
import { CourseModule } from './modules/course/course.module';
import { EnrolmentModule } from './modules/enrolment/enrolment.module';
import { HealthModule } from './modules/health/health.module';
import { IdentityModule } from './modules/identity/identity.module';
import { InstitutionModule } from './modules/institution/institution.module';
import { StudentModule } from './modules/student/student.module';
import { SessionModule } from './modules/session/session.module';
import { AssessmentModule } from './modules/assessment/assessment.module';
import { CreditModule } from './modules/credit/credit.module';
import { ProgressionModule } from './modules/progression/progression.module';
import { ReportsModule } from './modules/reports/reports.module';

@Module({
  imports: [
    PrismaModule,
    AuditModule,
    IdentityModule,
    InstitutionModule,
    StudentModule,
    SessionModule,
    AcademicModule,
    ActivityModule,
    CourseModule,
    EnrolmentModule,
    AssessmentModule,
    CreditModule,
    ProgressionModule,
    ReportsModule,
    HealthModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware, SecurityHeadersMiddleware).forRoutes('*');
  }
}
