# Docker Compose

Docker Compose is the default way to run Hiring HQ as a self-hosted product.

## First run

```bash
cp .env.example .env
docker compose up --build -d
docker compose exec app npm run prisma:seed:sample
```

Open [http://localhost:3001](http://localhost:3001) and sign in with the admin credentials from `.env`.

## What the stack includes

- `db`: PostgreSQL 16 with a persistent named volume
- `app`: Next.js web app, runs Prisma deploy on boot, then starts the UI
- `worker`: background cron worker for email delivery, interview expiry, and assistant jobs

## Common commands

```bash
docker compose logs -f app
docker compose logs -f worker
docker compose exec app npm run prisma:migrate
docker compose exec app npm run prisma:seed:sample
docker compose down
docker compose down -v
```

## Notes

- The Compose stack overrides `DATABASE_URL` so the app talks to the `db` container even if your local `.env` uses `localhost`.
- Uploaded files are stored in the `app_data` volume.
- Postgres data is stored in the `postgres_data` volume.
- Keep `OPENAI_API_KEY` in `.env` if you want AI-assisted scoring and interview flows enabled.
