import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, map } from 'rxjs';
import { SKIP_TRANSFORM_KEY } from '../decorators/skip-transform.decorator';

export interface ApiResponse<T> {
  data: T;
  meta?: Record<string, unknown>;
}

/**
 * Wraps every successful response in { data: ... }.
 *
 * Opt out with @SkipTransform() — use it for file downloads, redirects, or
 * any endpoint that must return a raw body.
 *
 * If a handler already returns { data, meta } the interceptor passes it
 * through untouched, so paginated results work naturally.
 */
@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, ApiResponse<T> | T>
{
  constructor(private readonly reflector: Reflector) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiResponse<T> | T> {
    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_TRANSFORM_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (skip) return next.handle();

    return next.handle().pipe(
      map((data) => {
        // Already shaped as { data, meta? } — pass through
        if (
          data !== null &&
          typeof data === 'object' &&
          'data' in (data as object) &&
          Object.keys(data as object).every((k) => k === 'data' || k === 'meta')
        ) {
          return data as unknown as ApiResponse<T>;
        }
        return { data };
      }),
    );
  }
}
