import { readApiConfig } from './app-config';

const productionEnv = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://user:password@db.example.invalid:5432/nclms',
  SUPABASE_URL: 'https://project.supabase.co',
  SUPABASE_ANON_KEY: 'test-key',
  CORS_ORIGIN: 'https://nclms.example.invalid',
};

describe('readApiConfig', () => {
  it('preserves local development defaults', () => {
    expect(readApiConfig({})).toEqual({
      environment: 'development',
      port: 4000,
      apiPrefix: 'api/v1',
      corsOrigins: ['http://localhost:3000'],
      swaggerEnabled: true,
    });
  });

  it('parses a unique allowlist and disables Swagger in production', () => {
    expect(
      readApiConfig({
        ...productionEnv,
        CORS_ORIGIN:
          'https://nclms.example.invalid, https://admin.example.invalid,https://nclms.example.invalid',
        ENABLE_SWAGGER: 'true',
      }),
    ).toMatchObject({
      corsOrigins: ['https://nclms.example.invalid', 'https://admin.example.invalid'],
      swaggerEnabled: false,
    });
  });

  it.each([
    [{ NODE_ENV: 'production' }, 'DATABASE_URL'],
    [{ ...productionEnv, DATABASE_URL: 'postgresql://db.example.invalid' }, 'database'],
    [
      { ...productionEnv, CORS_ORIGIN: 'https://nclms.example.invalid,http://localhost:3000' },
      'HTTPS',
    ],
    [{ ...productionEnv, CORS_ORIGIN: '*' }, 'wildcard'],
    [{ ...productionEnv, CORS_ORIGIN: 'https://127.0.0.2' }, 'loopback'],
    [{ ...productionEnv, CORS_ORIGIN: 'https://portal.localhost' }, 'loopback'],
    [{ ...productionEnv, CORS_ORIGIN: 'https://nclms.example.invalid/path' }, 'without paths'],
    [{ ...productionEnv, SUPABASE_URL: 'http://project.supabase.co' }, 'HTTPS'],
    [{ ...productionEnv, PORT: '0' }, 'PORT'],
    [{ ...productionEnv, API_PREFIX: '/api/v1' }, 'API_PREFIX'],
  ])('rejects invalid configuration', (env, message) => {
    expect(() => readApiConfig(env)).toThrow(message);
  });
});
