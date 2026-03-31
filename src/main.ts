import { ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { AppConfigService } from './config/app-config.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    // Use NestJS built-in logger — swap for Pino/Winston if you need JSON logs
    logger: ['error', 'warn', 'log', 'debug'],
  });

  // Enable graceful shutdown hooks (handles SIGTERM from Kubernetes / ECS)
  app.enableShutdownHooks();

  const config = app.get(AppConfigService);

  // ── Global prefix & versioning ─────────────────────────────────────────────
  app.setGlobalPrefix(config.apiPrefix);
  app.enableVersioning({ type: VersioningType.URI });

  // ── CORS ───────────────────────────────────────────────────────────────────
  const origins = config.corsOrigins;
  app.enableCors({
    origin: origins.length > 0 ? origins : false, // false = block all cross-origin
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-request-id'],
    exposedHeaders: ['x-request-id'],
    credentials: true,
  });

  // ── Validation ─────────────────────────────────────────────────────────────
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,             // strip properties not in the DTO
      forbidNonWhitelisted: true,  // throw 400 instead of silently stripping
      transform: true,             // auto-cast query params (string → number etc.)
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // ── Swagger ────────────────────────────────────────────────────────────────
  if (config.swaggerEnabled) {
    const doc = new DocumentBuilder()
      .setTitle(config.swaggerTitle)
      .setDescription(config.swaggerDescription)
      .setVersion(config.swaggerVersion)
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        'access-token',
      )
      .build();

    const document = SwaggerModule.createDocument(app, doc);
    SwaggerModule.setup('docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    });
  }

  // ── Start ──────────────────────────────────────────────────────────────────
  await app.listen(config.port);

  console.log(
    `[Bootstrap] Running on http://localhost:${config.port}/${config.apiPrefix}`,
  );
  if (config.swaggerEnabled) {
    console.log(`[Bootstrap] Swagger docs at http://localhost:${config.port}/docs`);
  }

  // ── Graceful shutdown signal handlers ─────────────────────────────────────
  // enableShutdownHooks handles SIGTERM; add SIGINT for local Ctrl-C as well.
  process.on('SIGINT', async () => {
    console.log('[Bootstrap] SIGINT received — shutting down gracefully');
    await app.close();
    process.exit(0);
  });
}

bootstrap();
