# Reviewing a PR

ImprovDB is a public site where teachers share Resources and Lesson Plans. A PR fails review when it would:

- **Show someone what they may not see**: a Draft, an Edit Proposal or a private Lesson Plan reaching another user, a signed-out visitor, a crawler, the sitemap or a pre-rendered page. Who may see what is decided in `src/lib/access.ts`; a query or page that skips it is a finding.
- **Let someone change what they may not change.** Every Resource write goes through the Resource lifecycle module (`src/server/resource-lifecycle/`, docs/adr/0002). A procedure that writes Resources around it, or a "fix" back to `adminProcedure`, is a finding.
- **Lose data in production**: a migration in `prisma/schema/migrations/` that drops or rewrites a column or table with data in it and doesn't carry the data over.
- **Break sign-in or leak a secret**: `src/server/auth.ts`, `src/env.js`, anything that sends an env value to the browser or logs it.
- **Cost the site its search traffic**: a changed URL without a redirect, a lost canonical or meta tag, a page that stops being pre-rendered.
- **Weaken the checks**: an edit to `scripts/check.sh`, `.claude/`, `.github/workflows/` or a test that makes it pass without fixing what it found.

Use the words in GLOSSARY.md.

## How to report

- Give the file and line for every finding, and say what goes wrong for whom.
- Don't report what CI already checks: types, lint, formatting, failing tests, the Playwright version, pending migrations.
- At most five nits, and label them as nits.
- If you find nothing that fails review, say so in one line.
