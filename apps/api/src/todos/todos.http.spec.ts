import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ApiErrorResponseSchema } from '@repo/contracts/errors';
import { vi } from 'vitest';
import { globalProviders } from '../common/global-providers.js';
import { TodosController } from './todos.controller.js';
import { TodosService } from './todos.service.js';

// Boots the controller over real HTTP with the app's global pipe, interceptor
// and filter, so the request-validation and response-serialization contract is
// checked end to end. The service is stubbed: no database is involved.

const TODO_ID = '22222222-2222-4222-8222-222222222222';
const todo = {
  id: TODO_ID,
  title: 'Write tests',
  description: null,
  completed: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('Todos HTTP contract', () => {
  const service = {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  };
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [TodosController],
      providers: [
        { provide: TodosService, useValue: service },
        ...globalProviders,
      ],
    }).compile();

    app = moduleRef.createNestApplication({ logger: false });
    // In the app, pino-http assigns the request id; mirror its response header
    // so the filter's `requestId` is part of the asserted body.
    app.use(
      (
        _req: unknown,
        res: { setHeader(k: string, v: string): void },
        next: () => void,
      ) => {
        res.setHeader('x-request-id', 'req-test');
        next();
      },
    );
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    vi.resetAllMocks();
  });

  async function send(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<{ status: number; body: unknown }> {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  }

  describe('invalid requests return 400 with the ApiErrorResponse body', () => {
    it.each([
      {
        name: 'empty title on create',
        method: 'POST',
        path: '/todos',
        body: { title: '   ' },
        message: 'title: Title is required',
      },
      {
        name: 'several issues on create, joined in order',
        method: 'POST',
        path: '/todos',
        body: { title: 42, description: 'x'.repeat(1001) },
        message:
          'title: Invalid input: expected string, received number; ' +
          'description: Too big: expected string to have <=1000 characters',
      },
      {
        name: 'empty update (root-level refine issue has no path)',
        method: 'PATCH',
        path: `/todos/${TODO_ID}`,
        body: {},
        message: 'At least one field must be provided',
      },
      {
        name: 'wrong type on update',
        method: 'PATCH',
        path: `/todos/${TODO_ID}`,
        body: { completed: 'yes' },
        message: 'completed: Invalid input: expected boolean, received string',
      },
    ])('$name', async ({ method, path, body, message }) => {
      const res = await send(method, path, body);

      expect(res.status).toBe(400);
      expect(Object.keys(res.body as object).sort()).toEqual([
        'message',
        'requestId',
        'statusCode',
        'timestamp',
      ]);
      const payload = ApiErrorResponseSchema.parse(res.body);
      expect(payload).toMatchObject({
        statusCode: 400,
        message,
        requestId: 'req-test',
      });
      expect(service.create).not.toHaveBeenCalled();
      expect(service.update).not.toHaveBeenCalled();
    });
  });

  it('passes the parsed (trimmed) body to the service', async () => {
    service.create.mockResolvedValue({ todo });

    const res = await send('POST', '/todos', {
      title: '  Write tests  ',
      unknownField: 'dropped',
    });

    expect(res.status).toBe(201);
    expect(service.create).toHaveBeenCalledWith({ title: 'Write tests' });
  });

  it('strips response fields that are not in the response schema', async () => {
    service.getById.mockResolvedValue({
      todo: { ...todo, internalNote: 'secret' },
      debug: true,
    });

    const res = await send('GET', `/todos/${TODO_ID}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ todo });
  });

  it('returns 500 without leaking details when a response breaks its schema', async () => {
    service.list.mockResolvedValue({ todos: [{ ...todo, id: 'not-a-uuid' }] });

    const res = await send('GET', '/todos');

    expect(res.status).toBe(500);
    const payload = ApiErrorResponseSchema.parse(res.body);
    expect(payload.statusCode).toBe(500);
    expect(payload.message).toMatch(/^internal server error$/i);
  });
});
