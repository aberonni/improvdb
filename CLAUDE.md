# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ImprovDB is a T3 Stack application for sharing improv games, exercises, and lesson plans. It's a Next.js application deployed at improvdb.com using:
- TypeScript
- Next.js (Pages Router)
- tRPC for type-safe API routes
- Prisma ORM with PostgreSQL
- NextAuth.js for authentication (Google OAuth + email)
- Tailwind CSS + shadcn/ui components
- Playwright for E2E testing

## Common Commands

### Development
```bash
npm run dev          # Start dev server on port 3000
npm run build        # Build for production (includes Prisma generate + migrate)
npm run typecheck    # Run TypeScript compiler check
npm run lint         # Run ESLint
```

### Database
```bash
npx prisma db push           # Push schema changes to database
npx prisma db seed           # Seed database with test data
npx prisma studio            # Open Prisma Studio GUI
npx tsx --env-file=.env prisma/updateSeedData.ts  # Pull production data to seedData.json
```

### Testing

Unit tests (Vitest) cover plain logic, as `*.test.ts` files next to the code in `src/`:

```bash
npm test                 # Run unit tests once
npx vitest               # Watch mode
```

Integration tests (Vitest) exercise server modules against a real database, as `*.integration.test.ts` files next to the code, such as the Resource lifecycle module (`src/server/resource-lifecycle/`) with an in-memory Mailer. `scripts/e2e.sh` runs them (`npm run test:integration`) against its fresh database before Playwright, so `npm run test:e2e` runs both. They must delete what they create.

E2E tests:

> Requires Docker. Runs in the CI Playwright image against a throwaway, freshly seeded Postgres (does not touch the dev DB) and a production build of the app.

```bash
npm run test:e2e                          # Run all E2E tests
npm run test:e2e -- tests/homepage.spec.ts  # Extra args go to `playwright test`
npm run test:e2e:update                   # Update snapshots
npm run test:lighthouse                   # Check Lighthouse performance budgets

# Run tests without Docker against local DB (skips screenshot comparison)
SKIP_SCREENSHOT_COMPARISON=1 npx playwright test
```

### Local Postgres Setup
```bash
docker compose -f docker-compose.postgres.yml up
npx prisma db push
npx prisma db seed

# Reset database (soft)
npx prisma db push --force-reset
npx prisma db seed

# Reset database (hard - destroys volumes)
docker-compose -f docker-compose.postgres.yml down -v
```

## Architecture

### Tech Stack Details
- **Next.js Pages Router**: All routes in `src/pages/`, API routes at `src/pages/api/`
- **tRPC**: Type-safe API layer replacing traditional REST endpoints
- **Prisma**: Multi-file schema in `prisma/schema/` directory (index.prisma imports other schema files)
- **Authentication**: NextAuth.js with Google OAuth and email/magic link support
- **Styling**: Tailwind CSS with shadcn/ui components in `src/components/ui/`
- **Rate Limiting**: Upstash Redis (optional in dev, required in production)

### Directory Structure
```
src/
├── components/         # React components
│   ├── ui/            # shadcn/ui components
│   └── data-table/    # Reusable table components
├── hooks/             # Custom React hooks
├── lib/               # Utility functions
├── pages/             # Next.js pages (file-based routing)
│   ├── api/          # API routes (NextAuth, tRPC handler)
│   ├── admin/        # Admin-only pages
│   ├── lesson-plan/  # Lesson plan pages
│   ├── resource/     # Resource pages
│   └── user/         # User profile pages
├── server/
│   ├── api/
│   │   ├── routers/  # tRPC routers (category, resource, lessonPlan, user)
│   │   ├── root.ts   # Main tRPC router (combines all routers)
│   │   └── trpc.ts   # tRPC setup (procedures: publicProcedure, privateProcedure, adminProcedure)
│   ├── auth.ts       # NextAuth configuration
│   ├── db.ts         # Prisma client instance
│   └── helpers/      # Server-side utilities
├── styles/           # Global CSS
└── utils/            # Client-side utilities
    └── api.ts        # tRPC client setup

prisma/
├── schema/           # Split schema files by domain
│   ├── index.prisma  # Main schema (imports others)
│   ├── user.prisma
│   ├── resource.prisma
│   ├── lesson-plan.prisma
│   └── category.prisma
├── seed.ts           # Database seeding logic
├── seedUtils.ts      # Shared seeding utilities
└── updateSeedData.ts # Script to update seedData.json from production

tests/                # Playwright E2E tests
```

