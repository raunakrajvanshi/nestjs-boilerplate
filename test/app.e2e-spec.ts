import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as jwt from 'jsonwebtoken';
import request from 'supertest';
import { AppModule } from '../src/app.module';

// Must match JWT_SECRET in .env / test environment
const TEST_JWT_SECRET = 'test-secret-that-is-long-enough-for-joi-validation';

/**
 * Generates a signed JWT for use in e2e tests.
 * Uses the same secret the app is configured with via TEST_JWT_SECRET env var.
 */
function makeTestToken(payload: object = { sub: 'test-user', email: 'test@example.com' }) {
  return jwt.sign(payload, TEST_JWT_SECRET, { expiresIn: '1h' });
}

describe('AppModule (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    // Set env vars before the module bootstraps
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.CORS_ORIGINS = 'http://localhost:3000';
    process.env.NODE_ENV = 'test';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Health (public)', () => {
    it('GET /api/v1/health → 200 without auth', () => {
      return request(app.getHttpServer())
        .get('/api/v1/health')
        .expect(200)
        .expect((res) => {
          expect(res.body.data.status).toBe('ok');
        });
    });
  });

  describe('Users (protected)', () => {
    let token: string;

    beforeAll(() => {
      token = makeTestToken();
    });

    it('GET /api/v1/users → 401 without token', () => {
      return request(app.getHttpServer()).get('/api/v1/users').expect(401);
    });

    it('GET /api/v1/users → 200 with valid token', () => {
      return request(app.getHttpServer())
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(200)
        .expect((res) => {
          expect(res.body.data).toHaveProperty('data');
          expect(res.body.data).toHaveProperty('meta');
        });
    });

    it('POST /api/v1/users → 201 creates a user', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Jane', email: 'jane@test.com', password: 'password123' })
        .expect(201);

      expect(res.body.data.email).toBe('jane@test.com');
      // passwordHash must NEVER appear in the response
      expect(res.body.data.passwordHash).toBeUndefined();
    });

    it('POST /api/v1/users → 400 for missing required fields', () => {
      return request(app.getHttpServer())
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'No email' })
        .expect(400);
    });

    it('GET /api/v1/users → 401 with expired token', () => {
      const expiredToken = jwt.sign(
        { sub: 'x', email: 'x@x.com' },
        TEST_JWT_SECRET,
        { expiresIn: -1 }, // already expired
      );

      return request(app.getHttpServer())
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${expiredToken}`)
        .expect(401);
    });
  });
});
