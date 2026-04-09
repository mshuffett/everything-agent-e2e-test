process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-for-testing-only';
process.env.EMAIL_DRY_RUN = 'true';
process.env.LOG_LEVEL = 'error';

jest.setTimeout(10000);

beforeAll(() => {
  console.log('Test suite starting...');
});

afterAll(() => {
  console.log('Test suite completed.');
});
