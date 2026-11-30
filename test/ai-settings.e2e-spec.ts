import {
  UnauthorizedException,
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { UserJwtAuthGuard } from '../src/common/guards/user-jwt-auth.guard.js';
import { PermissionsGuard } from '../src/common/guards/permissions.guard.js';
import { AISettingsController } from '../src/modules/ai/controllers/ai-settings.controller.js';
import { AISettingsService } from '../src/modules/ai/services/ai-settings.service.js';

describe('AI Settings API (integration)', () => {
  const settings = { get: vi.fn(), update: vi.fn() };
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AISettingsController],
      providers: [{ provide: AISettingsService, useValue: settings }],
    })
      .overrideGuard(UserJwtAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const authorized = Boolean(
            context
              .switchToHttp()
              .getRequest<{ headers: Record<string, string> }>().headers
              .authorization,
          );
          if (!authorized) throw new UnauthorizedException();
          return true;
        },
      })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('requires an authenticated staff session', async () => {
    await request(app.getHttpServer() as never)
      .get('/settings/ai')
      .expect(401);
  });

  it('returns provider settings without credentials', async () => {
    settings.get.mockResolvedValue({
      activeProvider: 'openai',
      openaiModel: 'gpt-4.1-mini',
      googleModel: 'gemini-2.5-flash',
      anthropicModel: 'claude-sonnet-4-20250514',
      metaModel: 'muse-spark-1.3',
      activeProviderConfigured: true,
    });
    const response = await request(app.getHttpServer() as never)
      .get('/settings/ai')
      .set('Authorization', 'Bearer integration-test')
      .expect(200);
    expect(response.body).toMatchObject({
      activeProvider: 'openai',
      openaiModel: 'gpt-4.1-mini',
      metaModel: 'muse-spark-1.3',
    });
    expect(JSON.stringify(response.body)).not.toContain('apiKey');
  });

  it('validates and persists selected provider/model settings', async () => {
    settings.update.mockResolvedValue({
      activeProvider: 'google',
      googleModel: 'gemini-test',
    });
    await request(app.getHttpServer() as never)
      .patch('/settings/ai')
      .set('Authorization', 'Bearer integration-test')
      .send({ activeProvider: 'google', googleModel: 'gemini-test' })
      .expect(200, { activeProvider: 'google', googleModel: 'gemini-test' });
    expect(settings.update).toHaveBeenCalledWith(
      expect.objectContaining({
        activeProvider: 'google',
        googleModel: 'gemini-test',
      }),
    );
  });

  it('accepts Meta Muse as an active provider and validates its model ID', async () => {
    settings.update.mockResolvedValue({
      activeProvider: 'meta',
      metaModel: 'muse-spark-1.3',
    });
    await request(app.getHttpServer() as never)
      .patch('/settings/ai')
      .set('Authorization', 'Bearer integration-test')
      .send({ activeProvider: 'meta', metaModel: 'muse-spark-1.3' })
      .expect(200, {
        activeProvider: 'meta',
        metaModel: 'muse-spark-1.3',
      });
    expect(settings.update).toHaveBeenCalledWith(
      expect.objectContaining({
        activeProvider: 'meta',
        metaModel: 'muse-spark-1.3',
      }),
    );
  });

  it('rejects unsupported provider IDs', async () => {
    settings.update.mockClear();
    await request(app.getHttpServer() as never)
      .patch('/settings/ai')
      .set('Authorization', 'Bearer integration-test')
      .send({ activeProvider: 'not-a-provider' })
      .expect(400);
    expect(settings.update).not.toHaveBeenCalled();
  });
});
