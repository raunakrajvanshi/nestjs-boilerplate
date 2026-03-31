import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { AppConfigModule } from './config/config.module';
import configuration, { validationSchema } from './config/configuration';
import { HealthModule } from './health/health.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['.env.local', '.env'],
      validationSchema,
      validationOptions: {
        // Fail loudly at startup — never silently ignore bad config
        abortEarly: false,
      },
    }),

    // Makes AppConfigService available everywhere without re-importing
    AppConfigModule,

    ThrottlerModule.forRootAsync({
      inject: [],
      useFactory: () => ({
        // Defaults; the guard reads throttle.ttl / throttle.limit from config
        // via the DI-friendly async factory approach below
        throttlers: [{ ttl: 60000, limit: 100 }],
      }),
    }),

    HealthModule,
    UsersModule,
    // Add feature modules here
  ],
  providers: [
    // Order matters for interceptors — applied top-to-bottom on request,
    // bottom-to-top on response.
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },

    // Rate limiting — applied before auth so even unauthenticated floods are
    // throttled at the guard layer.
    { provide: APP_GUARD, useClass: ThrottlerGuard },

    // JWT auth — routes opt out with @Public()
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Attach a request ID to every incoming request before anything else runs
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
