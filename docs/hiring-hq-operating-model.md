## Hiring HQ operating model

This document defines who does what, which agents run in the same session, and how production deploys work.

Detailed team SOPs live in [docs/team/README.md](./team/README.md).

## Pipeline stages

The full pipeline has 17 stages. Candidates move through them linearly with one branching point after Founder Review.

### Linear path

```
applied → ai_interview → interview_pending → interview_review →
zia_call → zia_review → nda_audit → audit_pending → audit_review →
founder_call → founder_review → background_verification → offer → hired
```

### Branching after Founder Review

From `founder_review`, the reviewer selects one of three paths:

- **background_verification** — standard progression
- **technical_review** — for roles requiring deeper technical validation; leads to background_verification
- **founder_call_2** — second founder call when open questions remain; leads to background_verification

### Review stages (SLA-tracked)

These stages have review SLAs (default 24h, escalation at 48h):

`interview_review`, `zia_review`, `audit_review`, `founder_review`, `technical_review`, `background_verification`

### Stage labels

| Code | Display label |
|------|--------------|
| applied | Applied |
| ai_interview | AI Interview |
| interview_pending | Interview Pending |
| interview_review | AI Review |
| zia_call | Introduction Call |
| zia_review | Introduction Review |
| nda_audit | NDA |
| audit_pending | Audit In Progress |
| audit_review | Audit Review |
| founder_call | Founder Call |
| founder_review | Founder Review |
| technical_review | Technical Review |
| founder_call_2 | Founder Call 2 |
| background_verification | Background Verification |
| offer | Letter of Intent |
| hired | Hired |
| rejected | Rejected |

## Decision authority

- Monica is authorised to make first-pass applied-stage decisions.
- Current threshold model:
  - `>= 60`: approve from `applied`
  - `40-59`: keep in manual review
  - `< 40`: reject
- Reviewers can override Monica when context is weak, unusual, or strategically important.
- Reviewers, interviewers, and leadership own later-stage judgement and final hiring calls.
- After Founder Review, the reviewer selects the next path: Background Verification, Technical Review, or Founder Call 2.

## Team structure

- Donna: parent orchestrator for the session. She decides which specialist agents to spawn and keeps the workstream coherent.
- Asha: analytics specialist. Use her for analytics pages, metric definitions, funnel logic, reporting questions, and analytics UI changes.
- Ravi: backend, database, and integrations engineer. Use him for app logic across pipeline, templates, roles, settings, background jobs, Prisma, and external integrations.
- Kiran: reviewer and release captain. He reviews the final diff, checks risk, and is the only agent that should move work towards `main`.
- Sentinel: deploy and VPS guard. He watches the production workflow, validates health, checks PM2, and confirms rollback readiness.
- Monica stays inside the product as hiring logic. She is not part of the engineering build team.

## Same-session model

- These agents run under the same parent session through Donna.
- Not every agent runs on every task.
- Donna spawns only the agents needed for the work in front of us.

### Example: analytics work

If the task is analytics:

1. Donna scopes the request and pulls current context.
2. Asha handles the analytics implementation.
3. Kiran reviews the change once Asha is done.
4. Sentinel only gets involved if the change merges to `main` and reaches production.

That means the answer to "which agent gets deployed for analytics?" is Asha first, then Kiran for review, then Sentinel after merge if production is involved.

## Deployment process

1. Work starts in the parent session with Donna.
2. Donna spawns the relevant specialist agent for the task.
3. The change lands on a working branch. It does not go to production directly.
4. Kiran reviews the diff and the validation workflow must pass.
5. The branch is merged into GitHub `main`.
6. GitHub Actions runs `Validate` on that `main` push.
7. Sentinel runs `Deploy Production` manually from GitHub `main` during the release window, or for a hotfix.
8. Sentinel verifies:
   - `https://localhost:3001`
   - `http://127.0.0.1:3001/api/health`
   - `hiring-hq` PM2 process
   - `~/backups/deploy/monica-hire/current.json`
9. If production fails, rollback uses `deploy/rollback.sh` or the latest backup bundle.

## Automated email triggers

The system auto-sends emails on stage transitions (60s default delay, some immediate):

- **Applied**: application received confirmation
- **AI Interview**: invite with interview link, reminder, expiry notice
- **Introduction Call**: call schedule invite
- **NDA**: NDA signing invite with link
- **Audit**: platform-specific audit assignment (Meta, Google, or both), with per-role template overrides
- **Founder Call / Founder Call 2**: call schedule invite
- **Technical Review**: update email to candidate
- **Background Verification**: verification request with submission link, follow-up reminder, reference questionnaire
- **Offer**: Letter of Intent email

Rejection emails are mapped by stage group:
- `applied`, `ai_interview` → screening rejection
- Interview through founder stages → interview rejection
- NDA/audit stages → audit rejection

## Non-negotiables

- Production deploys are main-only.
- Default production cadence is one planned deploy per day, with an optional second release window for meaningful work.
- Feature branches never go straight to production.
- Cron and Monica automation stay explicit. If authority changes, update both code and docs in the same change.
