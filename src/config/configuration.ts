import * as Joi from 'joi';

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().integer().min(1).max(65535).default(3000),
  API_PREFIX: Joi.string().default('api/v1'),

  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().default('15m'),

  // Comma-separated list; empty string means no cross-origin allowed
  CORS_ORIGINS: Joi.string().allow('').default(''),

  THROTTLE_TTL: Joi.number().integer().default(60000),
  THROTTLE_LIMIT: Joi.number().integer().default(100),

  SWAGGER_TITLE: Joi.string().default('NestJS Boilerplate'),
  SWAGGER_DESCRIPTION: Joi.string().default('API documentation'),
  SWAGGER_VERSION: Joi.string().default('1.0'),
});

export default () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '3000', 10),
  apiPrefix: process.env.API_PREFIX ?? 'api/v1',

  jwt: {
    secret: process.env.JWT_SECRET!,
    expiresIn: process.env.JWT_EXPIRES_IN ?? '15m',
  },

  cors: {
    // Filter out empty strings that result from splitting ''
    origins: (process.env.CORS_ORIGINS ?? '')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
  },

  throttle: {
    ttl: parseInt(process.env.THROTTLE_TTL ?? '60000', 10),
    limit: parseInt(process.env.THROTTLE_LIMIT ?? '100', 10),
  },

  swagger: {
    // Never expose API docs in production
    enabled: process.env.NODE_ENV !== 'production',
    title: process.env.SWAGGER_TITLE ?? 'NestJS Boilerplate',
    description: process.env.SWAGGER_DESCRIPTION ?? 'API documentation',
    version: process.env.SWAGGER_VERSION ?? '1.0',
  },
});
