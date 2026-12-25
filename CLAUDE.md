# CLAUDE.md

ImprovDB (improvdb.com) is a public site for sharing improv games, exercises and lesson plans: Next.js Pages Router, tRPC, Prisma 7 on Postgres, NextAuth, Tailwind v4 with shadcn/ui. Vercel deploys `main` to production, so a merged PR is live. Use the words in GLOSSARY.md; decisions are in docs/adr/.

## Checks

```bash
scripts/check.sh    # typecheck, lint, unit tests, migrations, integration tests (~15 s after install)
```

A change is done when `scripts/check.sh` passes and, for anything a user can see, the `verify` skill shows it working. It starts its own throwaway Postgres, so it needs Postgres installed but never touches the database in `.env`. In cloud sessions a Stop hook runs it and sends you back while it fails. If a check is wrong or something is unreachable, say so instead of working around it.

E2E and Lighthouse need Docker and a production build, so they run in CI and locally only through `npm run test:e2e` / `npm run test:lighthouse`. Extra arguments go to `playwright test`, and `npm run test:e2e:update` rewrites the screenshots; only do that when the visual change is intended.

## Databases

- `.env` may point at a real database. Never run migrations, seeds or resets against a `DATABASE_URL` whose host isn't localhost: they rewrite or wipe the data in it.
- Schema changes go in `prisma/schema/*.prisma` together with a migration in `prisma/schema/migrations/` (`npx prisma migrate dev --name <name>` against a local database). Production applies migrations in the build, and check.sh fails while the schema and the migrations differ.
- Run `npx prisma generate` after a schema change: Prisma 7's `db push` and `migrate dev` no longer do. Import the client from `@/generated/prisma/client` on the server, and enums from `@/lib/enums` in code that reaches the browser, which can't load the Prisma client.
- `relationMode = "prisma"`: there are no foreign keys in the database, so deletes must remove related rows themselves.
- `prisma/seedData.json` is a snapshot of production; `prisma/seed.ts` adds the users `user@e2e.com` and `admin@e2e.com`.

## Rules

- Who may **see** a Resource or Lesson Plan is decided only in `src/lib/access.ts`, which both the routers and the pages use, so they always agree. Who may **change** a Resource is decided only in the Resource lifecycle module (`src/server/resource-lifecycle/`); its procedures are `privateProcedure` on purpose (docs/adr/0002), so don't move them to `adminProcedure`.
- Import with `@/` rather than relative paths, so files can move without breaking imports.
- Style with Tailwind classes, not inline styles, so the theme stays in one place. `@vercel/og` images are the exception: its `tw` prop drops properties like `font-weight` and `line-height`. Generated images use the light theme (white background, dark text) like the rest of the site.
- Test what you add: unit tests (`*.test.ts` next to the code) for pure logic, integration tests (`*.integration.test.ts`) for server modules that need the database, Playwright specs in `tests/` for features. Specs run in parallel (4 workers, desktop Chromium and mobile WebKit) against the database the integration tests also use, so each must create its own data, and integration tests must delete theirs. Specs that only check what the server sends go in `tests/http/`; specs that publish Resources go in `tests/publishing/`, which runs last because published Resources change the Catalogue screenshots. New pages need tests for their SEO metadata, because a missing tag breaks nothing you'd notice by looking at the page.

## shadcn/ui

`src/components/ui/` is vendored so it keeps diffing cleanly against upstream: change it only with `npx shadcn@latest add <name> --overwrite`, then reapply the customizations below and run only `eslint --fix` on those files. A PreToolUse hook blocks edits there. Style app usages through `className`, and record any deliberate change to a ui file here. `src/components/data-table/` is app code and can be edited freely.

Customizations to reapply after a CLI update:
- Every file imports `cn` from `@/lib/utils`, not from the `cn` npm package the registry uses.
- `alert.tsx`: the `warning` variant (written like `destructive`).
- `form.tsx`: `FormDescription` and `FormMessage` have `pl-1`.
- `dialog.tsx`: `DialogHeader` uses `gap-2.5` (upstream `gap-2`).
- `table.tsx`: `TableCell` has no `whitespace-nowrap`, so long titles wrap on mobile instead of scrolling the table sideways.
- `toast.tsx`, `toaster.tsx` and `use-toast.ts` are the old shadcn toast: the CLI only offers sonner for Radix projects. `icons.tsx` is local.

Icons inside `Button`, `buttonVariants` and menu items need no margin: the components set the gap and the default icon size (use `size-*` to override it).

## Dependency updates

Renovate opens grouped non-major PRs and one per major, and auto-merges them when CI is green. Vercel builds no preview for Renovate branches (`vercel.json`), so they create no preview database. Use the `/fix-deps` skill to fix a failing update branch.

TypeScript 7 (`@typescript/native`) runs `npm run typecheck` and the typed ESLint rules, through typescript-eslint's experimental `tsgo` backend (`eslint.config.js`). TypeScript 6 stays installed as `typescript` (an alias of `@typescript/typescript6`), because typescript-eslint and eslint-config-next still load its API. Go back to a single `typescript` once the `typescript` peer dependency of both accepts 7. Check the published packages (`npm view @typescript-eslint/parser peerDependencies`) rather than a closed upstream issue: those have closed on experimental support alone.
