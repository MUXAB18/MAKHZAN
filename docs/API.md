# API

Base URL (development): `http://localhost:4000/api/v1`
Interactive docs (Swagger UI, disabled when `NODE_ENV=production`): `http://localhost:4000/docs`

## Response envelope

Every response uses one of two shapes (types in `@makhzan/shared`).

Success:

```json
{
  "success": true,
  "data": {},
  "meta": { "page": 1, "pageSize": 20, "totalItems": 134, "totalPages": 7 }
}
```

`meta` appears only on paginated lists.

Error:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Request validation failed",
    "details": [{ "path": "page", "message": "…" }]
  },
  "path": "/api/v1/…",
  "timestamp": "2026-11-11T10:56:31.097Z"
}
```

Error codes: `BAD_REQUEST`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `UNPROCESSABLE_ENTITY`, `TOO_MANY_REQUESTS`, `VALIDATION_FAILED`, `INTERNAL_ERROR`. A feature may set its own `code` by throwing `HttpException({ code, message, details })`. Unexpected errors always return `500 INTERNAL_ERROR` with no internal detail.

## Pagination, filtering, sorting

List endpoints accept query parameters validated by `paginationQuerySchema` (`@makhzan/validators`):

| Param       | Default | Rules           |
| ----------- | ------- | --------------- |
| `page`      | 1       | integer ≥ 1     |
| `pageSize`  | 20      | integer 1–100   |
| `sortOrder` | `desc`  | `asc` or `desc` |

Features extend this schema with their own filters and a `sortBy` **allow-list** (never pass client strings straight to the ORM). Return `new Paginated(items, meta)` from the service/controller to produce `meta`.

## Validation

Use `new ZodValidationPipe(schema)` on `@Body()`, `@Query()` or `@Param()`. Schemas live in `@makhzan/validators` so clients can reuse them.

## Endpoints

| Method | Path      | Description                                                     |
| ------ | --------- | --------------------------------------------------------------- |
| GET    | `/health` | Liveness + database connectivity (`status`: `ok` or `degraded`) |

Example:

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "database": "up",
    "uptimeSeconds": 5,
    "timestamp": "2026-11-11T10:56:31.071Z"
  }
}
```

No authentication exists yet; every endpoint is public until the auth phase.

## Client usage

```ts
import { ApiClient } from '@makhzan/api-client';
const api = new ApiClient({ baseUrl: 'http://localhost:4000' });
const health = await api.health(); // throws ApiError on non-success
```

## CORS

Allowed browser origins come from `CORS_ORIGINS` (comma-separated). Native mobile requests are not subject to CORS.
