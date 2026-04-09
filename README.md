# Hiring HQ

An opinionated, AI-native hiring pipeline for small teams. Manages candidates from application through offer with AI-assisted screening, structured interviews, NDA workflows, background verification, and configurable multi-stage pipelines.

## Stack

- **Framework**: Next.js 16, React 19, TypeScript (strict)
- **Database**: PostgreSQL via Prisma ORM
- **AI**: Pluggable providers — OpenAI (default), Moonshot/Kimi (fallback)
- **Auth**: JWT (jose + bcryptjs)
- **Styling**: Tailwind CSS 4
- **Deployment**: PM2 + Caddy on any VPS (not serverless)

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

```bash
# 1. Clone and install
git clone https://github.com/niceBhaworsenice/hiring-hq.git
cd hiring-hq
npm install

# 2. Configure
cp .env.example .env
# Edit .env — at minimum set DATABASE_URL, BA_JWT_SECRET, OPENAI_API_KEY

# 3. Database
npx prisma migrate deploy
npx prisma db seed

# 4. Run
npm run dev
# Open http://localhost:3001
# Login with ADMIN_EMAIL / ADMIN_PASSWORD from your .env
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

See `src/lib/default-data.ts` for the full list of configurable settings.

## Environment Variables

See `.env.example` for all available variables. Required:

- `DATABASE_URL` — PostgreSQL connection string
- `BA_JWT_SECRET` or `JWT_SECRET` — signing secret (min 16 chars)
- `OPENAI_API_KEY` — if using OpenAI as AI provider

Optional but recommended:

- `SLACK_WEBHOOK_URL` — pipeline notifications
- `NDA_LINK_SECRET` — secure NDA token signing
- `CALL_LINK_SECRET` — secure call scheduling links

## Deployment

Hiring HQ is designed for VPS deployment with PM2:

```bash
# Build
npm run build

# Start with PM2
pm2 start npm --name hiring-hq -- start

# Start cron worker (background jobs)
ENABLE_CRON=true pm2 start npm --name hiring-hq-cron -- run worker:cron
```

See `deploy/` for Caddy reverse proxy configs and deployment scripts.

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
  seed.ts         # Database seeding
scripts/          # Operational scripts
deploy/           # Deployment configs (Caddy, PM2)
```

## License

MIT
