import { validateEnv } from './env.schema';

describe('validateEnv', () => {
  const validBaseEnv = {
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/zevi?schema=public',
    CORS_ORIGINS: 'http://localhost:3000,https://example.com',
  };

  it('parses valid minimal configuration with safe defaults', () => {
    const parsed = validateEnv(validBaseEnv);
    expect(parsed.NODE_ENV).toBe('development');
    expect(parsed.PORT).toBe(3001);
    expect(parsed.LOG_LEVEL).toBe('info');
    expect(parsed.CORS_ORIGINS).toEqual(['http://localhost:3000', 'https://example.com']);
    expect(parsed.BODY_LIMIT).toBe('1mb');
    expect(parsed.RATE_LIMIT_TTL_MS).toBe(60000);
    expect(parsed.RATE_LIMIT_LIMIT).toBe(100);
    expect(parsed.PG_BOSS_SCHEMA).toBe('pgboss');
  });

  it('fails immediately with a clear error when required env vars are missing', () => {
    expect(() => validateEnv({})).toThrow(/Invalid environment configuration/);
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
    expect(() => validateEnv({})).toThrow(/CORS_ORIGINS/);
  });

  it('fails on invalid DATABASE_URL, PORT, CORS_ORIGINS, or BODY_LIMIT', () => {
    expect(() =>
      validateEnv({
        ...validBaseEnv,
        DATABASE_URL: 'mysql://user:pass@localhost:3306/db',
      }),
    ).toThrow(/DATABASE_URL/);

    expect(() =>
      validateEnv({
        ...validBaseEnv,
        PORT: '99999',
      }),
    ).toThrow(/PORT/);

    expect(() =>
      validateEnv({
        ...validBaseEnv,
        CORS_ORIGINS: 'not-a-valid-url',
      }),
    ).toThrow(/CORS_ORIGINS/);

    expect(() =>
      validateEnv({
        ...validBaseEnv,
        BODY_LIMIT: '100gigabytes',
      }),
    ).toThrow(/BODY_LIMIT/);
  });
});
