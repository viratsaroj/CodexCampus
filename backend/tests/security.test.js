const request = require('supertest');

// Set required env vars before loading server so startup guard passes
process.env.JWT_SECRET      = process.env.JWT_SECRET      || 'test_secret_for_jest_only';
process.env.RESEND_API_KEY  = process.env.RESEND_API_KEY  || 're_test_placeholder_for_jest';

const app = require('../server');

describe('Security & Vulnerability Tests', () => {

  afterAll(async () => {
    const db = require('../db');
    await db.pool.end();
  });

  it('should have Helmet security headers configured', async () => {
    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    // Helmet automatically sets these headers
    expect(res.headers['x-dns-prefetch-control']).toBe('off');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['strict-transport-security']).toBeDefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('should enforce rate limiting on Auth routes (x-ratelimit headers present)', async () => {
    const res = await request(app)
      .post('/api/auth/send-otp')
      .send({ email: 'test@college.edu' });
    
    // express-rate-limit with standardHeaders: true exposes ratelimit-limit
    expect(res.headers['ratelimit-limit']).toBeDefined();
    expect(res.headers['ratelimit-limit']).toBe('30'); // otpLimiter max is 30
  });

  it('should not return 200 for SQL Injection payloads during OTP generation', async () => {
    const sqlPayload = "admin@college.edu' OR 1=1 --";
    const res = await request(app)
      .post('/api/auth/send-otp')
      .send({ email: sqlPayload });

    // The server uses parameterised queries — the payload cannot manipulate SQL.
    // The request either fails domain validation (4xx) or hits a DB error in the
    // test environment (5xx). Either way it must NOT succeed with a 200.
    expect(res.statusCode).not.toBe(200);
  });

  it('should reject NoSQL/Object injection in req.body', async () => {
    // Attempting to bypass string checks with an object
    const res = await request(app)
      .post('/api/auth/send-otp')
      .send({ email: { $gt: "" } });
    
    // The `.endsWith` check in auth.js will throw a TypeError, causing a 500 or it will just fail.
    // Let's expect it to fail safely rather than returning a 200 success.
    expect(res.statusCode).not.toBe(200);
  });
});
