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

| Method | Path                        | Auth       | Description                                             |
| ------ | --------------------------- | ---------- | ------------------------------------------------------- |
| GET    | `/health`                   | public     | Liveness + database connectivity                        |
| POST   | `/auth/register`            | public     | Create an account (`PENDING_VERIFICATION`, no roles)    |
| POST   | `/auth/login`               | public     | Email + password + `clientType` → user and tokens       |
| POST   | `/auth/refresh`             | public     | Rotate the refresh token → new tokens                   |
| POST   | `/auth/logout`              | public     | Revoke the session of a refresh token (idempotent)      |
| GET    | `/auth/me`                  | **bearer** | The authenticated user with roles and permissions       |
| POST   | `/auth/verify-email`        | public     | Confirm an email address with the emailed token         |
| POST   | `/auth/resend-verification` | public     | Re-send the verification email                          |
| POST   | `/auth/forgot-password`     | public     | Request a password-reset email                          |
| POST   | `/auth/reset-password`      | public     | Set a new password with the emailed token               |
| GET    | `/me/dashboard`             | **bearer** | The caller's own businesses and document status         |
| GET    | `/admin/overview`           | **bearer** | Counts + latest records (`user/business/document:read`) |
| GET    | `/admin/users`              | **bearer** | All users, paginated/searchable (`user:read`)           |
| GET    | `/admin/businesses`         | **bearer** | All businesses (`business:read`)                        |
| GET    | `/admin/documents`          | **bearer** | All business documents (`document:read`)                |
| GET    | `/admin/audit-logs`         | **bearer** | The audit log (`audit:read`)                            |

