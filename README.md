# NestJS Boilerplate

A production-ready NestJS starter built for teams that don't want to spend the first week of a project wiring up the same infrastructure every time. It covers the things that matter in real deployments — auth, validation, error handling, rate limiting, logging — and stays out of your way for everything else.

Built with healthcare and other regulated environments in mind, so security and PHI-safe logging are first-class concerns rather than afterthoughts.

---

## Features

### Authentication
- **JWT verification** using `jsonwebtoken` — tokens are verified against a secret on every request, with distinct error messages for expired vs. invalid tokens
- **Global guard** applied to all routes by default — routes explicitly opt out with `@Public()` rather than opting in, so new endpoints are protected by default
- **`@CurrentUser()` param decorator** to pull the decoded JWT payload in any controller

### Request lifecycle
- **Request ID middleware** — every request gets a UUID attached (`x-request-id`), echoed back in the response header, and included in every log line so you can trace a request across your logs
- **Global logging interceptor** — logs method, URL, status, and duration for every request and its outcome (success and errors). Request bodies and query params are intentionally not logged to avoid capturing PHI
- **Global response transform** — all successful responses are wrapped in `{ data: ... }` for a consistent API shape. Paginated responses pass through as `{ data: [], meta: { total, page, limit, totalPages } }`. Use `@SkipTransform()` to opt out (file downloads, streams, etc.)
- **Global exception filter** — all errors, including unhandled ones, return a structured JSON body: `{ statusCode, message, error, path, timestamp, requestId }` instead of NestJS's default inconsistent format

### Security
- **Rate limiting** via `@nestjs/throttler` — configurable per-environment with `THROTTLE_TTL` and `THROTTLE_LIMIT`, applied globally before auth
- **CORS** locked to an explicit allowlist from `CORS_ORIGINS` env var — if the list is empty, cross-origin requests are blocked entirely
- **Password hashing** with bcrypt at cost factor 12 (OWASP recommended) — passwords are hashed before storage and the hash never appears in any response
- **`UserResponse` mapper** — a dedicated response class with an explicit `from()` method ensures only safe fields reach the client, regardless of what gets added to the internal entity later

### Configuration
- **Joi schema validation** on startup — misconfigured environments (missing secrets, wrong types) throw with a clear message before the server accepts any traffic
- **Typed `AppConfigService`** — wraps `ConfigService` with explicit typed getters using `getOrThrow`, so misconfigured keys fail at the call site with a real error instead of silently returning `undefined`
- **Nested config** split into logical namespaces (`jwt`, `cors`, `throttle`, `swagger`) and registered globally so any module can inject `AppConfigService` without re-importing

### Developer experience
- **Swagger UI** at `/docs` — auto-disabled when `NODE_ENV=production`, includes bearer auth so you can test protected endpoints directly from the browser
- **`ValidationPipe`** with `whitelist: true` and `forbidNonWhitelisted: true` — unknown fields are rejected with a 400 rather than silently stripped
- **`PaginationDto`** ready to use — validates `?page` and `?limit` query params, caps limit at 100
- **`@SkipTransform()`** decorator for endpoints that need to return raw responses
- **URI versioning** enabled — add `@Version('1')` to a controller to version it

### Reliability
- **Graceful shutdown** — `enableShutdownHooks()` handles SIGTERM (Kubernetes, ECS), with a SIGINT handler for local Ctrl-C so in-flight requests finish before the process exits

---

## Project layout

