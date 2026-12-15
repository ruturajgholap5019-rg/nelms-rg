import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '@nclms/contracts';
import { createInstitutionSchema, type CreateInstitutionInput } from '@nclms/validation';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class InstitutionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async createInstitution(
    actor: AuthenticatedPrincipal,
    rawInput: CreateInstitutionInput,
    requestId?: string,
  ) {
    const input = createInstitutionSchema.parse(rawInput);

    const existing = await this.prisma.institution.findFirst({
      where: {
        OR: [{ code: input.code }, { slug: input.slug }],
      },
    });
    if (existing) {
      throw new ConflictException('Institution code or slug already exists');
    }

    const institution = await this.prisma.institution.create({
      data: {
        code: input.code,
        slug: input.slug,
        name: input.name,
        type: input.type,
      },
    });

    await this.auditService.record({
      actorUserId: actor.userId,
      actorRole: 'PLATFORM_SUPER_ADMIN',
      institutionId: institution.id,
      action: 'INSTITUTION_CREATED',
      entityType: 'Institution',
      entityId: institution.id,
      newValue: { code: institution.code, slug: institution.slug, type: institution.type },
      requestId,
    });

    return institution;
  }

  async getBySlug(slug: string) {
    const institution = await this.prisma.institution.findUnique({
      where: { slug },
    });
    if (!institution || !institution.isActive) {
      throw new NotFoundException('Institution not found');
    }
    return institution;
  }
}
