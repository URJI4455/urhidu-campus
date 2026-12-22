# Campus public landing implementation plan

Base: main at 5cf7997. Keep the Vite/vanilla TypeScript shell, Fastify API, PostgreSQL migrations and Render configuration. Public root renders a landing module; existing query-based authentication and signed-in routes remain in the shell. Registration opens the existing form. Reuse the Campus mark and existing account navigation. No theme preference implementation exists in the current checkout, so introduce one shared platform preference used by both the public header and Account preferences.

Store anonymous landing visitors, session visits and button events in PostgreSQL using the existing migration runner. A browser session identifier deduplicates refreshes and tabs; lifetime unique and returning counts are distinct visitor counts. Report only aggregates through the existing permission checked admin analytics area. Keep navigation independent of event delivery. Use existing help content for FAQ answers. Production requires review and authorization; the Render API start command runs migrations before starting.

## Implementation and definitions

- Public `/` uses the landing module. Login and Get Started open the existing sign-in and registration forms via `/?page=signin` and `/?page=register`. Signed-in and verification routes continue through the existing shell.
- The shared theme module stores the light or dark preference in `campus:theme`. The public header and Account → Preferences → Appearance use the same control and state.
- The landing module contains its markup, content, scoped styles and event collection. Its service illustrations are original SVGs.
- The gate photograph is by [Huuniversity](https://commons.wikimedia.org/wiki/File:Haramaya_gate.jpg), licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The bundled WebP versions are resized and compressed.
- The visitor identifier is a random browser identifier persisted in local storage. A visit is a browser session with a 30 minute inactivity window. Tabs share the visit identifier where browser storage is available. Refreshes reuse it; a new visit after inactivity increments the visit count. Clearing storage or changing browsers creates a new identifier.
- Unique visitors are distinct identifiers over the lifetime of retained data. Returning visitors are distinct identifiers with more than one recorded visit. Visits and clicks are separate counts. Each click has its own identifier; retries of the same event do not count twice. The tracked buttons are login, get_started, explore, learn_more and final_get_started.
- Migration `010_landing_analytics.sql` adds visitors, visits and clicks. Events are stored by the existing API in PostgreSQL. The existing Analytics panel displays lifetime totals, button counts and daily visits for the selected period in Africa/Addis_Ababa time. No visitor IDs are returned in reports.
- Analytics failures do not interrupt navigation. Browser identifiers are approximate measures of browsers, not people.

## Changed files

- Web: `src/features/landing/`, `public/landing/`, `src/brand.ts`, `src/theme.ts`, `src/theme.css`, `src/landing-report.ts`, `src/main.ts`, and `src/account-navigation.ts`.
- API: `src/landing-data.ts`, `src/routes/landing.ts`, and `src/server.ts`.
- Database: `database/migrations/010_landing_analytics.sql`.
- Tests: `apps/api/src/landing-data.test.ts`, `tests/e2e/landing.spec.ts`, and the updated authentication and brand browser tests.

## Validation and rollout

Run `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm test:e2e`. The browser tests use mocked API responses. The migration and report queries were also exercised against a local PostgreSQL WASM development database, including reopening its persisted data.

Validation on this branch passed: TypeScript, production build, 61 unit tests and 15 browser tests using Edge. A local PostgreSQL WASM check passed migration reapplication, repeat visit deduplication, click deduplication, trend queries and disk persistence. Live Supabase persistence and real email delivery remain deployment checks.

The Render API startup command applies pending migrations before listening. Review and authorize the branch before merging or deploying. Deploy the API and its migration before or alongside the static frontend. Existing environment variables and custom domains remain unchanged. After deployment, confirm a real anonymous visit and click appear in the authorized admin Analytics panel. No production database or deployment was changed during implementation.
