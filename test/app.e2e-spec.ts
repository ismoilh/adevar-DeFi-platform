import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('AppController (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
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

    // Set up the application similar to main.ts
    app.setGlobalPrefix('api/v1');

    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('/health (GET)', () => {
    return request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200)
      .expect((res) => {
        expect(res.body.status).toBe('ok');
        expect(res.body.timestamp).toBeDefined();
        expect(res.body.uptime).toBeDefined();
      });
  });

  it('/api/v1/auth/register (POST)', () => {
    return request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'test@example.com',
        password: 'SecurePass123!@#',
        walletAddress: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
      })
      .expect(201)
      .expect((res) => {
        expect(res.body.access_token).toBeDefined();
        expect(res.body.user).toBeDefined();
        expect(res.body.user.email).toBe('test@example.com');
      });
  });

  it('/api/v1/defi/protocols (GET)', () => {
    return request(app.getHttpServer()).get('/api/v1/defi/protocols').expect(401); // Should require authentication
  });

  it('/api/v1/solana/network-info (GET)', () => {
    return request(app.getHttpServer()).get('/api/v1/solana/network-info').expect(401); // Should require authentication
  });
});
