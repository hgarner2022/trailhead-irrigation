# How checks run

Every pull request, and every push to `main`, runs `.github/workflows/ci.yml`. The workflow has no secrets and no `DATABASE_URL`, and it never runs `npm run build` (whose `prebuild` step migrates a real database when one is configured). The unit tests migrate a fresh in-memory Postgres.

| Job | What it runs | Locally |
|---|---|---|
| Types | `npx tsc --noEmit` | the same |
| Lint and design gate | `eslint` and the design gate, then the gate's own tests | `npm run lint`, `npm run test:gate` |
| Unit tests (4 shards) | every `*.test.ts(x)` in jsdom | `npm test` (all) or `npx vitest run --project unit path/to/file.test.ts` |
| Story tests (3 shards) | every story in headless Chromium with axe, inside Playwright's own image (`container:` in the workflow; its tag equals the lockfile's playwright version, `src/test/ci-playwright-image.test.ts` checks it) | `npm run test:stories` (needs `npx playwright install chromium` once) |

Tests run on Mountain time (`America/Denver`, the business's clock): `vitest.config.mts` sets `TZ` before any worker starts, so a laptop and CI agree. A test that needs another zone sets it itself.

## When one fails

1. Run the failing file alone with the command above. If it passes alone and fails in the full run, suspect shared state, a fixed date in the test, or a timeout on a loaded machine.
2. A test that builds data with a fixed "now" and then calls code that reads the real clock will drift red as the calendar moves; give both the same clock.
3. A red result must mean something. Fix the cause; do not rerun until green, and do not loosen an assertion without saying why in the commit.
4. Storybook failures: open the story (`npm run storybook`) and read the axe panel and the play function's error.

Making the checks required for merging is a repository setting (Settings, Branches, branch protection on `main`: require the five check names above), not a file in the repo.

## If a shard is slow

Read the step timings of the job before suspecting a test. On Dec 7 2026 a Story shard took 10 minutes while its `vitest` step took 35 seconds: the time was `playwright install-deps` running apt-get on the runner. The jobs now run in Playwright's image, which has no such step. A test that waits out `asyncUtilTimeout` (10 s in `vitest.setup.ts` and `.storybook/preview.tsx`) shows in `npx vitest run --project storybook --shard=N/3 --reporter=verbose` as a story over 10 000 ms; none does today (the slowest is about 4 s).
