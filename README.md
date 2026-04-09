# Hiring HQ

Self-hosted hiring system for teams that want control over pipeline, candidate communication, and hiring operations.

Hiring HQ manages applications from intake through offer with a structured 17-stage workflow, AI-assisted screening, interview coordination, NDA handling, background verification, and configurable email automation. The repo ships with a sample company preset so you can run the full product first, then replace the branding, stages, templates, roles, and settings with your own.

## Stack

- **Framework**: Next.js 16, React 19, TypeScript (strict)
- **Database**: PostgreSQL via Prisma ORM
- **AI**: Pluggable providers — OpenAI (default), Moonshot/Kimi (fallback)
- **Auth**: JWT (jose + bcryptjs)
- **Styling**: Tailwind CSS 4
- **Deployment**: Docker Compose for self-hosted installs, or PM2 + Caddy on any VPS

## Features

- **17-stage pipeline** — applied, AI interview, human review, intro call, NDA, audit, technical review, founder calls, background verification, offer, hired
- **AI resume scoring** — configurable rubric, weights, and thresholds (via DB settings)
- **Real-time AI interviews** — voice-based candidate assessments
- **Digital NDA signing** — templated NDAs with PDF generation
- **Background verification** — reference questionnaires with automated follow-up
- **Email automation** — templated emails at every stage transition
- **Public candidate status pages** — secure token-based tracking
- **Admin dashboard** — pipeline board, candidate management, settings

## Quick Start

Docker Compose is the default deployment path.

```bash
git clone https://github.com/donnapaulsen470-spec/hiring-hq.git
cd hiring-hq

cp .env.example .env
# Edit .env and set BA_JWT_SECRET plus OPENAI_API_KEY

docker compose up --build -d
docker compose exec app npm run prisma:seed:sample

# Open http://localhost:3001
# Sign in with ADMIN_EMAIL / ADMIN_PASSWORD from .env
```

Detailed first-run steps and common commands are in [docs/docker-compose.md](/Users/donnapaulsen/Projects/hiring-hq/.worktrees/open-source-release/docs/docker-compose.md).

## What Ships

- **17-stage default pipeline** — from application to hired, with structured checkpoints instead of a blank builder
- **Sample company preset** — seeded roles, templates, and copy you can replace after first run
- **AI-assisted workflows** — scoring, interview flows, and draft support that help operators review faster
- **Candidate operations** — scheduling links, public status pages, NDA signing, audit handling, and background verification
- **Admin controls** — stage transitions, email templates, settings, trust thresholds, and audit history

## Local Development

If you want to work outside Docker:

```bash
npm ci
cp .env.example .env
npx prisma migrate deploy
npm run prisma:seed:sample
npm run dev
```

## Configuration

Most settings are configurable from the admin UI or directly in the `appSetting` database table:

| Setting | What it controls |
|---------|-----------------|
| `company_name` | Your company name (shown in emails, NDA, UI) |
| `ai_assistant_name` | Name of the AI hiring assistant |
| `ai_score_advance_threshold` | Score >= this auto-advances candidates (default: 60) |
| `ai_score_review_threshold` | Score >= this flags for manual review (default: 40) |
| `ai_score_weight_*` | Per-category scoring weights (must total 100) |
| `stage_email_approve:*` | Which email template fires when approving at each stage |
| `stage_email_reject:*` | Which email template fires when rejecting at each stage |
| `company_address` | Legal address for NDA documents |
| `offer_work_location_address` | Office address for offer letters |

See `src/lib/default-data.ts` for the full list of configurable settings. The sample company preset is intended as a reference setup, not a production default.

## Environment Variables

See `.env.example` for all available variables. Required:

- `DATABASE_URL` — PostgreSQL connection string
- `BA_JWT_SECRET` or `JWT_SECRET` — signing secret (min 16 chars)
- `OPENAI_API_KEY` — if using OpenAI as AI provider

Optional but recommended:

- `SLACK_WEBHOOK_URL` — pipeline notifications
- `NDA_LINK_SECRET` — secure NDA token signing
- `CALL_LINK_SECRET` — secure call scheduling links
- `ASSISTANT_AGENT_SECRET` — internal secret for assistant-only API routes if you run the assistant worker outside the main app

## Deployment

Docker Compose is the default public deployment path. Use it first unless you already have a preferred VPS process model.

- Docker Compose guide: [docs/docker-compose.md](/Users/donnapaulsen/Projects/hiring-hq/.worktrees/open-source-release/docs/docker-compose.md)
- GitHub Actions to VPS: [docs/github-production-deploy.md](/Users/donnapaulsen/Projects/hiring-hq/.worktrees/open-source-release/docs/github-production-deploy.md)
- Raw PM2 + Caddy assets: `deploy/`

For manual VPS deployment:

```bash
# Build
npm run build

# Start with PM2
pm2 start npm --name hiring-hq -- start

# Start cron worker (background jobs)
ENABLE_CRON=true pm2 start npm --name hiring-hq-cron -- run worker:cron
```

## Project Structure

```
src/
  app/            # Next.js app router pages + API routes
  components/     # React components (shared/, public/, pipeline/)
  lib/            # Core business logic
    ai-scoring.ts       # AI resume evaluation
    stage.ts            # Pipeline stage transitions
    nda.ts              # NDA generation and signing
    email.ts            # Email rendering and sending
    scoring-config.ts   # DB-driven scoring configuration
    settings.ts         # App settings (DB-backed)
    env.ts              # Environment validation (Zod)
    default-data.ts     # Seed data (roles, templates, settings)
prisma/
  schema.prisma   # Database schema (60+ models)
  seed.ts         # Base database seed
  seed-sample-company.ts # Sample company preset
scripts/          # Operational scripts
deploy/           # Deployment configs (Caddy, PM2)
```

## License

MIT
