---
name: verify
description: Run ImprovDB for real and look at a change in the browser, signed out, as a user or as an admin, against a local seeded database. Use after a change to pages, components, tRPC routes or the database, before calling it done, or when asked to run, start or screenshot the app.
---

# Verify a change in the running app

`scripts/check.sh` proves the code compiles and the tests pass. This shows the change working.

## 1. Use a local database

Only ever a Postgres on localhost: seeding and migrations rewrite it. Check `DATABASE_URL` first (`echo "${DATABASE_URL%%@*}@…"` hides the password) and stop if its host isn't `localhost` or `127.0.0.1`. The seed only accepts `127.0.0.1`, spelled that way.

- **Cloud session**: the environment sets `DATABASE_URL` and has Postgres installed. Start it with `service postgresql start`. If there's no `.env`, run `cp .env.example .env`: the app needs its placeholder values to start.
- **Local**: `docker compose -f docker-compose.postgres.yml up -d`, with `.env` pointing at it.

Then build it and fill it with the seed data. The seed fails on a database that already has it, as in a cloud session that started with the repository, so skip it there:

```bash
npx prisma migrate deploy
npx prisma db seed
```

## 2. Start the app

Run `npm run dev` in the background and wait until `curl -sf http://localhost:3000 >/dev/null` succeeds. Its output shows server errors; read it after each page you open.

## 3. Look at the change

Open the pages the change touches, in a browser tool if you have one, otherwise with a Playwright script (`npx playwright install chromium` first). Take a screenshot of each.

To be signed in, make a session cookie. Sessions are signed tokens, so the `sessionToken` values in `prisma/seedUtils.ts` don't work as cookies. With `user@e2e.com` (a regular user) or `admin@e2e.com` (an admin):

```bash
node --env-file=.env -e '
const { encode } = require("next-auth/jwt"), { Client } = require("pg");
(async () => {
  const db = new Client(process.env.DATABASE_URL);
  await db.connect();
  const { rows: [u] } = await db.query(`select id, name, email, role from "User" where email = $1`, [process.argv[1]]);
  await db.end();
  console.log(await encode({ token: { ...u, sub: u.id }, secret: process.env.NEXTAUTH_SECRET }));
})()' user@e2e.com
```

Set it as the cookie `next-auth.session-token` on `localhost`, and check that `/api/auth/session` returns the user. Check each role the change affects, and signed out.

Emails need Mailpit (`docker-compose.test.yml`); without it, sending one fails. Say so rather than calling that part verified.

## 4. Report

Say what you opened, as whom, and what you saw, with the screenshots. Name anything you couldn't check. Stop the dev server when you're done.