### tRPC Procedures
The app uses three tRPC procedure types (defined in `src/server/api/trpc.ts`):
- **`publicProcedure`**: No authentication required (session may be null)
- **`privateProcedure`**: Requires authenticated user (throws UNAUTHORIZED if not logged in)
- **`adminProcedure`**: Requires user with ADMIN role. Resource writes use `privateProcedure` instead: the Resource lifecycle module decides who may make each change (docs/adr/0002)

All tRPC routers are combined in `src/server/api/root.ts` and exposed at `/api/trpc/[trpc].ts`.

### Environment Variables
Environment variables are validated using `@t3-oss/env-nextjs` in `src/env.js`. Required variables (see `.env.example`):
- `DATABASE_URL`: PostgreSQL connection string, direct (not pooled): Prisma's CLI uses it, including `migrate deploy` in the build
- `DATABASE_URL_POOLED` (optional): pooled connection string for the app's queries, falling back to `DATABASE_URL`
- `NEXTAUTH_SECRET`, `NEXTAUTH_URL`: NextAuth configuration
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: Google OAuth credentials
- `EMAIL_SERVER_*`, `EMAIL_FROM`: SMTP server for every email (magic links and notifications, see `src/server/mailer.ts`)
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`: Redis for rate limiting (optional in dev)

### Prisma Schema
The schema is split across multiple files in `prisma/schema/`. The main `index.prisma` sets up the datasource and generator. `prisma.config.ts` holds the connection URL, the migrations path and the seed command, and loads `.env` (Prisma 7 no longer does). The client is generated into `src/generated/prisma` (gitignored): import it from `@/generated/prisma/client` on the server, and enums from `@/lib/enums` in code that reaches the browser. `src/server/db.ts` connects through the `@prisma/adapter-pg` driver adapter. Schema uses:
- **relationMode**: `"prisma"` (for PlanetScale compatibility)
- **Multi-file setup**: Schemas organized by domain (user, resource, lesson-plan, category)

### Testing Strategy
E2E tests use Playwright and run in Docker to ensure consistent screenshot comparisons across environments. `scripts/prepare-app.sh` installs deps (skipped when `node_modules` matches the lockfile), checks for pending migrations, builds the database from migrations, seeds, and runs `npm run build`. `scripts/e2e.sh` runs it and then Playwright, whose `webServer` config serves the build with `npm run start` (or the dev server when `CI` is unset). `scripts/lighthouse.sh` runs it and then Lighthouse CI on mobile and desktop, failing when a page breaks the budgets in `lighthouserc.cjs`. Locally both run through `scripts/in-docker.sh` (`docker-compose.test.yml`); in CI, `e2e-tests.yml` and `lighthouse.yml` run them as parallel jobs through the reusable `app-job.yml` workflow. Tests run on desktop Chromium and mobile WebKit with 4 workers, so they must not depend on each other's data. Specs in `tests/http/` check only what the server sends (headers, meta tags, generated images) and run on Chromium only. Specs that publish Resources go in `tests/publishing/`: published Resources appear in the Catalogue, so these run on Chromium only, one at a time, after every other spec has taken its screenshots.

### Dependency updates
Renovate (`renovate.json`) opens grouped non-major PRs and one PR per major, and auto-merges them when CI is green. Vercel builds no preview for Renovate branches (`vercel.json`), so they create no preview database. Use the `/fix-deps` skill to fix a failing update branch locally.

TypeScript 7 (`@typescript/native`) runs `npm run typecheck` and the typed ESLint rules, through typescript-eslint's experimental `tsgo` backend (`eslint.config.js`). TypeScript 6 stays installed as `typescript` (an alias of `@typescript/typescript6`), because typescript-eslint and eslint-config-next still load its API. Go back to a single `typescript` once the `typescript` peer dependency of both accepts 7. Check the published packages (`npm view @typescript-eslint/parser peerDependencies`) rather than a closed upstream issue: those have closed on experimental support alone.

Tests include visual regression testing with snapshots stored in `tests/` directory.

### Authentication Flow
- **Google OAuth**: Primary authentication method
- **Email magic links**: Secondary method, sent over SMTP
- **Session management**: NextAuth with Prisma adapter stores sessions in database
- **Test users**: Seed file creates `user@e2e.com` (regular user) and `admin@e2e.com` (admin) with hardcoded session tokens for E2E tests

### Path Aliases
The project uses `@/` as a path alias pointing to `src/` (configured in tsconfig.json). Always use absolute imports with `@/` instead of relative paths.

## Development Notes

### Database Workflow
1. Make schema changes in `prisma/schema/*.prisma` files
2. Run `npx prisma db push` to apply changes to database
3. Run `npx prisma generate` (Prisma 7's `db push` and `migrate dev` no longer do); it also runs on `npm install` (postinstall hook) and `npm run build`

### Adding New tRPC Routes
1. Create router file in `src/server/api/routers/`
2. Import and add to `appRouter` in `src/server/api/root.ts`
3. Use appropriate procedure type (public/private/admin) based on auth requirements

### Seeding Data
- Seed logic in `prisma/seed.ts` creates test users and loads data from `prisma/seedData.json`
- Update seed data from production using `npx tsx --env-file=.env prisma/updateSeedData.ts`
- Session tokens for E2E tests are defined in `prisma/seedUtils.ts`

### Component Library
UI components are from shadcn/ui (`components.json`: new-york style, Tailwind v4, `radix-ui` and `lucide-react`).

- **`src/components/ui/` is vendored.** Change it only through the shadcn CLI (`npx shadcn@latest add <name> --overwrite`), then reapply the local customizations below and run only `eslint --fix` on these files, so they keep diffing cleanly against upstream. A PreToolUse hook in `.claude/settings.json` blocks Edit/Write there. Style app usages through `className` instead, and record any deliberate change to a ui file here.
- **`src/components/data-table/` is app code.** It started from shadcn's example table and can be edited freely.

Local customizations to reapply after a CLI update:
- Every file imports `cn` from `@/lib/utils`, not from the `cn` npm package the registry uses.
- `alert.tsx`: the `warning` variant (written like `destructive`).
- `form.tsx`: `FormDescription` and `FormMessage` have `pl-1`.
- `dialog.tsx`: `DialogHeader` uses `gap-2.5` (upstream `gap-2`).
- `table.tsx`: `TableCell` has no `whitespace-nowrap`, so long titles wrap on mobile instead of scrolling the table sideways.
- `toast.tsx`, `toaster.tsx` and `use-toast.ts` are the old shadcn toast: the CLI only offers sonner for Radix projects. `icons.tsx` is local.

Icons inside `Button`, `buttonVariants` and menu items need no margin: the components set the gap and the default icon size (use `size-*` to override it).

## Coding Preferences

### Styling
- **Always use Tailwind CSS classes** instead of inline styles
- **Exception**: `@vercel/og` image generation requires inline styles (the `tw` prop doesn't reliably support all properties like `font-weight` and `line-height`)
- Follow the existing light theme pattern (white background, dark text) for generated images

### Testing
- **Always add E2E tests** for new features where applicable
- **Add unit tests** (`*.test.ts` next to the code) for pure logic such as URL parsing or SEO rules, and integration tests (`*.integration.test.ts`) for server modules that need the database
- Tests go in the `tests/` directory using Playwright; tests that never depend on the browser go in `tests/http/`, tests that publish Resources in `tests/publishing/`
- Include tests for SEO metadata when adding new pages
- Test API endpoints return expected responses