```
src/
├── config/
│   ├── configuration.ts        # Env vars + Joi validation schema
│   ├── app-config.service.ts   # Typed config getters (inject this, not ConfigService)
│   └── config.module.ts        # Registers AppConfigService globally
├── common/
│   ├── decorators/
│   │   ├── current-user.ts     # @CurrentUser() — pulls JWT payload from request
│   │   ├── public.ts           # @Public() — bypasses JWT guard
│   │   └── skip-transform.ts   # @SkipTransform() — bypasses response wrapper
│   ├── dto/
│   │   └── pagination.dto.ts   # ?page / ?limit with validation
│   ├── filters/
│   │   └── http-exception.filter.ts  # Structured error responses
│   ├── guards/
│   │   └── jwt-auth.guard.ts         # JWT verification + payload attachment
│   ├── interceptors/
│   │   ├── logging.interceptor.ts    # Request logging (PHI-safe)
│   │   └── transform.interceptor.ts  # { data: ... } wrapper
│   └── middleware/
│       └── request-id.middleware.ts  # x-request-id generation
├── health/                     # GET /health — public liveness probe
└── users/                      # Example CRUD module — copy this for new features
    ├── dto/                    # create-user.dto.ts, update-user.dto.ts
    ├── entities/               # User (internal), UserResponse (what clients see)
    ├── users.controller.ts
    └── users.service.ts
```

---

## Getting started

```bash
git clone <this-repo>
cd nestjs-boilerplate

cp .env.example .env
```

Open `.env` and fill in `JWT_SECRET` with something long and random:

```bash
# Generate one
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

```bash
npm install
npm run start:dev
```

- API: `http://localhost:3000/api/v1`
- Swagger: `http://localhost:3000/docs`

---

## Environment variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `JWT_SECRET` | yes | — | Min 32 chars. Used to sign and verify JWTs |
| `JWT_EXPIRES_IN` | no | `15m` | Token lifetime (e.g. `15m`, `1h`, `7d`) |
| `CORS_ORIGINS` | no | `''` | Comma-separated allowed origins. Empty = block all cross-origin |
| `PORT` | no | `3000` | Port the server listens on |
| `API_PREFIX` | no | `api/v1` | Global route prefix |
| `THROTTLE_TTL` | no | `60000` | Rate limit window in milliseconds |
| `THROTTLE_LIMIT` | no | `100` | Max requests per window per IP |
| `NODE_ENV` | no | `development` | `production` disables Swagger |

---

## Adding a feature module

The `users/` module is the reference implementation. The pattern:

1. Controller handles HTTP — validates inputs, calls the service, returns `UserResponse` (not the raw entity)
2. Service handles business logic — throws NestJS exceptions (`NotFoundException`, `ConflictException`, etc.) that the global filter catches
3. DTOs live in `dto/` and use `class-validator` decorators
4. The entity has an internal shape and a separate `Response` class with a `from()` mapper

```bash
npx nest g module your-feature
npx nest g controller your-feature
npx nest g service your-feature
```

---

## Auth flow

To get a token for testing:

```bash
node -e "
const jwt = require('jsonwebtoken');
console.log(jwt.sign(
  { sub: '123', email: 'you@example.com', role: 'admin' },
  'your-jwt-secret',
  { expiresIn: '1h' }
));
"
```

Use it in Swagger (click **Authorize**) or via curl:

```bash
curl http://localhost:3000/api/v1/users \
  -H "Authorization: Bearer <token>"
```

Health check is public and needs no token:

```bash
curl http://localhost:3000/api/v1/health
```

---

## Scripts

| Command | What it does |
|---|---|
| `npm run start:dev` | Start with file watching |
| `npm run build` | Compile to `dist/` |
| `npm run start:prod` | Run compiled output |
| `npm run test` | Unit tests |
| `npm run test:e2e` | End-to-end tests |
| `npm run test:cov` | Coverage report |
| `npm run lint` | Lint and auto-fix |
| `npm run format` | Prettier format |

---

## What's not included

A few things were left out intentionally to keep the boilerplate lightweight and database-agnostic:

- **Database** — the `UsersService` uses an in-memory `Map`. Swap it for a TypeORM repository, Prisma client, or Mongoose model without touching the controller or DTOs
- **Refresh tokens** — the JWT guard handles access tokens only. Refresh token rotation is application-specific
- **Role-based access control** — the JWT payload carries a `role` field and `@CurrentUser()` exposes it, but route-level role guards are left to you since the rules are always domain-specific
- **Audit logging** — for HIPAA compliance you'll want structured audit records of who accessed what data. That belongs in the service layer, not the HTTP layer, and is too domain-specific to include here
