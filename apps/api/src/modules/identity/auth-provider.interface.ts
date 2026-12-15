export interface VerifiedTokenClaims {
  authProviderId: string;
  email: string;
}

export const AUTH_PROVIDER = Symbol('AUTH_PROVIDER');

export interface AuthProvider {
  verifyToken(accessToken: string): Promise<VerifiedTokenClaims>;
}
