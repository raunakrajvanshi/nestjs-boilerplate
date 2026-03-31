import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';

export const REQUEST_ID_HEADER = 'x-request-id';

/**
 * Attaches a unique request ID to every incoming request.
 *
 * - If the client sends an `x-request-id` header, that value is used as-is
 *   (useful for distributed tracing — upstream services can propagate their ID).
 * - Otherwise a new UUID v4 is generated.
 *
 * The ID is:
 *   1. Written back on the response as `x-request-id`
 *   2. Attached to `request.id` so interceptors and filters can read it
 *      without re-parsing the header.
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const id =
      (req.headers[REQUEST_ID_HEADER] as string | undefined) ?? uuidv4();

    (req as Request & { id: string }).id = id;
    res.setHeader(REQUEST_ID_HEADER, id);

    next();
  }
}
