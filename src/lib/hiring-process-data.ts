export type HiringPrinciple = {
  title: string;
  body: string;
};

export type HiringFlowStage = {
  title: string;
  summary: string;
};

export type HiringPlaybookStage = {
  title: string;
  summary: string;
  automated: string[];
  manual: string[];
  owner: string;
  supportOwner: string;
  moveForwardWhen: string;
};

export type OwnershipRow = {
  stage: string;
  primaryOwner: string;
  supportOwner: string;
  decisionAuthority: string;
};

export const HIRING_PROCESS_PRINCIPLES: HiringPrinciple[] = [
  {
    title: "Speed with structure",
    body: "We move fast, but every stage must leave enough context for the next person to make a clean judgement.",
  },
  {
    title: "Automation for admin work",
    body: "The system should handle reminders, tracking, nudges, and scheduling support so the team can focus on evaluation.",
  },
  {
    title: "Human judgement for hiring decisions",
    body: "The hiring assistant can recommend next steps under configured thresholds. Reviewers, interviewers, and leadership own overrides, later-stage judgement, and final hiring calls.",
  },
];

export const HIRING_FLOW_STAGES: HiringFlowStage[] = [
  { title: "Apply", summary: "Candidate submits the application and enters the pipeline." },
  { title: "AI Interview", summary: "Shortlisted candidates complete the structured interview." },
  { title: "Introduction Call", summary: "The team checks communication, intent, and basic fit." },
  { title: "NDA + Audit", summary: "Candidate signs NDA, gets context, and completes the audit." },
  { title: "Founder Call", summary: "Leadership checks ownership, fit, and readiness." },
  { title: "Background Verification", summary: "Payslips, references, and employment details are verified." },
  { title: "Letter of Intent", summary: "Selected candidate gets the LOI with joining details." },
];

