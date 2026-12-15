import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { AuthProvider, VerifiedTokenClaims } from './auth-provider.interface';

@Injectable()
export class SupabaseAuthProvider implements AuthProvider {
  async verifyToken(accessToken: string): Promise<VerifiedTokenClaims> {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      throw new UnauthorizedException('Authentication provider is not configured');
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          apikey: supabaseAnonKey,
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new UnauthorizedException('Invalid or expired session token');
      }

      const payload = (await response.json()) as { id?: string; email?: string };
      if (!payload.id || !payload.email) {
        throw new UnauthorizedException('Incomplete identity claims');
      }

      return {
        authProviderId: payload.id,
        email: payload.email,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('Unable to verify session token');
    } finally {
      clearTimeout(timeout);
    }
  }
}
