---
name: verify
description: Run ImprovDB for real and look at a change in the browser, signed out, as a user or as an admin, against a local seeded database. Use after a change to pages, components, tRPC routes or the database, before calling it done, or when asked to run, start or screenshot the app.
---

# Verify a change in the running app

`scripts/check.sh` proves the code compiles and the tests pass. This shows the change working.

## 1. Use a local database

Only ever a Postgres on localhost: seeding and migrations rewrite it. Check `DATABASE_URL` first (`echo "${DATABASE_URL%%@*}@…"` hides the password) and stop if its host isn't `localhost` or `127.0.0.1`.

- **Cloud session**: the environment's setup script installed Postgres and set `DATABASE_URL` and the other variables. Start it with `service postgresql start`.
- **Local**: `docker compose -f docker-compose.postgres.yml up -d`, with `.env` pointing at it.

Then build it and fill it with the seed data:

```bash
npx prisma migrate deploy
npx prisma db seed
```

## 2. Start the app

Run `npm run dev` in the background and wait until `curl -sf http://localhost:3000 >/dev/null` succeeds. Its output shows server errors; read it after each page you open.

## 3. Look at the change

Open the pages the change touches, in a browser tool if you have one, otherwise with a Playwright script (`npx playwright install chromium` first). Take a screenshot of each.

To be signed in, set the cookie `next-auth.session-token` on `localhost` to `sessionTokenUser` (a regular user) or `sessionTokenAdmin` (an admin) from `prisma/seedUtils.ts`. Check each role the change affects, and signed out.

Emails need Mailpit (`docker-compose.test.yml`); without it, sending one fails. Say so rather than calling that part verified.

## 4. Report

Say what you opened, as whom, and what you saw, with the screenshots. Name anything you couldn't check. Stop the dev server when you're done.
