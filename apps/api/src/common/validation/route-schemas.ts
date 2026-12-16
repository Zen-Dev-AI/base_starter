import type { DynamicModule, Type } from '@nestjs/common';
import {
  MODULE_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants.js';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum.js';

// The global StandardSchemaValidationPipe validates only params that carry a
// `schema`, and passes any other param through untouched. These helpers find
// the request inputs that would reach a handler unvalidated, so a test can
// fail on them.

const CHECKED_PARAMTYPES = new Map<number, string>([
  [RouteParamtypes.BODY, '@Body'],
  [RouteParamtypes.QUERY, '@Query'],
  [RouteParamtypes.PARAM, '@Param'],
]);

interface RouteArgMetadata {
  index: number;
  data?: unknown;
  pipes?: unknown[];
  schema?: unknown;
}

/**
 * Every controller registered in `rootModule` or the modules it imports,
 * including async dynamic modules such as `ConfigModule.forRoot()`.
 */
export async function collectControllers(rootModule: Type): Promise<Type[]> {
  const controllers = new Set<Type>();
  const seen = new Set<unknown>();

  const visit = async (input: unknown): Promise<void> => {
    const entry: unknown = await input;
    if (!entry || seen.has(entry)) {
      return;
    }
    seen.add(entry);
    const dynamic =
      typeof entry === 'object' ? (entry as DynamicModule) : undefined;
    const moduleClass = dynamic ? dynamic.module : (entry as Type);
    // Skips what isn't a module class or dynamic module (e.g. a forwardRef).
    if (typeof moduleClass !== 'function') {
      return;
    }
    const metadataOf = (key: string): unknown[] => [
      ...((Reflect.getMetadata(key, moduleClass) as unknown[] | undefined) ??
        []),
      ...((dynamic?.[key as keyof DynamicModule] as unknown[] | undefined) ??
        []),
    ];

    for (const controller of metadataOf(MODULE_METADATA.CONTROLLERS)) {
      controllers.add(controller as Type);
    }
    for (const imported of metadataOf(MODULE_METADATA.IMPORTS)) {
      await visit(imported);
    }
  };

  await visit(rootModule);
  return [...controllers];
}

/**
 * Lists each `@Body`, `@Query` or `@Param` that has neither a `schema` nor a
 * param-level pipe (such as `ParseUUIDPipe`), as `Controller.method @Body`.
 */
export function findUnvalidatedParams(controllers: Type[]): string[] {
  const problems: string[] = [];
  for (const controller of controllers) {
    for (const method of Object.getOwnPropertyNames(controller.prototype)) {
      const args = Reflect.getMetadata(
        ROUTE_ARGS_METADATA,
        controller,
        method,
      ) as Record<string, RouteArgMetadata> | undefined;

      for (const [key, arg] of Object.entries(args ?? {})) {
        const decorator = CHECKED_PARAMTYPES.get(Number(key.split(':')[0]));
        const validated =
          arg.schema !== undefined || (arg.pipes?.length ?? 0) > 0;
        if (decorator && !validated) {
          const data = typeof arg.data === 'string' ? `('${arg.data}')` : '()';
          problems.push(`${controller.name}.${method} ${decorator}${data}`);
        }
      }
    }
  }
  return problems;
}
