process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/duchau_test';
process.env.SESSION_SECRET = 'test-secret-0123456789abcdef0123456789';
process.env.SITE_ENV = 'development';
process.env.SITE_URL = 'https://example.test';
