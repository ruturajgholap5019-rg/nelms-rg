import { Global, Module } from '@nestjs/common';
import { AuthGuard } from './auth.guard';
import { AUTH_PROVIDER } from './auth-provider.interface';
import { IdentityService } from './identity.service';
import { SupabaseAuthProvider } from './supabase-auth.provider';
import { TenantScopeGuard } from './tenant-scope.guard';

@Global()
@Module({
  providers: [
    IdentityService,
    AuthGuard,
    TenantScopeGuard,
    {
      provide: AUTH_PROVIDER,
      useClass: SupabaseAuthProvider,
    },
  ],
  exports: [IdentityService, AuthGuard, TenantScopeGuard, AUTH_PROVIDER],
})
export class IdentityModule {}
