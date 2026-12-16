import {
  BadRequestException,
  type StandardSchemaValidationPipeOptions,
} from '@nestjs/common';

/** One issue reported by a Standard Schema validator (Zod, Valibot, ...). */
export type ValidationIssue = Parameters<
  NonNullable<StandardSchemaValidationPipeOptions['exceptionFactory']>
>[0][number];

/**
 * Thrown when a request body, query or route param fails its schema.
 *
 * The message joins every issue as `path.to.field: message` (or just
 * `message` for a root-level issue) with `; `, which is the `message` of the
 * 400 `ApiErrorResponse` that `AllExceptionsFilter` sends.
 */
export class RequestValidationException extends BadRequestException {
  constructor(readonly issues: readonly ValidationIssue[]) {
    super(formatIssues(issues));
  }
}

export function formatIssues(issues: readonly ValidationIssue[]): string {
  const message = issues
    .map((issue) => {
      const path = (issue.path ?? [])
        .map((segment) =>
          String(typeof segment === 'object' ? segment.key : segment),
        )
        .join('.');
      return path ? `${path}: ${issue.message}` : issue.message;
    })
    .join('; ');
  return message || 'Validation failed';
}
