import {
  type Provider,
  StandardSchemaSerializerInterceptor,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE, Reflector } from '@nestjs/core';
import { AllExceptionsFilter } from './filters/all-exceptions.filter.js';
import { RequestValidationException } from './validation/request-validation.exception.js';

/**
 * The app-wide filter, pipe and interceptor. `AppModule` registers them, and
 * HTTP tests register the same list so they exercise the real wiring.
 *
 * - The pipe validates every `@Body`/`@Query`/`@Param` that carries a
 *   `schema` and passes the parsed value to the handler. A failure throws
 *   `RequestValidationException` (400).
 * - The interceptor runs each response through the handler's
 *   `@SerializeOptions({ schema })`, which strips fields the schema doesn't
 *   declare. A response that breaks its schema becomes a 500.
 */
export const globalProviders: Provider[] = [
  { provide: APP_FILTER, useClass: AllExceptionsFilter },
  {
    provide: APP_PIPE,
    useFactory: () =>
      new StandardSchemaValidationPipe({
        exceptionFactory: (issues) => new RequestValidationException(issues),
      }),
  },
  {
    provide: APP_INTERCEPTOR,
    inject: [Reflector],
    useFactory: (reflector: Reflector) =>
      new StandardSchemaSerializerInterceptor(reflector),
  },
];
