import { isIP } from 'node:net';

export type ApiEnvironment = 'development' | 'test' | 'production';

export interface ApiConfig {
  environment: ApiEnvironment;
  port: number;
  apiPrefix: string;
  corsOrigins: string[];
  swaggerEnabled: boolean;
}

const DEVELOPMENT_CORS_ORIGIN = 'http://localhost:3000';

function isApiEnvironment(value: string): value is ApiEnvironment {
  return value === 'development' || value === 'test' || value === 'production';
}

function isLoopbackHost(hostname: string): boolean {
  const unbracketedHost =
    hostname.startsWith('[') && hostname.endsWith(']') ? hostname.slice(1, -1) : hostname;
  const normalizedHost = unbracketedHost.toLowerCase().replace(/\.$/, '');
  if (normalizedHost === 'localhost' || normalizedHost.endsWith('.localhost')) return true;
  if (isIP(normalizedHost) === 4) return normalizedHost.startsWith('127.');
  return normalizedHost === '::1';
}

export function readApiConfig(env: Record<string, string | undefined>): ApiConfig {
  const configuredEnvironment = env.NODE_ENV ?? 'development';
  if (!isApiEnvironment(configuredEnvironment)) {
    throw new Error('NODE_ENV must be development, test, or production.');
  }
  const environment = configuredEnvironment;

  const port = Number(env.PORT ?? '4000');
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  const apiPrefix = env.API_PREFIX ?? 'api/v1';
  if (!/^[a-zA-Z0-9]+(?:[/-][a-zA-Z0-9]+)*$/.test(apiPrefix)) {
    throw new Error(
      'API_PREFIX must be a relative path containing only letters, numbers, slashes, or hyphens.',
    );
  }

  if (environment === 'production') {
    for (const key of ['DATABASE_URL', 'SUPABASE_URL', 'SUPABASE_ANON_KEY']) {
      if (!env[key]?.trim()) throw new Error(`Production requires ${key}.`);
    }

    let databaseUrl: URL;
    try {
      databaseUrl = new URL(env.DATABASE_URL!);
    } catch {
      throw new Error('DATABASE_URL must be a valid PostgreSQL URL.');
    }
    if (
      !['postgresql:', 'postgres:'].includes(databaseUrl.protocol) ||
      !databaseUrl.hostname ||
      databaseUrl.pathname.length < 2
    ) {
      throw new Error('DATABASE_URL must identify a PostgreSQL database.');
    }

    let supabaseUrl: URL;
    try {
      supabaseUrl = new URL(env.SUPABASE_URL!);
    } catch {
      throw new Error('SUPABASE_URL must be a valid HTTPS URL.');
    }
    if (supabaseUrl.protocol !== 'https:' || supabaseUrl.username || supabaseUrl.password) {
      throw new Error('SUPABASE_URL must be a valid HTTPS URL without embedded credentials.');
    }
  }

  const rawOrigins = env.CORS_ORIGIN?.split(',').map((origin) => origin.trim());
  if (
    environment === 'production' &&
    (!rawOrigins || rawOrigins.length === 0 || rawOrigins.some((origin) => !origin))
  ) {
    throw new Error('Production requires a non-empty CORS_ORIGIN allowlist.');
  }
  const origins = rawOrigins ?? [DEVELOPMENT_CORS_ORIGIN];
  if (origins.length === 0 || origins.some((origin) => !origin)) {
    throw new Error('CORS_ORIGIN must contain one or more valid origins.');
  }

  const corsOrigins = [
    ...new Set(
      origins.map((origin) => {
        if (origin === '*') throw new Error('CORS_ORIGIN cannot contain a wildcard origin.');

        let parsedOrigin: URL;
        try {
          parsedOrigin = new URL(origin);
        } catch {
          throw new Error('CORS_ORIGIN entries must be valid HTTP or HTTPS origins.');
        }

        if (
          !['http:', 'https:'].includes(parsedOrigin.protocol) ||
          parsedOrigin.origin !== origin ||
          parsedOrigin.username ||
          parsedOrigin.password
        ) {
          throw new Error(
            'CORS_ORIGIN entries must be valid HTTP or HTTPS origins without paths or credentials.',
          );
        }
        if (environment === 'production' && parsedOrigin.protocol !== 'https:') {
          throw new Error('Production CORS_ORIGIN entries must use HTTPS.');
        }
        if (environment === 'production' && isLoopbackHost(parsedOrigin.hostname)) {
          throw new Error('Production CORS_ORIGIN entries cannot use loopback hosts.');
        }

        return parsedOrigin.origin;
      }),
    ),
  ];

  return {
    environment,
    port,
    apiPrefix,
    corsOrigins,
    swaggerEnabled: environment !== 'production' && env.ENABLE_SWAGGER !== 'false',
  };
}
