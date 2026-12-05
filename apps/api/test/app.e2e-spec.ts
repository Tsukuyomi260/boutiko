import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

describe('API (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    process.env.SUPABASE_URL ??= 'https://example.supabase.co';
    process.env.SUPABASE_PUBLISHABLE_KEY ??= 'test-publishable';
    process.env.SUPABASE_SECRET_KEY ??= 'test-secret';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('GET / is public', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect({ status: 'ok', service: 'boutiko-api' });
  });

  it('GET /me requires a token', () => {
    return request(app.getHttpServer()).get('/me').expect(401);
  });

  it('GET /me rejects a forged token', () => {
    return request(app.getHttpServer())
      .get('/me')
      .set('Authorization', 'Bearer not-a-real-token')
      .expect(401);
  });

  afterAll(async () => {
    await app.close();
  });
});
