import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Typed wrapper around ConfigService.
 *
 * All getters use getOrThrow so a misconfigured environment fails loudly at
 * startup rather than silently at the call site. Import AppConfigModule (or
 * use ConfigModule.isGlobal) and inject this service wherever you need config.
 */
@Injectable()
export class AppConfigService {
  constructor(private readonly config: ConfigService) {}

  get nodeEnv(): string {
    return this.config.getOrThrow<string>('nodeEnv');
  }

  get isProduction(): boolean {
    return this.nodeEnv === 'production';
  }

  get port(): number {
    return this.config.getOrThrow<number>('port');
  }

  get apiPrefix(): string {
    return this.config.getOrThrow<string>('apiPrefix');
  }

  // ── JWT ────────────────────────────────────────────────────────────────────

  get jwtSecret(): string {
    return this.config.getOrThrow<string>('jwt.secret');
  }

  get jwtExpiresIn(): string {
    return this.config.getOrThrow<string>('jwt.expiresIn');
  }

  // ── CORS ───────────────────────────────────────────────────────────────────

  get corsOrigins(): string[] {
    return this.config.getOrThrow<string[]>('cors.origins');
  }

  // ── Throttle ───────────────────────────────────────────────────────────────

  get throttleTtl(): number {
    return this.config.getOrThrow<number>('throttle.ttl');
  }

  get throttleLimit(): number {
    return this.config.getOrThrow<number>('throttle.limit');
  }

  // ── Swagger ────────────────────────────────────────────────────────────────

  get swaggerEnabled(): boolean {
    return this.config.getOrThrow<boolean>('swagger.enabled');
  }

  get swaggerTitle(): string {
    return this.config.getOrThrow<string>('swagger.title');
  }

  get swaggerDescription(): string {
    return this.config.getOrThrow<string>('swagger.description');
  }

  get swaggerVersion(): string {
    return this.config.getOrThrow<string>('swagger.version');
  }
}
