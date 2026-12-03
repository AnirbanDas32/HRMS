# RMCS Backend

The backend includes invite-only authentication, permission-based RBAC, tenant-scoped organization, user, employee, leave, attendance, recruitment, and payroll APIs. Leave balance processing uses integer half-day units and an idempotent transaction ledger.

## Database foundation

Mongoose models are defined for organizations, users, employees, roles, permissions, refresh-token records, branches, departments, employee groups, leave types, policies, requests, balances, balance transactions, approvals, holidays, and attachment metadata. Tenant-owned records require an immutable `organizationId`; compound indexes scope common lookups and unique constraints to the organization. Permissions are a global catalog. User passwords and refresh tokens are represented only by hidden hash fields.

Invitation records are tenant-scoped and store only token hashes. Passwords are stored as bcrypt hashes; refresh tokens are random, rotated, and stored as SHA-256 hashes. The HTTP-only refresh cookie is never returned in JSON.

The models define references and schema validation. Invitation services derive organization scope from the authenticated administrator; client-supplied organization IDs are not accepted. Permission checks use the organization role's assigned global permission catalog.

Employee records retain their department name for display and compatibility and now require a tenant-scoped `departmentId`. Optional branch and employee-group references support future policy scoping. Leave balances use integer half-day units and include a transaction ledger with tenant-scoped idempotency keys. Balance transactions must be kept consistent with balance summaries by future leave services.

After deploying the department reference change to an existing database, run the idempotent backfill once:

```powershell
npm run migrate:departments
```

It creates or reuses departments within each organization and links employees that have no department reference. Run this migration before code paths that write employee records requiring `departmentId`. New demo seed records create or reuse their organization-scoped departments automatically.

## Phase 4 RBAC

Roles and permissions are tenant-backed, and API routes enforce permissions independently of the frontend navigation. Super Admin has full access within its organization; Organization Admin manages organization settings and access and can review leave approvals; HR Admin manages HR records and workflows; Employee accounts can submit and view only their own leave. Employees do not have employee-directory, user, attendance, recruitment, or payroll permissions.

After changing the permission catalog or role assignments, run the idempotent synchronization for existing organizations:

```powershell
npm run sync:rbac
```

Leave request submission and approval APIs, balance reservation/release, and the frontend leave workflow are implemented. Leave request submission timestamps are stored as instants and rendered in the fixed `Asia/Kolkata` timezone; leave start and end dates remain date-only values. Leave policies intentionally have no assumed default entitlements. Attachment metadata is modeled, but file upload/storage is not implemented.

Leave requests may include a half-day portion on one working date. Half-day requests are allowed for today or tomorrow and may cover one working day (0.5 day) or two working days (1.5 days); the employee selects the half-day date and first/second session. Weekends and holidays do not count as working days.

## Initial administrator and sign-in

Start MongoDB and configure `MONGODB_URI`, then run:

```powershell
npm run provision:admin
```

The command interactively creates an organization and its initial administrator. Password input is hidden, the password is hashed before insertion, and no credentials file is created. It also seeds the organization role records with no permissions assigned yet.

For a development demo, `npm run provision:demo` creates the `rmcs-demo` organization and an administrator at `maya.patel@example.test`, then prints a randomly generated password once. It refuses to run in production and will not replace an existing organization.

The frontend login form requires the organization's slug, work email, and password. Organization administrators can create one-time invitation links through `POST /api/v1/auth/invitations`; the link is returned once for secure sharing. Invitees set their own password at `/accept-invitation`. Email delivery and a full user directory API are not implemented yet.

In development, an ephemeral access-token signing secret is generated if `ACCESS_TOKEN_SECRET` is unset. Set a unique secret of at least 32 characters in production; production startup fails if it is missing.

## Employee directory API

Authenticated organization members can read their tenant's employee records through `GET /api/v1/employees`. The endpoint supports `search`, `department`, `status`, `page`, and `limit` query parameters and returns employee number, name, work email, department, job title, employment status, hire date, and an organization-scoped manager summary. `GET /api/v1/employees/:employeeId` returns one employee only when it belongs to the authenticated organization.

The Employees page uses this API. Creating or editing employee records is not yet available through the API.

## Seed demo employees

Configure `MONGODB_URI` in `.env`, then run `npm run provision:demo` for the demo organization/admin or `npm run provision:admin` for your own organization. Run `npm run seed:demo -- rmcs-demo` (or enter another organization's slug) to add 13 fictional employee records, including reporting relationships and one employee marked on leave.

The seed command only inserts missing employee numbers, preserves existing records, and rejects email conflicts. Its sample email addresses use the reserved `.test` domain. It does not create passwords or seed attendance, leave requests, payroll, or recruitment records; those modules do not have persistent backend models yet.

## Requirements

- Node.js 20 or newer
- MongoDB (local or hosted) for database-backed functionality

## Setup

```powershell
npm install
Copy-Item .env.example .env
```

Set `MONGODB_URI` in `.env` to the MongoDB instance you want to use. `MONGODB_DATABASE` defaults to `rmcs` so Atlas connection strings without a database path still use the project database. `FRONTEND_ORIGINS` accepts a comma-separated allowlist; the default matches Vite's `http://localhost:5173`.

## Run and verify

```powershell
npm run dev
```

The HTTP server listens on port `5000` by default. Verify its liveness endpoint from another PowerShell window:

```powershell
Invoke-RestMethod http://localhost:5000/api/v1/health
```

The health endpoint reports that the HTTP process is live. MongoDB connection failures are logged separately and do not prevent the health endpoint from starting; provisioning, login, invitations, and employee directory requests require a successful connection.

## Checks

```powershell
npm test
npm run lint
```

Tests validate schema requirements, token/password helpers, request validation, and unauthenticated route behavior without requiring a running MongoDB instance. Database-backed login, invitations, and employee reads require MongoDB.

For production, set `NODE_ENV=production`, configure the required secrets and database URI, and start with `npm start`.