export const HIRING_PLAYBOOK_STAGES: HiringPlaybookStage[] = [
  {
    title: "Apply",
    summary: "Candidate submits role application and resume. This is the first quality filter, not a formality.",
    automated: [
      "Application capture and profile creation",
      "Role mapping and pipeline entry",
      "Hiring assistant recommendations with threshold-based shortlist, manual-review, or reject routing",
      "Application received confirmation email",
    ],
    manual: [
      "Override for borderline or exceptional profiles",
      "Review of resumes where context is weak or unusual",
      "Screening for role-fit quality before deeper assessment when the recommendation is weak or ambiguous",
    ],
    owner: "Hiring assistant",
    supportOwner: "Reviewer",
    moveForwardWhen: "The hiring assistant recommends a clear next step or a reviewer overrides after manual review.",
  },
  {
    title: "AI Interview → AI Review",
    summary: "Shortlisted candidates receive the AI interview invite. On completion the system moves them to Interview Pending, then AI Review once the review packet is ready.",
    automated: [
      "Interview invite with link (internal assessment or legacy provider)",
      "Reminder and expiry emails with auto-send",
      "Completion tracking with automatic stage transition to Interview Pending",
      "Review packet assembly for the reviewer",
    ],
    manual: [
      "Interpretation of interview quality and transcript",
      "Judgement on communication and thinking",
      "Decision on whether the candidate deserves a live call",
    ],
    owner: "Reviewer",
    supportOwner: "Hiring team",
    moveForwardWhen: "The reviewer approves after reviewing the AI interview transcript and scores.",
  },
  {
    title: "Introduction Call → Introduction Review",
    summary: "Live conversation to check communication quality, intent, logistics, and human fit. Followed by an internal review before progressing.",
    automated: [
      "Call schedule link generation and invite email",
      "Stage tracking for call completion",
      "Automatic progression to Introduction Review on completion",
    ],
    manual: [
      "Live conversation assessment",
      "Availability and intent check",
      "Salary, location, and readiness clarity where relevant",
      "Introduction review note before NDA stage",
    ],
    owner: "HR / interviewer",
    supportOwner: "Reviewer",
    moveForwardWhen: "The candidate clears the human-fit and logistics layer and the reviewer submits the introduction review.",
  },
  {
    title: "NDA → Audit In Progress → Audit Review",
    summary: "The candidate signs the NDA, receives platform-specific audit context, and completes the audit. Three sub-stages track NDA signing, audit work, and quality review separately.",
    automated: [
      "NDA invite email with signing link",
      "NDA status tracking and signed-at timestamp",
      "Platform-specific audit assignment email (Meta, Google, or both)",
      "Audit deadline calculation from settings",
      "Audit progress visibility inside the pipeline",
    ],
    manual: [
      "Audit brand and brand URL assignment",
      "Audit quality review after submission",
      "Evaluation of diagnosis depth and practical thinking",
      "Judgement on whether the work shows real ownership",
    ],
    owner: "Functional reviewer",
    supportOwner: "Reviewer",
    moveForwardWhen: "NDA is signed, audit is submitted, and the review confirms practical thinking.",
  },
  {
    title: "Founder Call → Founder Review",
    summary: "Leadership conversation to assess ownership, maturity, and role readiness. Founder Review decides the next path: standard progression, a technical review, or a second founder call.",
    automated: [
      "Call schedule link generation and invite email",
      "Stage tracking for call completion",
      "Automatic progression to Founder Review on completion",
    ],
    manual: [
      "Final fit conversation with founder",
      "Assessment of judgement and ownership",
      "Decision on next path: Background Verification, Technical Review, or Founder Call 2",
    ],
    owner: "Founder / leadership",
    supportOwner: "HR / reviewer",
    moveForwardWhen: "There is strong confidence in both skill and fit, and the reviewer selects the next path.",
  },
  {
    title: "Technical Review (conditional)",
    summary: "Optional branch from Founder Review for roles requiring deeper technical validation. Leads to Background Verification on completion.",
    automated: [
      "Technical review update email to the candidate",
      "Stage tracking and visibility",
    ],
    manual: [
      "Technical evaluation by a domain specialist",
      "Assessment of depth beyond what the audit and founder call covered",
      "Go or no-go recommendation",
    ],
    owner: "Technical reviewer",
    supportOwner: "Reviewer",
    moveForwardWhen: "The technical reviewer is satisfied and approves progression.",
  },
  {
    title: "Founder Call 2 (conditional)",
    summary: "Optional second founder call when the first conversation left open questions. Leads to Background Verification on completion.",
    automated: [
      "Call schedule link generation and invite email",
      "Stage tracking and visibility",
    ],
    manual: [
      "Follow-up conversation on open areas",
      "Final go or no-go recommendation",
    ],
    owner: "Founder / leadership",
    supportOwner: "HR / reviewer",
    moveForwardWhen: "Open questions are resolved and the founder approves progression.",
  },
  {
    title: "Background Verification",
    summary: "Employment and identity verification before the offer. Candidate submits payslips and references through a verification link.",
    automated: [
      "Verification request email with submission link",
      "Payslip upload and reference questionnaire collection",
      "Follow-up reminder for pending submissions",
      "Verification status tracking and timestamps",
    ],
    manual: [
      "Payslip and reference review",
      "Verification of employment history and details",
      "Approval to proceed to offer",
    ],
    owner: "HR",
    supportOwner: "Reviewer",
    moveForwardWhen: "Payslips are verified, references are checked, and HR approves.",
  },
  {
    title: "Letter of Intent",
    summary: "The selected candidate receives a Letter of Intent with designation, CTC, joining date, and work location details.",
    automated: [
      "LOI email with joining details",
      "Pipeline status update",
    ],
    manual: [
      "Final compensation alignment",
      "Designation, CTC, joining date, and work mode confirmation",
      "Approval to issue the LOI",
      "Joining conversation and final alignment",
    ],
    owner: "Founder / leadership",
    supportOwner: "HR",
    moveForwardWhen: "The candidate accepts and joining is confirmed.",
  },
];

