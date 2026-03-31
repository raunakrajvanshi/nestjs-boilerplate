import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Request } from 'express';
import { Observable, tap } from 'rxjs';

/**
 * Logs every request and its outcome (status + duration).
 *
 * Healthcare note: request bodies and query parameters are intentionally NOT
 * logged here because they may contain PHI (patient names, dates of birth,
 * identifiers, etc.). Structured audit logging of data access should be
 * handled separately in service-layer audit records.
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request & { id?: string }>();
    const { method, url } = request;
    const requestId = request.id ?? '-';
    const start = Date.now();

    this.logger.log(`[${method}] ${url} started requestId=${requestId}`);

    return next.handle().pipe(
      tap({
        next: () => {
          const ms = Date.now() - start;
          this.logger.log(
            `[${method}] ${url} completed 2xx (${ms}ms) requestId=${requestId}`,
          );
        },
        error: (err: unknown) => {
          const ms = Date.now() - start;
          const status =
            err instanceof HttpException ? err.getStatus() : 500;
          // Log as warn for client errors, error for server errors
          const logFn = status >= 500 ? 'error' : 'warn';
          this.logger[logFn](
            `[${method}] ${url} failed ${status} (${ms}ms) requestId=${requestId}`,
          );
        },
      }),
    );
  }
}
