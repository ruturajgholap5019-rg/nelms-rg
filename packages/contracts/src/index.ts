export interface ApiResponse<T> {
  success: true;
  data: T;
  requestId: string;
  timestamp: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  requestId: string;
  timestamp: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface HealthStatus {
  status: 'ok' | 'degraded' | 'down';
  service: string;
  timestamp: string;
  checks?: Record<string, 'up' | 'down'>;
}

export interface MembershipSummary {
  id: string;
  institutionId: string;
  institutionSlug: string;
  institutionName: string;
  roleCode: string;
  portalScope: string;
  permissions: readonly string[];
}

export interface AuthenticatedPrincipal {
  userId: string;
  authProviderId: string;
  email: string;
  fullName: string;
  mfaEnabled: boolean;
  memberships: readonly MembershipSummary[];
}

export interface ResolvedTenantContext {
  institutionId: string;
  institutionSlug: string;
  institutionName: string;
  institutionType: string;
  portalScope: string;
  roleCode: string;
  permissions: readonly string[];
  viaSupportGrant?: boolean;
}
