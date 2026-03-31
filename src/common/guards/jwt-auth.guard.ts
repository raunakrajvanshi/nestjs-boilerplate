import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import * as jwt from 'jsonwebtoken';
import { AppConfigService } from '../../config/app-config.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

export interface JwtPayload {
  sub: string;
  email: string;
  role?: string;
  iat?: number;
  exp?: number;
}

// Attach decoded payload to the request so @CurrentUser() can pick it up
export interface AuthenticatedRequest extends Request {
  user: JwtPayload;
  requestId?: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly logger = new Logger(JwtAuthGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly appConfig: AppConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractBearerToken(request);

    if (!token) {
      throw new UnauthorizedException('Missing bearer token');
    }

    try {
      const payload = jwt.verify(token, this.appConfig.jwtSecret) as JwtPayload;
      request.user = payload;
      return true;
    } catch (err) {
      // Log the reason (expired, malformed, wrong signature) without leaking
      // the token itself — tokens can contain PHI-adjacent claims.
      const reason = err instanceof jwt.TokenExpiredError
        ? 'token expired'
        : err instanceof jwt.JsonWebTokenError
          ? 'invalid token'
          : 'token verification failed';

      this.logger.warn(`[JwtAuthGuard] Rejected: ${reason}`);
      throw new UnauthorizedException(reason);
    }
  }

  private extractBearerToken(request: Request): string | null {
    const auth = request.headers.authorization ?? '';
    if (!auth.startsWith('Bearer ')) return null;
    return auth.slice(7);
  }
}
