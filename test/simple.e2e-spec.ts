import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Simple E2E Tests', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(ConfigService)
      .useValue({
        get: (key: string) => {
          const config = {
            JWT_SECRET: 'test-secret-key',
            JWT_EXPIRES_IN: '24h',
            BCRYPT_ROUNDS: 10,
            SOLANA_RPC_URL: 'https://api.mainnet-beta.solana.com',
            RATE_LIMIT_TTL: 60,
            RATE_LIMIT_LIMIT: 100,
            CORS_ORIGIN: 'http://localhost:3000',
            NODE_ENV: 'test',
            PORT: 3000,
            API_PREFIX: 'api/v1',
          };
          return config[key];
        },
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('should get health status', () => {
    return request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200)
      .expect((res) => {
        expect(res.body.status).toBe('ok');
      });
  });

  it('should register a user', () => {
    return request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'test@example.com',
        password: 'SecurePass123!@#',
      })
      .expect(201)
      .expect((res) => {
        expect(res.body.access_token).toBeDefined();
        expect(res.body.user).toBeDefined();
      });
  });

  it('should require authentication for protected routes', () => {
    return request(app.getHttpServer()).get('/api/v1/defi/protocols').expect(401);
  });
});
