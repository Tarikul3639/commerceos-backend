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
import { AIController } from '../src/modules/ai/controllers/ai.controller.js';
import { GenerateObjectService } from '../src/modules/ai/services/generate-object.service.js';
import { GenerateTextService } from '../src/modules/ai/services/generate-text.service.js';
import { GetAIProvidersService } from '../src/modules/ai/services/get-ai-providers.service.js';
import { StreamChatService } from '../src/modules/ai/services/stream-chat.service.js';

describe('AI API (integration)', () => {
  const services = {
    streamChat: { execute: vi.fn() },
    generateText: { execute: vi.fn() },
    generateObject: { execute: vi.fn() },
    getProviders: { execute: vi.fn() },
  };

  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AIController],
      providers: [
        { provide: StreamChatService, useValue: services.streamChat },
        { provide: GenerateTextService, useValue: services.generateText },
        { provide: GenerateObjectService, useValue: services.generateObject },
        { provide: GetAIProvidersService, useValue: services.getProviders },
      ],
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

          if (!authorized) {
            throw new UnauthorizedException();
          }

          return true;
        },
      })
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

  it('rejects requests without an authenticated session', async () => {
    await request(app.getHttpServer() as never)
      .get('/ai/providers')
      .expect(401);
  });

  it('returns provider status without exposing credentials', async () => {
    services.getProviders.execute.mockReturnValue([
      { id: 'openai', name: 'OpenAI', modelId: 'gpt-test', configured: true },
      { id: 'google', name: 'Google', modelId: null, configured: false },
    ]);

    const response = await request(app.getHttpServer() as never)
      .get('/ai/providers')
      .set('Authorization', 'Bearer integration-test')
      .expect(200);

    expect(response.body).toEqual([
      { id: 'openai', name: 'OpenAI', modelId: 'gpt-test', configured: true },
      { id: 'google', name: 'Google', modelId: null, configured: false },
    ]);
    expect(JSON.stringify(response.body)).not.toContain('apiKey');
  });

  it('validates and delegates text generation requests', async () => {
    services.generateText.execute.mockResolvedValue({
      text: 'Generated product description',
    });

    await request(app.getHttpServer() as never)
      .post('/ai/generate-text')
      .set('Authorization', 'Bearer integration-test')
      .send({ prompt: 'Write a product description' })
      .expect(201, { text: 'Generated product description' });

    expect(services.generateText.execute).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: 'Write a product description' }),
    );
  });

  it('rejects invalid text generation payloads', async () => {
    await request(app.getHttpServer() as never)
      .post('/ai/generate-text')
      .set('Authorization', 'Bearer integration-test')
      .send({ prompt: '', unexpected: true })
      .expect(400);
    expect(services.generateText.execute).not.toHaveBeenCalled();
  });

  it('validates and delegates structured object generation requests', async () => {
    services.generateObject.execute.mockResolvedValue({
      object: { title: 'Cotton T-shirt', summary: 'Soft everyday wear' },
    });

    await request(app.getHttpServer() as never)
      .post('/ai/generate-object')
      .set('Authorization', 'Bearer integration-test')
      .send({
        prompt: 'Create a product summary',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            summary: { type: 'string' },
          },
          required: ['title', 'summary'],
        },
      })
      .expect(201, {
        object: { title: 'Cotton T-shirt', summary: 'Soft everyday wear' },
      });

    expect(services.generateObject.execute).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: 'Create a product summary' }),
    );
  });

  it('rejects a structured generation request without a JSON schema', async () => {
    await request(app.getHttpServer() as never)
      .post('/ai/generate-object')
      .set('Authorization', 'Bearer integration-test')
      .send({ prompt: 'Create an object' })
      .expect(400);
  });

  it('streams chat text and disables intermediary buffering', async () => {
    services.streamChat.execute.mockReturnValue({
      textStream: new ReadableStream<string>({
        start(controller) {
          controller.enqueue('Hello');
          controller.close();
        },
      }),
    });

    const response = await request(app.getHttpServer() as never)
      .post('/ai/chat')
      .set('Authorization', 'Bearer integration-test')
      .send({ messages: [{ role: 'user', content: 'Hello' }] })
      .expect(200);

    expect(response.text).toContain('Hello');
    expect(response.headers['cache-control']).toBe('no-cache, no-transform');
    expect(response.headers['x-accel-buffering']).toBe('no');
    expect(services.streamChat.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: [{ role: 'user', content: 'Hello' }],
      }),
    );
  });
});
