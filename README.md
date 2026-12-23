# Slotwise

Slotwise is a parking lot management app. Operators define lots with several entrances and slots of different sizes, park vehicles in the nearest slot that fits, and check them out with a fee calculated from the time parked.

## Features

- **Parking lots with multiple entrances.** Create a lot with 3 to 10 entry points (named Entry Point A, B, C and so on) and 1 to 20 small, medium and large slots each. Every slot stores a distance to every entry point; distances are assigned randomly from 1 to 500 when the lot is created.
- **Nearest-fit allocation.** When a vehicle parks, Slotwise picks the available slot closest to the chosen entrance whose size fits the vehicle. Small vehicles fit any slot, medium vehicles fit medium or large slots, and large vehicles fit only large slots. On equal distance the smaller slot wins.
- **Time-based fees** with a flat rate, hourly rates by slot size, a daily cap rate and continuous-stay handling (see [Fee rules](#fee-rules)).
- **Checkout with fee preview.** Choose a check-out time (the current time by default) and see the fee before confirming.
- **Back-dated entries.** Check-in and check-out times can be set explicitly; the API rejects a check-in before the previous check-out and a check-out before the last check-in.
- **Lot overview.** The home page lists every lot with its entry count, total slots and available slots. The lot page shows each slot, its distances and, for occupied slots, the vehicle, check-in times, fees paid and hours parked.
- **Operator sign-in.** Password login with an HTTP-only signed session cookie. All lot and vehicle operations require a session.
- **Light and dark mode** toggle.

## Fee rules

Implemented in `lib/serverless/domain/fees.ts` and `lib/serverless/domain/stay.ts` (see [ADR 0006](docs/adr/0006-fee-rules.md)). Parked time is rounded up to whole hours. Amounts are in pesos.

| Rule | Amount |
| --- | --- |
| First 3 hours (flat rate) | 40 |
| Each hour after the first 3, small slot | 20 |
| Each hour after the first 3, medium slot | 60 |
| Each hour after the first 3, large slot | 100 |
| Each full 24-hour block | 5,000 |

- Stays longer than 24 hours are charged 5,000 per full 24-hour block plus the hourly slot rate for the remaining hours. The flat rate does not apply on top of the daily rate.
- **Continuous rate:** a vehicle that returns to the same lot within one hour of its last check-out continues the same stay. The flat rate is not charged again, hours already parked count toward the 3-hour flat window, and the original check-in time is kept. A vehicle returning later starts a new stay and pays like a first-time vehicle.

Examples: 4 hours in a small slot costs 60; 24 hours in a small slot costs 460; 25 hours in a large slot costs 5,100.

## Stack

- [Next.js 15](https://nextjs.org/) (pages router) with React 18 and [Chakra UI](https://chakra-ui.com/)
- [Apollo Server 5](https://www.apollographql.com/docs/apollo-server/) served from a Next.js API route, [Apollo Client](https://www.apollographql.com/docs/react/) in the browser
- [TypeGraphQL](https://typegraphql.com/) resolvers and [TypeORM](https://typeorm.io/) entities on PostgreSQL
- Formik forms and react-datepicker
- TypeScript, ESLint 9 (flat config with typescript-eslint), Vitest

## Architecture

See [docs/architecture.md](docs/architecture.md) for layers, request flow and trade-offs, and [docs/adr/](docs/adr/) for the decisions behind them.

```
pages/
  index.tsx               Lot overview and "Add Parking Lot"
  login.tsx               Operator sign-in
  parking-lot/[id].tsx    Slots, entrances, park and checkout
  api/graphql/index.ts    GraphQL endpoint (POST only)
lib/serverless/
  domain/                 Pure business rules: allocation, fees, stays, validation
  application/            ParkingService use cases and persistence ports
  infrastructure/         TypeORM adapter, data source, migrations
  entities/               TypeORM entities, also exposed as GraphQL types
  graphql/                Schema, resolvers, input types, context, error mapping
  config.ts               Validated environment configuration
  utils/security.ts       Password hashing and session cookies
  compose/                Dockerfiles and Postgres backup scripts
scripts/migrate.ts        Apply, revert or list migrations
src/
  components/             Chakra UI components (lists, modals, nav bar)
  queries/, mutations/    GraphQL documents used by the client
  generated/              Client types generated from schema.graphql (do not edit)
  testing/                Helpers for component tests
schema.graphql            GraphQL schema, checked against the resolvers by a test
middleware.ts             Edge middleware (see Deployment)
```

### Data model

- `ParkingLot` has many `EntryPoint` and `ParkingSlot` records.
- `ParkingSlot` has a size (`SP`, `MP`, `LP`), an availability flag and at most one parked `Vehicle`.
- `EntryPointToParkingSlotDistance` stores the distance between each entrance and each slot.
- `Vehicle` is keyed by a unique plate number and keeps check-in and check-out times, hours parked, the last fee paid, the running total for a continuous stay and its last entrance and lot.
- `User` stores operator accounts with scrypt-hashed passwords.

### GraphQL API

The endpoint is `POST /api/graphql`. Introspection is enabled outside production. Apollo CSRF prevention is on, so requests need a `Content-Type: application/json` header.

| Operation | Type | Auth |
| --- | --- | --- |
| `createParkingLot(args)` | mutation | session |
| `park(args)` / `unpark(args)` | mutation | session |
| `getParkingLots`, `getParkingLotById(id)`, `getEntryPointsById(id)` | query | session |
| `getVehicles`, `getVehicleById(id)`, `getVehicleByPlateNumber(plateNumber)` | query | session |
| `getFeeToPay(id, checkOutTime)` | query | session |
| `login(username, password)` / `logout` | mutation | none / session |
| `me`, `getUser(userId)` | query | none / session (own record only) |
| `registerUser(firstName, lastName, username, password)` | mutation | open only while no account exists |

`park` and `unpark` return `{ errorMessage, vehicle }` so the UI can show business-rule errors such as "No available parking slot." Other operations report business-rule errors as GraphQL errors with `extensions.code` (`BAD_USER_INPUT`, `NOT_FOUND`, `CONFLICT`, `FORBIDDEN`); unexpected errors are masked as `Internal server error` in production.

`park` and `unpark` run in a database transaction and lock the rows they change, so concurrent requests never take the same slot.

## Getting started

Requirements: Node.js 22 (see `.nvmrc`), Yarn 1 (classic) and PostgreSQL 14 or newer (or Docker).

```bash
yarn install
cp .env.local.example .env.local   # then replace every placeholder
yarn dev
```

Open http://localhost:3000. If it answers 503, that is `middleware.ts` keeping the app offline (see [Deployment](#the-app-answers-503-on-purpose)). In development (`yarn dev`), TypeORM synchronizes the schema on first connection. Every other environment uses migrations (see [Database migrations](#database-migrations)).

Configuration is validated on the first API request; a missing or invalid variable fails with a list of every problem.

### Create the operator account

There is no sign-up page. The first account is created through the API, and registration closes once any account exists. Usernames need 3 to 64 characters and passwords 12 to 128.

```bash
curl http://localhost:3000/api/graphql \
  -H 'Content-Type: application/json' \
  -d '{"query":"mutation { registerUser(firstName: \"Ada\", lastName: \"Lovelace\", username: \"operator\", password: \"choose-a-long-password\") { userId } }"}'
```

### Local database with Docker

```bash
cp .envs/.local/.postgres.example .envs/.local/.postgres   # set a user and password
docker compose -f local.yml up --build
```

`local.yml` runs the Next.js dev server and PostgreSQL 14. The Postgres image includes `backup`, `backups` and `restore` commands, for example `docker compose -f local.yml exec postgres backup`.

## Environment variables

Set these in `.env.local` for development and in the hosting provider for production. Never commit real values.

| Name | Purpose |
| --- | --- |
| `DB_HOST` | PostgreSQL host |
| `DB_PORT` | PostgreSQL port (optional, default 5432) |
| `DB_NAME` | Database name |
| `DB_USER` | Database user |
| `DB_PASS` | Database password |
| `NEXT_PUBLIC_GRAPHQL_URL` | Absolute URL of the GraphQL endpoint, used by the browser and by server-side rendering |
| `SESSION_SECRET` | Random value of at least 32 characters used to sign session cookies |

The Docker Postgres container reads `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER` and `POSTGRES_PASSWORD` from `.envs/.local/.postgres`.

## Scripts

| Script | Description |
| --- | --- |
| `yarn dev` | Start the development server |
| `yarn build` | Production build |
| `yarn start` | Serve the production build on port 80 |
| `yarn lint` | ESLint (`eslint.config.mjs`) |
| `yarn typecheck` | TypeScript check without emitting |
| `yarn test` | Unit and component tests, no database needed |
| `yarn test:integration` | API tests against PostgreSQL (see [Testing](#testing)) |
| `yarn codegen` | Regenerate `src/generated/graphql.ts` from `schema.graphql` |
| `yarn db:migrate` | Apply pending migrations |
| `yarn db:migrate:revert` | Revert the most recent migration |
| `yarn db:migrate:status` | Report whether migrations are pending |

## Database migrations

Migrations live in `lib/serverless/infrastructure/migrations/` and are registered in `lib/serverless/infrastructure/dataSource.ts`. The migration scripts read the same `DB_*` variables as the app and never synchronize the schema. The initial migration adopts an existing database created by `synchronize` without changes. See [ADR 0004](docs/adr/0004-schema-migrations.md).

## Testing

`yarn test` runs Vitest on:

- `lib/serverless/domain/*.test.ts`: fees, slot allocation, continuous stays, check-in and check-out validation, lot layout, plate, size and registration rules
- `lib/serverless/application/ParkingService.test.ts`: park, unpark, fee quotes and lot creation against an in-memory store, including rollback and a slot taken by a concurrent request
- `lib/serverless/config.test.ts` and `lib/serverless/graphql/errors.test.ts`: configuration validation and error mapping
- `lib/serverless/utils/security.test.ts`: password hashing and legacy password verification
- `lib/serverless/graphql/resolvers/resolvers.test.ts`: authorization on every operation, argument and error mapping, sign-in
- `src/components/*.test.tsx` and `src/utils/auth.test.ts`: the park and checkout dialogs and the page sign-in guards

These tests do not need a database.

`yarn test:integration` calls the API route over HTTP against a real PostgreSQL database built by the migrations, including simultaneous parking. It **erases every table**, so it only runs when `DB_NAME` ends in `_test`:

```bash
docker run -d --rm --name slotwise-test-db -p 127.0.0.1:55432:5432 \
  -e POSTGRES_USER=slotwise -e POSTGRES_PASSWORD=slotwise_test -e POSTGRES_DB=slotwise_test postgres:16
DB_HOST=127.0.0.1 DB_PORT=55432 DB_NAME=slotwise_test DB_USER=slotwise DB_PASS=slotwise_test yarn test:integration
docker stop slotwise-test-db
```

### Changing the GraphQL API

`schema.graphql` is a snapshot of the schema the resolvers define, and the client types come from it. After an intended change, update both and commit them:

```bash
yarn vitest run --project server -u
yarn codegen
```

## Continuous integration

GitHub Actions (`.github/workflows/ci.yml`) runs on pull requests and pushes to `main`, in two jobs:

- **verify**: lint, typecheck, unit and component tests, a check that the client types are up to date, and a build. The build uses a placeholder GraphQL URL and needs no database.
- **integration**: the API tests against a PostgreSQL 16 service.

## Deployment

The app is built for [Vercel](https://vercel.com/). Set the environment variables above in the project settings and point `NEXT_PUBLIC_GRAPHQL_URL` at `https://<your-domain>/api/graphql`. Production disables schema synchronization, so run `yarn db:migrate` against the production database before deploying a schema change.

### The app answers 503 on purpose

`middleware.ts` answers every request, including the API and local development, with `503 This application is temporarily unavailable.` This keeps public deployments offline. To serve the app, delete `middleware.ts` and redeploy (or restart `yarn dev`). Before doing so on a public deployment, set every environment variable, run the migrations and create the operator account, because registration is open to anyone until the first account exists.

For self-hosting, `prod.yml` builds the production image (`lib/serverless/compose/nextjs/prod/Dockerfile`) and serves it on port 80 with pm2. Provide the environment variables at build and run time.
