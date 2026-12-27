# CreaseVision

CreaseVision makes NHL goalie data easy to explore, compare, and understand.

## Repository layout

```text
apps/
  web/        Next.js frontend
  api/        Spring Boot API and PostgreSQL integration
docs/         Architecture and product documentation
```

Database schema migrations live in `apps/api/src/main/resources/db/migration/` and are applied by Flyway on API startup.

## Local development

Start PostgreSQL and the API with Docker:

```bash
docker compose up --build
```

Then start the web app in another terminal:

```bash
cd apps/web
npm install
npm run dev
```

The frontend expects `NEXT_PUBLIC_API_URL` to point to the API, for example `http://localhost:8080` during local development.

## Production Analyst rate limit

The public Analyst endpoint calls Anthropic and must be protected by Vercel's Firewall. After deploying the branch that contains this configuration, open the Vercel project, then **Firewall → Configure → New Rule** and create a rate-limit rule with:

- Condition: `@vercel/firewall`
- Rate limit ID: `analyst-chat`
- Counting key: IP
- Strategy: Fixed window, **5 requests per minute**
- Action: 429 (Rate Limit)

Then create a second rule the same way, a 10-minute cap so one visitor can't keep spending all day (10 minutes, 600 seconds, is the longest window the plan allows):

- Condition: `@vercel/firewall`
- Rate limit ID: `analyst-10min`
- Counting key: IP
- Strategy: Fixed window, **6 requests per 600 seconds**
- Action: 429 (Rate Limit)

Save both rules, select **Review Changes**, and publish them. The route fails closed with a 503 response if Vercel cannot perform either check or either rule is missing, so an absent or unavailable rule cannot result in an unprotected Anthropic request. Create the `analyst-10min` rule before deploying code that checks it, or the Analyst will be unavailable until it exists. The endpoint also accepts only a small, validated request body and limits conversation history to control prompt cost.

## Web tests

The website's tests use Vitest and Testing Library:

```bash
cd apps/web
npm test
```

## API tests

The API uses JUnit 5, Mockito, and an in-memory H2 database for tests. The test configuration never connects to Supabase or calls the NHL API.

```bash
cd apps/api
./mvnw test
```

NHL refreshes run nightly at 1:00 AM Pacific Standard Time (2:00 AM during daylight-saving time) through the GitHub Actions trigger below. Startup refreshes are disabled by default so a hosted API waking from idle does not call the NHL API; they can be enabled deliberately with `NHL_REFRESH_ON_STARTUP=true`. A refresh is guarded so startup, the in-process scheduler, and an external trigger cannot run imports concurrently.

## Production nightly refresh

The repository workflow [`.github/workflows/nightly-goalie-refresh.yml`](.github/workflows/nightly-goalie-refresh.yml) wakes Render and invokes the protected refresh endpoint once daily at 09:00 UTC. This is 1:00 AM in Pacific Standard Time and 2:00 AM during daylight-saving time. It deliberately refreshes whenever the scheduled job starts, so a delayed GitHub Actions job cannot silently skip the import.

Configure these values without committing their contents:

- Render environment variable: `NHL_REFRESH_SECRET` — a long random secret used by the API.
- GitHub Actions secret: `NHL_REFRESH_SECRET` — the same value sent in the `X-Refresh-Secret` header.
- GitHub Actions secret: `RENDER_REFRESH_URL` — the deployed API base URL, for example `https://creasevision-api.onrender.com`.

`POST /api/internal/refresh` and `GET /api/internal/refresh/latest` both require that header. The latest endpoint reports the last refresh's timestamps, season, records written, status, and error detail, so a maintainer can diagnose a failed run without exposing the endpoint publicly.

### Starting a new season

The season comes from one setting, the Render environment variable `NHL_SEASON` (an NHL season ID such as `20272028`; it defaults to `20262027`). The API imports and serves that season, and the web app reads it from `GET /api/season` for its labels. To start a new season, change it on Render; the site's labels follow within the hour.

To run a deliberate one-off season import locally, pass the NHL season ID when starting the API. This command is disabled unless the property is supplied:

```bash
cd apps/api
./mvnw spring-boot:run -Dspring-boot.run.arguments="--nhl.import-season=20232024"
```

For a resumable historical backfill, pass a comma-separated set of NHL season IDs. Each season receives its own import-run audit record; a failed season does not prevent the remaining requested seasons from running.

```bash
cd apps/api
./mvnw spring-boot:run -Dspring-boot.run.arguments="--nhl.import-seasons=20232024,20242025"
```

To validate a single NHL game boxscore before a broader game-log import:

```bash
cd apps/api
./mvnw spring-boot:run -Dspring-boot.run.arguments="--nhl.import-game-id=2025020001"
```

To import every finished regular-season game of a season, with its shots, run this against a local database. Expected-goals training (see [model/README.md](model/README.md)) uses 2023-24 through 2025-26, one season per run. It resumes where it stopped, skipping games already imported:

```bash
cd apps/api
./mvnw spring-boot:run -Dspring-boot.run.arguments="--nhl.import-game-season=20232024"
```

Historical imports use NHL regular-season goalie/team-split rows. Each row is upserted as one goalie-team stint, so traded goalies retain a separate statistical line for every team.
