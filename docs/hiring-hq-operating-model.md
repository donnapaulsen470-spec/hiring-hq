## Hiring HQ operating model

This document explains how the public reference app is structured, what the built-in workflow covers, and where teams should customise it for their own hiring process.

## Pipeline stages

The reference app ships with a 17-stage pipeline. Candidates move through it linearly with one branching point after Founder Review.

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

### Review stages

These stages usually benefit from explicit service levels. The default settings use a 24-hour review target and a 48-hour escalation target:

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

- The built-in assistant helps with screening, drafting, reminders, and workflow coordination.
- People stay in control of approvals, rejections, compensation, offers, and final hiring calls.
- The default scoring thresholds are:
  - `>= 60`: approve from `applied`
  - `40-59`: keep in manual review
  - `< 40`: reject
- Reviewers can override assistant recommendations whenever the context is unusual or strategically important.
- After Founder Review, the reviewer selects the next path: Background Verification, Technical Review, or Founder Call 2.

## Modules in the reference app

- Candidate intake with resume upload and public status links
- AI-assisted screening and interview stages
- NDA acceptance and audit assignment
- Scheduling for intro, founder, and technical review calls
- Background verification with structured reference checks
- Email queueing, reminders, and stage-based communication
- Reporting pages for hiring flow and conversion visibility

## Customisation points

- Company name, assistant name, colours, and contact details
- Stage-specific email templates
- Role copy, assignment templates, and public careers content
- Scoring thresholds and rubric weights
- Calendar links, NDA settings, and work-location defaults

## Production operations

- Run validation before every production deploy.
- Keep production deploys on `main` only.
- Use the GitHub Actions `Validate` workflow as the merge gate.
- Run the web app and cron worker as separate processes in production.
- Keep rollback ready through `deploy/rollback.sh` and the generated backup bundle.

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
- Feature branches never go straight to production.
- Assistant behaviour must stay assistive. If authority changes, update code, tests, and docs in the same change.
- Public defaults should be treated as a reference preset. Replace them with your own roles, copy, and operating rules before going live.
