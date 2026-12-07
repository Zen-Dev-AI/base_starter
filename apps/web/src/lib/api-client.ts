import { ApiErrorResponseSchema } from '@repo/contracts/errors';
import ky, { HTTPError, type Options } from 'ky';
import type { z } from 'zod';

export function getApiBaseUrl(): string {
  if (typeof window === 'undefined') {
    return (
      process.env.API_URL ?? process.env.VITE_API_URL ?? 'http://localhost:3001'
    );
  }
  return import.meta.env.VITE_API_URL ?? 'http://localhost:3001';
}

export const apiClient = ky.create({
  prefixUrl: getApiBaseUrl(),
  credentials: 'include',
  retry: 0,
});

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiRequestOptions<
  TResponseSchema extends z.ZodType,
  TBodySchema extends z.ZodType | undefined = undefined,
  TQuerySchema extends z.ZodType | undefined = undefined,
> {
  path: string;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  responseSchema: TResponseSchema;
  bodySchema?: TBodySchema;
  body?: TBodySchema extends z.ZodType ? z.input<TBodySchema> : never;
  querySchema?: TQuerySchema;
  query?: TQuerySchema extends z.ZodType ? z.input<TQuerySchema> : never;
  cookie?: string;
  headers?: Record<string, string>;
}

export async function apiRequest<
  TResponseSchema extends z.ZodType,
  TBodySchema extends z.ZodType | undefined = undefined,
  TQuerySchema extends z.ZodType | undefined = undefined,
>(
  options: ApiRequestOptions<TResponseSchema, TBodySchema, TQuerySchema>,
): Promise<z.output<TResponseSchema>> {
  const {
    path,
    method = 'GET',
    responseSchema,
    bodySchema,
    body,
    querySchema,
    query,
    cookie,
    headers = {},
  } = options;

  const requestHeaders: Record<string, string> = { ...headers };
  if (cookie) {
    requestHeaders.cookie = cookie;
  }

  const kyOptions: Options = {
    method,
    headers: requestHeaders,
  };

  if (body !== undefined) {
    kyOptions.json = bodySchema ? bodySchema.parse(body) : body;
  }

  if (query !== undefined) {
    const parsedQuery = querySchema ? querySchema.parse(query) : query;
    kyOptions.searchParams = parsedQuery as Record<
      string,
      string | number | boolean
    >;
  }

  try {
    const normalizedPath = path.replace(/^\/+/, '');
    const raw = await apiClient(normalizedPath, kyOptions).json<unknown>();
    return responseSchema.parse(raw);
  } catch (error) {
    if (error instanceof HTTPError) {
      let errorBody: unknown;
      let message = `Request failed with status ${error.response.status}`;
      try {
        errorBody = await error.response.clone().json();
        const parsedError = ApiErrorResponseSchema.safeParse(errorBody);
        if (parsedError.success) {
          message = parsedError.data.message;
        } else if (
          typeof errorBody === 'object' &&
          errorBody !== null &&
          'message' in errorBody
        ) {
          const msg = (errorBody as { message: unknown }).message;
          if (typeof msg === 'string') {
            message = msg;
          } else if (Array.isArray(msg)) {
            message = msg.join(', ');
          }
        }
      } catch {
        // Ignore JSON parse error on error response
      }
      throw new ApiError(message, error.response.status, errorBody);
    }
    throw error;
  }
}
