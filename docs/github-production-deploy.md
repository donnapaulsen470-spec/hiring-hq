## GitHub production deploy

Use this path only if you want GitHub Actions to push the approved `main` commit to a VPS.

Docker Compose is the default self-hosted path for the public repo. This document is the secondary operator path for teams that want GitHub-driven VPS deploys with PM2 and Caddy.

## Recommended release cadence

- Default to one planned deploy per day.
- Use a second deploy window only when there is meaningful reviewed work ready.
- Keep hotfix deploys outside the release windows for urgent production issues only.
- Only deploy a `main` commit after `Validate` has passed for that commit.

## Required repository secrets

- `PROD_SSH_HOST`
- `PROD_SSH_USER`
- `PROD_SSH_PORT`
- `PROD_SSH_KEY`
- `PROD_KNOWN_HOSTS`

## Runtime env that must exist on the VPS

The VPS only needs the web app env file. Make sure the normal app secrets are present before the first deploy from GitHub.

## Create the GitHub Actions SSH key

Generate a dedicated deploy key on a trusted machine:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519_hiring_hq_actions -C "github-actions-hiring-hq"
```

Add the public key to the VPS user that runs deploys:

```bash
ssh-copy-id -i ~/.ssh/id_ed25519_hiring_hq_actions.pub hiringhq@your-server.example.com
```

Capture the known hosts entry:

```bash
ssh-keyscan -H your-server.example.com
```

Set the GitHub secrets:

```bash
gh secret set PROD_SSH_HOST --body "your-server.example.com"
gh secret set PROD_SSH_USER --body "hiringhq"
gh secret set PROD_SSH_PORT --body "22"
gh secret set PROD_SSH_KEY < ~/.ssh/id_ed25519_hiring_hq_actions
ssh-keyscan -H your-server.example.com | gh secret set PROD_KNOWN_HOSTS
```

## First deploy

1. Push the recovery baseline branch to the private repository.
2. Add the repository secrets.
3. Merge the verified branch into `main`.
4. Let the `main` push trigger `Validate`.
5. After `Validate` is green, run `Deploy Production` with `workflow_dispatch`.
6. Leave `ref` empty to deploy the latest `main` commit, or pass an exact ref that still resolves to the latest `origin/main`.
7. Confirm the workflow passes. The deploy healthcheck now validates `http://localhost:3001/` and the `hiring-hq` PM2 process.
8. Confirm `~/backups/deploy/hiring-hq/current.json` now points to the GitHub deployed commit on `main`.

## Recommended GitHub repo settings

- Turn on delete branch after merge.
- Use the `production` GitHub environment for deploy secrets.
- Add required reviewers to the `production` environment if the GitHub plan supports it.
- Protect `main` with required status checks if the GitHub plan supports it.