export const SYSTEM_HANDLES: string[] = [
  "Application capture and stage tracking",
  "Hiring assistant recommendations for applied-stage routing",
  "Interview invites, reminders, and expiry handling",
  "Completion tracking and automatic sub-stage transitions",
  "Call schedule link generation for Introduction Call, Founder Call, and Founder Call 2",
  "NDA invite, signing tracking, and audit assignment emails (platform-specific)",
  "Background verification request emails, payslip collection, and reference questionnaires",
  "Auto-send email triggers on stage transitions",
  "Rejection emails mapped by stage group",
  "Public candidate status links",
];

export const TEAM_HANDLES: string[] = [
  "Borderline profile overrides and exception handling",
  "AI interview transcript interpretation and progression calls",
  "Introduction call assessment and review notes",
  "Audit brand assignment and audit quality evaluation",
  "Founder fit check and path selection (standard, technical review, or second call)",
  "Technical review evaluation for specialist roles",
  "Background verification review and payslip validation",
  "Final yes or no decision",
  "LOI details: designation, CTC, joining date, and work mode",
];

export const OWNERSHIP_ROWS: OwnershipRow[] = [
  {
    stage: "Apply",
    primaryOwner: "Hiring assistant",
    supportOwner: "Reviewer",
    decisionAuthority: "Reviewer, with assistant recommendations",
  },
  {
    stage: "AI Interview → AI Review",
    primaryOwner: "Reviewer",
    supportOwner: "Hiring team",
    decisionAuthority: "Reviewer",
  },
  {
    stage: "Introduction Call → Introduction Review",
    primaryOwner: "HR / interviewer",
    supportOwner: "Reviewer",
    decisionAuthority: "HR / reviewer",
  },
  {
    stage: "NDA → Audit → Audit Review",
    primaryOwner: "Functional reviewer",
    supportOwner: "Reviewer",
    decisionAuthority: "Functional reviewer",
  },
  {
    stage: "Founder Call → Founder Review",
    primaryOwner: "Founder / leadership",
    supportOwner: "HR / reviewer",
    decisionAuthority: "Founder / leadership",
  },
  {
    stage: "Technical Review",
    primaryOwner: "Technical reviewer",
    supportOwner: "Reviewer",
    decisionAuthority: "Technical reviewer",
  },
  {
    stage: "Founder Call 2",
    primaryOwner: "Founder / leadership",
    supportOwner: "HR / reviewer",
    decisionAuthority: "Founder / leadership",
  },
  {
    stage: "Background Verification",
    primaryOwner: "HR",
    supportOwner: "Reviewer",
    decisionAuthority: "HR",
  },
  {
    stage: "Letter of Intent",
    primaryOwner: "Founder / leadership",
    supportOwner: "HR",
    decisionAuthority: "Founder / leadership",
  },
];

export const NON_NEGOTIABLES: string[] = [
  "Every stage must leave clear notes for the next person.",
  "If context is weak, the candidate does not move.",
  "Fast movement is good. Blind movement is not.",
  "Automation should remove admin work, not thinking.",
  "If something feels off, escalate. Do not force progression because the system is ready.",
  "Candidate experience matters. Clear communication is part of the process.",
];

export const HIRING_PROCESS_INTRO =
  "This page explains how the reference hiring system works, what the system handles, what the team handles, and how decisions move from one stage to the next.";

export const FOUNDER_OPENING_NOTE =
  "A hiring system should reduce noise, not add it. The goal is to give the team enough signal and enough context to move quickly without turning decisions into guesswork. Automation removes admin work. It does not replace judgement.";

export const DECISION_AUTHORITY_CALLOUT =
  "The hiring assistant can recommend next steps under configured thresholds. Reviewers, interviewers, and leadership own approvals, overrides, later-stage judgement, and final hiring calls. After Founder Review, the reviewer selects the next path: Background Verification, Technical Review, or a second Founder Call.";

export const FOUNDER_CLOSING_NOTE =
  "A hiring process is only useful if it helps the team make better decisions with less noise. If it becomes a checklist with no thinking, it has failed. If it depends on one person remembering everything, it has also failed. Move fast, stay clear, and keep people in charge of the decision.";