Business management (Phase 6) — see [Businesses](#businesses-members-profiles-and-verification):

| Method         | Path                                                                                 | Who                                       | Description                                                               |
| -------------- | ------------------------------------------------------------------------------------ | ----------------------------------------- | ------------------------------------------------------------------------- |
| POST           | `/businesses`                                                                        | any signed-in customer                    | Create a business (caller becomes OWNER, gets BUYER/SUPPLIER role)        |
| GET            | `/businesses`                                                                        | member                                    | Your businesses (paginated, `?businessType=&verificationStatus=&search=`) |
| GET            | `/businesses/:id`                                                                    | member, or staff with `business:read`     | One business                                                              |
| PATCH          | `/businesses/:id`                                                                    | OWNER / ADMIN                             | Update permitted fields                                                   |
| GET            | `/businesses/:id/members`                                                            | any active member                         | Members (paginated)                                                       |
| POST           | `/businesses/:id/members/invite`                                                     | OWNER / ADMIN                             | Invite a registered user                                                  |
| POST           | `/businesses/:id/members/accept`                                                     | the invitee                               | Accept your pending invitation                                            |
| PATCH          | `/businesses/:id/members/:memberId`                                                  | OWNER / ADMIN                             | Change role or suspend/reactivate                                         |
| DELETE         | `/businesses/:id/members/:memberId`                                                  | OWNER / ADMIN, or the member              | Remove, cancel an invitation, leave, decline                              |
| POST/GET/PATCH | `/buyers/profile`                                                                    | BUYER role + OWNER/ADMIN (GET: member)    | Buyer profile of a buyer business                                         |
| POST/GET/PATCH | `/suppliers/profile`                                                                 | SUPPLIER role + OWNER/ADMIN (GET: member) | Supplier profile of a supplier business                                   |
| POST           | `/businesses/:id/documents`                                                          | OWNER / ADMIN                             | Register document **metadata** (no file upload yet)                       |
| GET            | `/businesses/:id/documents`                                                          | member                                    | Document metadata (paginated)                                             |
| GET            | `/businesses/:id/verification`                                                       | member / staff                            | Verification status, reason, documents                                    |
| POST           | `/businesses/:id/verification/submit`                                                | OWNER / ADMIN                             | Submit for review                                                         |
| GET            | `/admin/verification/queue`                                                          | `business:verify`                         | Businesses waiting for review                                             |
| POST           | `/admin/verification/businesses/:id/start-review` · `approve` · `reject` · `suspend` | `business:verify`                         | Decide (reject/suspend need `{ "reason" }`)                               |
| POST           | `/admin/verification/documents/:documentId/approve` · `reject`                       | `document:review`                         | Review one document (reject needs `{ "reason" }`)                         |

**Every route requires a valid access token unless it is explicitly marked `@Public()`** (secure by default). Swagger lists the same endpoints at `/docs` (non-production).

## Authentication

### Model

- **Access token**: HS256 JWT, 15 min by default (`ACCESS_TOKEN_TTL_SECONDS`). Send `Authorization: Bearer <accessToken>`. It carries only the user id and a session id: **roles, permissions and account status are read from the database on every request**, so role changes, suspension, logout and password reset take effect immediately and a client can never assert its own role.
- **Refresh token**: opaque 256-bit random value, 30 days (`REFRESH_TOKEN_TTL_DAYS`, sliding), **single use**. Only its SHA-256 hash is stored. Each `/auth/refresh` consumes it and returns a new pair in the same _session family_. Presenting a token that was already consumed (a stolen or replayed copy) revokes the whole family and returns `401 REFRESH_TOKEN_INVALID`. Two simultaneous refreshes with one token: exactly one succeeds.
- **Passwords**: Argon2id (19 MiB, 2 iterations, 1 lane, unique salt). New passwords: 10–128 characters with at least one letter and one digit. Login does not re-apply the policy.
- **Email verification / password reset tokens**: opaque, single-use, SHA-256 hashed at rest, expiring (24 h / 60 min). Requesting a new one replaces the old; a 60 s per-user cooldown prevents mail spam.
- **No secrets in responses or logs.** Responses never include `passwordHash` or token hashes; tokens are never logged.

### Account status

| Status                 | Meaning                            | Sign-in / API access                                                                              |
| ---------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------- |
| `PENDING_VERIFICATION` | Registered, email not yet verified | `403 EMAIL_NOT_VERIFIED` (after a correct password)                                               |
| `ACTIVE`               | Normal                             | Allowed                                                                                           |
| `SUSPENDED`            | Blocked by an administrator        | `403 ACCOUNT_SUSPENDED`; existing access tokens stop working at once; refresh revokes the session |
| `DISABLED`             | Closed account                     | `403 ACCOUNT_DISABLED`                                                                            |

Account state is only revealed to someone who supplied the correct password. Verifying an email activates `PENDING_VERIFICATION` accounts only; it never lifts a suspension.

### Registration

`POST /auth/register` — body `{ email, password, fullName, phone? }` (schema: `registerSchema` in `@makhzan/validators`). Any `role`, `roles`, `status` or other extra field is **ignored**: new accounts always get status `PENDING_VERIFICATION` and no roles. Roles are assigned server-side (business onboarding / administrators).

- `201` → `{ user, verificationEmailSent }` (no tokens; the email must be verified first). `verificationEmailSent: false` means the email provider is not configured or failed.
- `409 EMAIL_ALREADY_REGISTERED` for an existing email (case-insensitive). Trade-off: this reveals that an address is registered; it is rate-limited (5/min/IP). `forgot-password` and `resend-verification` do **not** reveal existence.

### Login / refresh / logout

```http
POST /api/v1/auth/login        {"email":"a@b.co","password":"…","clientType":"WEB"}
→ 200 { "success": true, "data": { "user": { … }, "tokens": {
        "accessToken": "eyJ…", "tokenType": "Bearer", "expiresIn": 900,
        "refreshToken": "q3J…", "refreshTokenExpiresAt": "2026-12-11T…" } } }

POST /api/v1/auth/refresh      {"refreshToken":"q3J…"}   → 200 { data: { tokens } }
POST /api/v1/auth/logout       {"refreshToken":"q3J…"}   → 200 { data: { message: "Signed out" } }
GET  /api/v1/auth/me           Authorization: Bearer eyJ…  → 200 { data: AuthUser }
```

Wrong password and unknown email return the same `401 INVALID_CREDENTIALS` (and similar timing). Logout needs only the refresh token, so it works with an expired access token, and revokes the session's access token immediately.

### Verification and reset

| Endpoint                                      | Success | Failure / notes                                                                   |
| --------------------------------------------- | ------- | --------------------------------------------------------------------------------- |
| `POST /auth/verify-email {token}`             | 200     | `400 VERIFICATION_TOKEN_INVALID` (unknown, expired or already used)               |
| `POST /auth/resend-verification {email}`      | 202     | Always the same generic body                                                      |
| `POST /auth/forgot-password {email}`          | 202     | Always the same generic body; mail only if the account exists and is not disabled |
| `POST /auth/reset-password {token, password}` | 200     | `400 RESET_TOKEN_INVALID`; signs the user out of **all** sessions                 |

Emailed links are `APP_BASE_URL/verify-email?token=…` and `APP_BASE_URL/reset-password?token=…`; the web app must provide those pages and call the endpoints above.

### Error codes

`VALIDATION_FAILED` (400), `UNAUTHORIZED` (401, no/invalid scheme), `ACCESS_TOKEN_INVALID` (401: malformed, expired — message says "expired" —, revoked session; try `/auth/refresh` once), `REFRESH_TOKEN_INVALID` (401: sign in again), `INVALID_CREDENTIALS` (401), `EMAIL_NOT_VERIFIED` / `ACCOUNT_SUSPENDED` / `ACCOUNT_DISABLED` / `FORBIDDEN` (403), `EMAIL_ALREADY_REGISTERED` (409), `VERIFICATION_TOKEN_INVALID` / `RESET_TOKEN_INVALID` (400), `TOO_MANY_REQUESTS` (429, with `Retry-After`).

### Rate limits (per client IP, per minute)

`register` 5 · `login` 10 · `refresh` 30 · `logout` 30 · `verify-email` 10 · `resend-verification` 3 · `forgot-password` 3 · `reset-password` 5 · all other routes 120. Counters are in memory: **use a shared store (Redis) before running more than one API instance**, and set `TRUST_PROXY` behind a proxy or every client appears to share one IP. Rate limiting cannot be disabled when `NODE_ENV=production`.

### Authorization (for feature modules)

```ts
@Get('queue')
@RequirePermissions('business:verify')   // caller must hold ALL listed permissions
verificationQueue(@CurrentUser() user: AuthenticatedUser) { … }

@RequireRoles('ADMIN', 'SUPPORT')        // or hold AT LEAST ONE role (prefer permissions)
```

`@Public()` opts a route out of authentication. Permissions come from `Role → RolePermission → Permission` rows (see DATABASE.md); never from the request or the token.

### Email delivery

`EmailProvider` is a port (`services/api/src/modules/email`). Implementations: `smtp` (nodemailer) and `none`, which **refuses to send** and logs a warning rather than pretending. To deliver mail configure:

| Variable                     | Notes                                                               |
| ---------------------------- | ------------------------------------------------------------------- |
| `EMAIL_PROVIDER=smtp`        | Selects SMTP                                                        |
| `SMTP_HOST`, `SMTP_PORT`     | Your provider's SMTP endpoint (SES, Mailgun, Postmark, SendGrid, …) |
| `SMTP_SECURE`                | `true` for implicit TLS (465); leave unset for 587 (STARTTLS)       |
| `SMTP_USER`, `SMTP_PASSWORD` | Set both or neither                                                 |
| `EMAIL_FROM`                 | Verified sender, e.g. `Makhzan <no-reply@your-domain>`              |
| `APP_BASE_URL`               | Public web URL used in links                                        |

Production also needs SPF/DKIM/DMARC on the sending domain (provider-specific). For local development run a catcher such as [Mailpit](https://mailpit.axllent.org) (`brew install mailpit && mailpit`, SMTP on `localhost:1025`, UI on `http://localhost:8025`) with `EMAIL_PROVIDER=smtp SMTP_HOST=localhost SMTP_PORT=1025`.

### Client integration

- **Mobile (Expo)**: keep the refresh token in `expo-secure-store` (Keychain/Keystore), the access token in memory. Use `@makhzan/api-client` `client.auth.*` and a `TokenProvider`; on `401 ACCESS_TOKEN_INVALID` call `auth.refresh` once (serialize refreshes: a second concurrent use of the same refresh token is treated as theft).
- **Web / admin (Next.js)**: browsers should never hold the refresh token in JavaScript-readable storage. Call the API from Next **server code** (route handlers / server actions), store tokens in `httpOnly; Secure; SameSite=Lax` cookies set by Next, and forward `Authorization: Bearer` server-side. The API itself is cookie-free, so CORS needs no credentials. Admin screens must additionally check permissions via `/auth/me` and the API enforces them regardless.
- The API remains the only source of truth: UI role checks are cosmetic.

## Client usage

```ts
import { ApiClient, ApiError, TimeoutError } from '@makhzan/api-client';

const api = new ApiClient({
  baseUrl: 'http://localhost:4000', // the client adds /api/v1
  timeoutMs: 10_000, // default 15 000; 0 disables
  tokenProvider: {
    getAccessToken: () => session.accessToken, // sent as `Authorization: Bearer …`
    onUnauthorized: () => session.clear(), // called once on HTTP 401
  },
});

const health = await api.health();
const page = await api.getPage<Business>('/businesses', {
  query: { page: 1, sortBy: 'createdAt' },
});
// page.items, page.meta
```

Methods return the unwrapped `data` (or `{ items, meta }` for `getPage`). Failures throw typed errors: `ApiError` (server answered non-2xx; has `status`, `code`, `details`, `isValidationError`…), `NetworkError`, `TimeoutError`, `AbortedError`, `InvalidResponseError`. Pass `signal` to cancel a request.

## CORS

Allowed browser origins come from `CORS_ORIGINS` (comma-separated). Native mobile requests are not subject to CORS.

### Client types

`clientType` (`MOBILE` | `WEB` | `ADMIN`) names the application signing in and is fixed for the session. Customers (`BUYER`/`SUPPLIER`) may use `MOBILE` or `WEB`; staff (any other role) may only use `ADMIN`; accounts that have no role yet (new registrations) may use `MOBILE`/`WEB` so they can create a business, which grants the role, but never `ADMIN`. Violations return `403 CLIENT_NOT_ALLOWED`. The rule is re-checked on every refresh, so removing a role ends the session. Endpoints under `/admin` are additionally guarded by permissions, so a stolen customer token cannot read them.

## Businesses, members, profiles and verification

Everything below needs a bearer token. Lists use the standard pagination (`?page=&pageSize=`) and return `meta`. Responses never include `deletedAt`, reviewer ids, storage keys or any credential.

### Authorization model

Two independent checks run on every request:

1. **Platform role / permission** (guards): buyer-only and supplier-only profile routes need the `BUYER` / `SUPPLIER` role; `/admin/verification/*` needs `business:verify` or `document:review` (held by `ADMIN`).
2. **Business membership** (`BusinessAccessService`): the business id comes from the URL or body but is _never trusted_; access is resolved from the caller's own membership row. Non-members get **404** (identical to a missing business). Suspended members get 403.

| Business role | read business/members | update business, profile, documents, submit | invite / modify / remove members             |
| ------------- | --------------------- | ------------------------------------------- | -------------------------------------------- |
| `OWNER`       | ✓                     | ✓                                           | anyone; may invite owners/admins             |
| `ADMIN`       | ✓                     | ✓                                           | only plain `MEMBER`s (cannot promote anyone) |
| `MEMBER`      | ✓                     | –                                           | –                                            |

Other rules: nobody changes their own role/status (anyone may _leave_); the last active `OWNER` can never be removed, demoted or suspended (409); `businessType`, verification fields and ids in request bodies are ignored.

### Examples

```http
POST /api/v1/businesses
{ "legalName": "Gulf Fresh Trading LLC", "businessType": "BUYER", "country": "AE", "city": "Dubai",
  "registrationNumber": "DED-123456", "phone": "+97144123456" }
→ 201 { "data": { "id": "…", "businessType": "BUYER", "verificationStatus": "NOT_SUBMITTED",
                  "myRole": "OWNER", "myPermissions": ["business:read", …] } }

POST /api/v1/businesses/{id}/members/invite     { "email": "colleague@example.com", "role": "MEMBER" }
→ 201 { "data": { "id": "{memberId}", "membershipStatus": "INVITED", … } }      # colleague then: POST …/members/accept

POST /api/v1/buyers/profile
{ "businessId": "{id}", "preferredCommodities": ["Basmati rice"], "destinationCountries": ["AE","SA"],
  "monthlyPurchaseVolume": "150.50", "purchaseRequirements": "FCL with SGS inspection" }
→ 201 { "data": { "business": {…}, "profile": {…} } }

PATCH /api/v1/suppliers/profile                 # businessId only needed with several supplier businesses
{ "exportExperienceYears": 9, "certifications": ["GlobalG.A.P."], "business": { "website": "https://example.pk" } }

POST /api/v1/businesses/{id}/documents
{ "documentType": "BUSINESS_REGISTRATION", "fileName": "registration.pdf", "mimeType": "application/pdf", "sizeBytes": 120000 }
POST /api/v1/businesses/{id}/verification/submit      → 200 { "data": { "verificationStatus": "PENDING_REVIEW", … } }
POST /api/v1/admin/verification/businesses/{id}/reject  { "reason": "Registration certificate is unreadable" }
```

Optional business/profile fields accept `null` on `PATCH` to clear them. Validation errors return `400 VALIDATION_FAILED` with per-field `details`. Duplicates (same company name — case-insensitive — or registration number in a country) return `409 ALREADY_EXISTS`.

### Verification workflow

```
NOT_SUBMITTED ──submit──▶ PENDING_REVIEW ──start-review──▶ UNDER_REVIEW ──approve──▶ VERIFIED
      ▲                         │  └────────────reject / approve────────┘   │            │
      └─────── REJECTED ◀───────┴──────────────── reject ─────────────────┘         suspend
          (owner fixes, submits again)                                                  ▼
                                                              SUSPENDED ──start-review──▶ UNDER_REVIEW
```

- **Submit** (owner/admin): needs the profile(s) for the business type and at least one document; otherwise `422` with `details.missing`. Allowed from `NOT_SUBMITTED` or `REJECTED`.
- **Admin decisions** need `business:verify`; reject and suspend require a `reason` (5–1000 chars). **Approve** requires at least one `APPROVED` document and none still `PENDING`. A business is never verified automatically.
- **Documents**: metadata only; the server generates the opaque storage key (`businesses/{id}/documents/{uuid}-{name}`) and returns neither it nor any checksum. Accepted types `application/pdf`, `image/jpeg`, `image/png`, up to 10 MB. Admins approve/reject each document (`document:review`); only `PENDING` documents can be decided.
- Legal name, country, registration and tax numbers are locked once a business is submitted (`409`).
- **Audit**: every create/update/membership change/document registration/verification decision writes an `audit_logs` row (`action`, `actorId`, `businessId`, `entityType`, `entityId`, field names or before/after state; no secrets): `business.created|updated`, `business.member_invited|joined|updated|removed|left`, `buyer_profile.created|updated`, `supplier_profile.created|updated`, `business.document_registered`, `verification.submitted|review_started|approved|rejected|suspended|document_approved|document_rejected`.
- **Storage**: file upload is not implemented. The `StorageProvider` port (`services/api/src/modules/storage`) is bound to `UnconfiguredStorageProvider`, which can generate keys but answers upload requests with `501`.

New error behaviour: `403 CLIENT_NOT_ALLOWED`, `403 FORBIDDEN` (missing business permission), `404 NOT_FOUND` (missing _or inaccessible_ business/member), `409 CONFLICT` (state conflicts such as last owner, locked fields, invalid status transition), `422 UNPROCESSABLE_ENTITY` (missing prerequisites).

## Client integration functions (Phase 7)

The three apps call the same typed methods (`@makhzan/api-client`); nothing is re-implemented per app:

| Function                   | Method                                               | Notes                                                                            |
| -------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------- |
| `register()`               | `client.auth.register`                               | Form schema `registerFormSchema` (adds confirmation + terms, same policy)        |
| `login()`                  | `client.auth.login({ …, clientType })`               | `WEB` / `MOBILE` / `ADMIN`                                                       |
| `refresh()`                | `client.auth.refresh` (via `SessionManager.refresh`) | Rotates; single-flight in `SessionManager`; web does it in `proxy.ts`            |
| `logout()`                 | `client.auth.logout`                                 | Idempotent; local cleanup always happens                                         |
| `getCurrentUser()`         | `client.auth.me`                                     | Roles/permissions are read from the DB on every call                             |
| `verifyEmail()`            | `client.auth.verifyEmail`                            |                                                                                  |
| `resendVerification()`     | `client.auth.resendVerification`                     | Same answer for every address                                                    |
| `forgotPassword()`         | `client.auth.forgotPassword`                         | Same answer for every address                                                    |
| `resetPassword()`          | `client.auth.resetPassword`                          | The token is validated by the API on submit (there is no "check token" endpoint) |
| `getBusinessMemberships()` | `client.businesses.memberships()`                    | `GET /businesses`: accepted and invited; feed to `resolveDestination()`          |
| error messages             | `toUserError(error)`                                 | Friendly text by error code; never shows 5xx/unknown server text                 |

**Backend facts the UIs rely on** (no backend change was needed for Phase 7):

- Registration has **no account-type field** and assigns no role; the BUYER/SUPPLIER role is granted when the user creates a business (or accepts an invitation). The apps therefore treat "buyer or supplier" at sign-up as a UI preference that pre-selects the business type.
- Verification and reset emails link to **`APP_BASE_URL`** (the web app): `/verify-email?token=…`, `/reset-password?token=…`. The links only open the web pages. The mobile app registers the `makhzan://` scheme and accepts `?token=` on its own verify/reset screens, but until the email templates carry a mobile link, mobile users paste the code from the email. A universal-link/mail-template change is the recommended follow-up (it needs a decision on the production domain).
- `/auth/login` is throttled to 10 requests/minute/IP (tests and the e2e script run the API with `RATE_LIMIT_ENABLED=false`, which production refuses).
- Without an email provider (`EMAIL_PROVIDER=none`) no mail is sent; registration then tells the user so. For local testing set a provider (e.g. Mailpit via SMTP) or verify the account in the database.

## Marketplace: products, quotations, orders, chat, notifications

All routes need a signed-in customer holding the `BUYER` and/or `SUPPLIER` role (notifications: any signed-in user). The caller acts as one of their businesses: pass `businessId` (and `side=BUYER|SUPPLIER` on lists when a business is both) only if they belong to several; otherwise it is inferred. Writes need the `trade:manage` business permission (OWNER/ADMIN) and, for trading actions, a **VERIFIED** business (`403 FORBIDDEN` otherwise). Rows of other businesses answer `404`, never `403`, so their existence cannot be probed. Money and quantities are decimal strings; quantity unit is metric tonnes; dates are `YYYY-MM-DD`.

| Method                | Path                                                 | Who      | Description                                                                                                                                                                                                           |
| --------------------- | ---------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET                   | `/products`                                          | customer | Catalogue (only active listings of verified suppliers): `search`, `category`, `maxMoq`, `maxPrice`, `sortBy` (`createdAt`, `priceFrom`, `name`), pagination. `mine=true` (supplier) lists own listings incl. inactive |
| GET                   | `/products/:id`                                      | customer | One product; unlisted ones are visible only to their supplier                                                                                                                                                         |
| POST / PATCH / DELETE | `/products`, `/products/:id`                         | supplier | Create, edit/(de)activate, soft-delete                                                                                                                                                                                |
| GET                   | `/quotations`                                        | party    | Own quotations for the acting side; `status` filter (`EXPIRED` includes lapsed offers)                                                                                                                                |
| GET                   | `/quotations/:id`                                    | party    | One quotation                                                                                                                                                                                                         |
| POST                  | `/quotations`                                        | buyer    | Request a quote: `productId`, `quantity` (≥ MOQ), `incoterm`, `destinationPort`, `neededBy` (future), `wantsSample`, `notes`                                                                                          |
| POST                  | `/quotations/:id/respond`                            | supplier | Price it: `unitPrice`, `validDays` (1-60), `supplierNote`; may re-price until accepted                                                                                                                                |
| POST                  | `/quotations/:id/accept`                             | buyer    | Accept a live offer → creates the order (`409` if expired/not priced/already accepted)                                                                                                                                |
| POST                  | `/quotations/:id/decline`                            | either   | Supplier: request or offer; buyer: priced offer                                                                                                                                                                       |
| POST                  | `/quotations/:id/cancel`                             | buyer    | Withdraw a request                                                                                                                                                                                                    |
| GET                   | `/orders`, `/orders/:id`                             | party    | Own orders; `reference` is `MK-<orderNumber>`                                                                                                                                                                         |
| PATCH                 | `/orders/:id/status`                                 | supplier | `PREPARING→IN_TRANSIT→DELIVERED`, or `CANCELLED` before delivery; optional new `eta`                                                                                                                                  |
| GET / POST            | `/conversations`                                     | party    | List mine; open or find the thread with a counterpart business (`counterpartBusinessId`, verified, opposite side)                                                                                                     |
| GET / POST            | `/conversations/:id/messages`                        | party    | Newest-first page (reverse to display); send a message (1-4000 chars)                                                                                                                                                 |
| POST                  | `/conversations/:id/read`                            | party    | Mark the other side's messages as read                                                                                                                                                                                |
| GET                   | `/notifications`, `/notifications/unread-count`      | user     | Newest first; `unreadOnly=true`                                                                                                                                                                                       |
| POST                  | `/notifications/:id/read`, `/notifications/read-all` | user     | Mark read                                                                                                                                                                                                             |

State changes use conditional updates (`UPDATE … WHERE status IN (…)`), so two parties acting at once cannot both win; the loser gets `409 CONFLICT`. Quotation, order and message events create in-app notifications for the other business's active members (best effort: a notification failure never fails the request). Typed client: `client.products`, `client.quotations`, `client.orders`, `client.conversations`, `client.notifications` (`@makhzan/api-client`).
