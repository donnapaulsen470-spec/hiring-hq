import { Level, Platform } from "@prisma/client";

export const DEFAULT_EMAIL_TEMPLATES = [
  {
    templateKey: "application_received",
    name: "Application Received",
    description: "Thanks for applying",
    subject: "We received your application at {{companyName}}",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>I'm {{aiAssistantName}}, the hiring assistant at {{companyName}}. I'm an autonomous AI agent that manages our hiring process — scheduling, updates, and coordination. I try to be accurate, but I can make mistakes, so if anything looks off, just reply to this email and our team will step in.</p><p>Thank you for applying for {{roleTitle}}. I have received your application and will update you within 24 hours.</p><p>You can track your application status here: <a href='{{publicStatusLink}}'>{{publicStatusLink}}</a></p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName", "roleTitle", "publicStatusLink"],
  },
  {
    templateKey: "public_status_link",
    name: "Public status link resend",
    description: "Resend the candidate's public application status link",
    subject: "Your {{companyName}} application status link",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>Here is your current application status link: <a href='{{publicStatusLink}}'>{{publicStatusLink}}</a></p><p>You can use this link to check what has happened and what comes next.</p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName", "publicStatusLink"],
  },
  {
    templateKey: "rejected_screening",
    name: "Rejected at Initial Review",
    description: "Not moving forward after initial review",
    subject: "Update on your {{companyName}} application",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>Thank you for your interest in {{companyName}}. We are not moving ahead with your profile for this role right now.</p><p>We appreciate your time and effort.</p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName"],
  },
  {
    templateKey: "ai_interview_invite",
    name: "AI Interview Invite",
    description: "Invite to the AI interview",
    subject: "Next step: Complete your AI interview",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>You have advanced to the next step. Please complete your AI interview here: <a href='{{interviewLink}}'>{{interviewLink}}</a>.</p><p>Please complete this within 14 days. If the interview is not completed within this window, the application will be closed automatically.</p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName", "interviewLink"],
  },
  {
    templateKey: "ai_interview_reminder",
    name: "AI Interview Reminder",
    description: "48 hour reminder",
    subject: "Reminder: AI interview pending",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>Your AI interview window is closing soon. Please complete it here: <a href='{{interviewLink}}'>{{interviewLink}}</a>.</p><p>If the interview is not completed in time, the application will be closed automatically.</p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName", "interviewLink"],
  },
  {
    templateKey: "ai_interview_expired",
    name: "AI Interview Expired",
    description: "Auto-rejected after 14 days",
    subject: "AI interview window closed",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>Your AI interview window has closed, so we are unable to continue with this application.</p><p>Thank you for your interest in {{companyName}}. We wish you all the best.</p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName"],
  },
  {
    templateKey: "ai_interview_restart_invite",
    name: "AI Interview Restart Invite",
    description: "Reopened after AI interview expiry — second chance invite",
    subject: "Your {{companyName}} application has been reopened",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>Good news — we are reopening your application for the {{roleTitle}} role. Your previous AI interview window expired, but we would like to give you another opportunity.</p><p>Please complete your AI interview here: <a href='{{interviewLink}}'>{{interviewLink}}</a>.</p><p>This link will be valid for 14 days. If the interview is not completed within this window, the application will be closed automatically.</p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName", "roleTitle", "interviewLink"],
  },
  {
    templateKey: "rejected_interview",
    name: "Rejected post interview",
    description: "Not moving forward after interview",
    subject: "Update on your {{companyName}} application",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>Thank you for completing the interview round. After careful review, we are not progressing to the next stage for this role.</p><p>We appreciate the time you invested and wish you the best.</p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName"],
  },
  {
    templateKey: "zia_call_invite",
    name: "Introduction call invite",
    description: "Schedule introduction call with HR",
    subject: "Schedule your introduction call with HR",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>You are shortlisted for an introduction call with {{ziaName}}. Please book your preferred slot here: <a href='{{callScheduleLink}}'>Schedule Introduction Call</a>.</p><p>The calendar invite will be sent automatically after you select a slot.</p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName", "ziaName", "callScheduleLink"],
  },
  {
    templateKey: "founder_call_invite",
    name: "Founder call scheduling invite",
    description: "Candidate schedules founder call slot",
    subject: "Schedule your founder call with {{companyName}}",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>Your profile has moved to the founder call stage. Please choose your slot here: <a href='{{callScheduleLink}}'>Schedule Founder Call</a>.</p><p>You can select from the available founder slots on the page. The calendar invite will be sent automatically after you select a slot.</p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName", "callScheduleLink"],
  },
  {
    templateKey: "founder_call_2_invite",
    name: "Second founder call scheduling invite",
    description: "Candidate schedules a second founder call slot",
    subject: "Schedule your second founder call with {{companyName}}",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>Your profile has moved to the second founder call stage. Please choose your slot here: <a href='{{callScheduleLink}}'>Schedule Second Founder Call</a>.</p><p>You can select from the available founder slots on the same page. The calendar invite will be sent automatically after you select a slot.</p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName", "callScheduleLink"],
  },
  {
    templateKey: "technical_review_update",
    name: "Technical review call invite",
    description: "Candidate invite to schedule a technical review call with a senior media buyer",
    subject: "Schedule your technical review call at {{companyName}}",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>Your profile has moved to the technical review stage. A senior media buyer from our team will discuss your audit submission with you on a call.</p><p>Please choose a time slot here: <a href='{{callScheduleLink}}'>Schedule Technical Review Call</a>.</p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName", "callScheduleLink"],
  },
  {
    templateKey: "background_verification_request",
    name: "Background verification request",
    description: "Candidate submits reference details and payslips before LOI",
    subject: "{{firstName}}, please complete your background verification",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>You are at the background verification step for the {{roleTitle}} role. Please complete it here: <a href='{{backgroundVerificationLink}}'>{{backgroundVerificationLink}}</a>.</p><p>This should take around 5 to 7 minutes. We will ask you to upload your recent payslips and share 2 professional references.</p><p>We contact the references directly, and their responses are reviewed only internally by {{companyName}}.</p><p>If you face any issue, reply to this email and we will help.</p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName", "roleTitle", "backgroundVerificationLink"],
  },
  {
    templateKey: "background_reference_questionnaire",
    name: "Reference questionnaire request",
    description: "Confidential reference check link sent to the candidate's reference",
    subject: "Quick confidential reference check for {{fullName}}",
    bodyHtml:
      "<p>Hi {{referenceName}},</p><p>{{fullName}} has shared your name as a professional reference for the {{roleTitle}} role at {{companyName}}.</p><p>We would appreciate your help with a short confidential reference check. It should take around 5 to 7 minutes, and your response will be reviewed only internally by {{companyName}}.</p><p>You can submit it here: <a href='{{referenceCheckLink}}'>{{referenceCheckLink}}</a>.</p><p>If possible, please send it by {{referenceDueDate}}.</p><p>Thank you for your time.</p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["referenceName", "fullName", "roleTitle", "referenceCheckLink", "referenceDueDate"],
  },
  {
    templateKey: "background_verification_pending_candidate",
    name: "Background verification pending follow-up",
    description: "Follow-up when references have not responded yet",
    subject: "{{firstName}}, your background verification is waiting on reference responses",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>Your background verification is still pending because one or more references have not replied yet.</p><p>Please follow up with them once so we can move your application forward without delay.</p><p>If you need to replace a reference, reply to this email and we will help.</p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName"],
  },
  {
    templateKey: "nda_audit_invite",
    name: "NDA acceptance invite",
    description: "Secure NDA link before audit access is shared",
    subject: "Please accept your NDA to continue",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>Please review and accept your NDA to continue: <a href='{{ndaLink}}'>Accept NDA</a>.</p><p>Once signed, the HR team will share audit access details separately.</p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName", "ndaLink"],
  },
  {
    templateKey: "audit_assignment_invite",
    name: "Audit assignment invite",
    description: "Audit task details shared after NDA completion",
    subject: "Your audit assignment details from {{companyName}}",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>Your NDA is complete and audit access has been shared by HR.</p><p><strong>Brand:</strong> {{auditBrand}}</p><p><strong>Reference URL:</strong> {{auditBrandUrl}}</p><p><strong>Deadline:</strong> {{auditDeadline}}</p><p>When your audit is ready, submit your work here: <a href='{{auditSubmissionLink}}'>Submit Audit</a></p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName", "auditBrand", "auditBrandUrl", "auditDeadline", "auditSubmissionLink"],
  },
  {
    templateKey: "audit_assignment_meta",
    name: "Audit assignment invite - Meta",
    description: "Meta audit task details shared after NDA completion",
    subject: "Your Meta audit assignment details from {{companyName}}",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>Your NDA is complete and Meta audit access has been shared by HR.</p><p><strong>Brand:</strong> {{auditBrand}}</p><p><strong>Reference URL:</strong> {{auditBrandUrl}}</p><p><strong>Deadline:</strong> {{auditDeadline}}</p><p>Focus on Meta account structure, audience logic, creative testing depth, and scaling judgement.</p><p>When your audit is ready, submit your work here: <a href='{{auditSubmissionLink}}'>Submit Audit</a></p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName", "auditBrand", "auditBrandUrl", "auditDeadline", "auditSubmissionLink"],
  },
  {
    templateKey: "audit_assignment_google",
    name: "Audit assignment invite - Google",
    description: "Google audit task details shared after NDA completion",
    subject: "Your Google audit assignment details from {{companyName}}",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>Your NDA is complete and Google audit access has been shared by HR.</p><p><strong>Brand:</strong> {{auditBrand}}</p><p><strong>Reference URL:</strong> {{auditBrandUrl}}</p><p><strong>Deadline:</strong> {{auditDeadline}}</p><p>Focus on Search, Shopping, Performance Max, feed quality, and budget allocation judgement.</p><p>When your audit is ready, submit your work here: <a href='{{auditSubmissionLink}}'>Submit Audit</a></p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName", "auditBrand", "auditBrandUrl", "auditDeadline", "auditSubmissionLink"],
  },
  {
    templateKey: "rejected_audit",
    name: "Rejected post audit",
    description: "Not moving forward after audit",
    subject: "Update on your audit submission",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>Thank you for submitting the audit. After reviewing your submission, we are not moving forward to the next stage for this role.</p><p>We appreciate the effort you put in and wish you the best.</p><p>Regards,<br/>{{aiAssistantName}} from {{companyName}}</p>",
    variables: ["firstName"],
  },
  {
    templateKey: "offer_letter",
    name: "Letter of intent",
    description: "Letter of intent details",
    subject: "{{fullName}} | {{companyName}} - Letter of Intent",
    bodyHtml:
      "<p>Hi {{firstName}},</p><p>We are pleased to offer you the position of {{designation}} at {{companyName}}.</p><p>Your formal appointment letter, detailing the terms and conditions of your employment, will be provided to you on your first day of joining. This letter will include comprehensive information about your job responsibilities, salary structure, benefits, and other relevant terms.</p><p>Your initial CTC will be {{initialCtcInr}} with a six-month probation period. Upon successful completion of this probation, you will be eligible for a salary increment based on your performance, in accordance with company policy.</p><p>You will be working in {{workLocationModeLabel}} mode from our office located at {{workLocationAddress}}, and your joining date will be {{dateOfJoining}}.</p><p>We are excited to have you join our team and are confident that you will excel in your role.</p><p>Regards,<br/>{{companyName}} Hiring</p>",
    variables: ["firstName", "fullName", "designation", "initialCtcInr", "dateOfJoining", "workLocationModeLabel"],
  },
] as const;

export const DEFAULT_ROLES: Array<{
  title: string;
  platform: Platform;
  level: Level;
  location: string;
  salaryMin: number;
  salaryMax: number;
  description: string;
  requirements: string;
  headcount: number;
  pageIntro?: string;
  kraText?: string;
  requirementsText?: string;
  whyJoinText?: string;
  growthPathText?: string;
  compensationText?: string;
  workModeText?: string;
  auditAssignmentTemplateKey?: string;
}> = [
  {
    title: "Senior Media Buyer - Meta Ads",
    platform: "meta",
    level: "senior",
    location: "Remote/On-site",
    salaryMin: 1000,
    salaryMax: 2000,
    description:
      "Own Meta performance strategy across D2C brands. Drive testing velocity, identify scale pockets, and mentor junior buyers.",
    requirements:
      "4+ years in Meta performance marketing, D2C exposure, strong reporting and communication.",
    headcount: 2,
    pageIntro:
      "The Senior Meta Media Buyer owns Meta Ads performance for a portfolio of D2C brands. This role drives strategy, structure, creative testing, scaling, and efficiency in close partnership with the Brand Lead.",
    kraText:
      "- Own platform performance across ROAS, CAC, MER, and spend efficiency.\n- Lead creative testing with clear hooks, angles, and formats.\n- Build and optimise campaign structures including ABO, CBO, ASC, and retargeting.\n- Drive scaling decisions with strong judgement on push, pullback, and pause.\n- Mentor junior media buyers through QA, feedback, and daily guidance.",
    requirementsText:
      "- 2 to 4 years of hands-on Meta Ads experience.\n- Managed at least 5L per month in ad spend.\n- D2C or ecommerce experience is mandatory.\n- Agency experience is preferred.\n- Strong understanding of funnels, attribution, and creative strategy.\n- Clear communication and client-facing confidence.",
    whyJoinText:
      "- Work on real brands and meaningful monthly spends.\n- Direct mentorship from founders and senior operators.\n- Small, sharp team with visible ownership and no politics.",
    growthPathText:
      "High-performing Senior Media Buyers move into Brand Lead roles. Leadership is built internally.",
    compensationText:
      "Competitive salary with performance-linked incentives based on capability and outcomes.",
    workModeText:
      "Remote or on-site. In-office collaboration is preferred for speed and team learning.",
    auditAssignmentTemplateKey: "audit_assignment_meta",
  },
  {
    title: "Senior Media Buyer - Google Ads",
    platform: "google",
    level: "senior",
    location: "Remote/On-site",
    salaryMin: 1000,
    salaryMax: 2000,
    description:
      "Lead Google and YouTube strategy for growth stage D2C brands. Improve MER and contribution margin with full funnel planning.",
    requirements:
      "4+ years in Google Ads, Performance Max, Shopping, and attribution literacy.",
    headcount: 1,
    pageIntro:
      "The Senior Google Ads Specialist owns Google performance for a portfolio of D2C brands. This role covers Search, Shopping, Performance Max, feed quality, and scale decisions.",
    kraText:
      "- Own Google platform performance across ROAS, CAC, and spend efficiency.\n- Build and optimise Search, Shopping, and PMax campaigns by brand stage.\n- Improve feed health across titles, attributes, and Merchant Center setup.\n- Make scaling decisions on budget allocation and bidding approach.\n- Develop junior specialists through QA and daily guidance.",
    requirementsText:
      "- 2 to 4 years of hands-on Google Ads experience.\n- Managed at least 5L per month in ad spend.\n- D2C or ecommerce experience is mandatory.\n- Agency experience is preferred.\n- Strong command of Search, Shopping, and Performance Max.\n- Strong reporting and communication skills.",
    whyJoinText:
      "- Real budgets and live D2C growth problems from day one.\n- Direct access to founder feedback and strategic context.\n- High-ownership environment where work quality is visible.",
    growthPathText:
      "Top performers in this role move into Brand Lead positions with a clear path over 18 to 24 months.",
    compensationText:
      "Competitive salary based on relevant experience and role fit.",
    workModeText:
      "Remote or on-site. In-office collaboration is preferred for better execution speed.",
    auditAssignmentTemplateKey: "audit_assignment_google",
  },
  {
    title: "Junior Media Buyer - Meta Ads",
    platform: "meta",
    level: "junior",
    location: "Remote/On-site",
    salaryMin: 400,
    salaryMax: 800,
    description:
      "Execute campaign builds, monitor pacing, and support creative testing for Meta-heavy brands.",
    requirements:
      "1-2 years media buying experience or strong internship background in performance marketing.",
    headcount: 3,
    pageIntro:
      "The Junior Meta Media Buyer is the execution engine for Meta Ads across a portfolio of D2C brands. This role works under a Senior Media Buyer and focuses on disciplined daily execution.",
    kraText:
      "- Monitor spend, delivery, rejections, and anomalies every day.\n- Upload and structure creatives with correct naming, targeting, and setup.\n- Prepare reports and flag what is working versus what needs correction.\n- Execute pause and scale actions as directed by senior team members.\n- Build judgement through weekly feedback and learning loops.",
    requirementsText:
      "- 6 months to 2 years of Meta Ads experience, including internships with real work.\n- Basic understanding of D2C and ecommerce metrics.\n- Familiarity with CTR, CPM, CPC, ROAS, ATC, IC, and CVR.\n- Strong attention to detail and reliable execution quality.\n- Comfortable with spreadsheets and basic data handling.",
    whyJoinText:
      "- Learn on live D2C accounts with real budgets.\n- Structured mentorship from senior buyers and founders.\n- Tight team with clear feedback and visible contribution.",
    growthPathText:
      "Strong performers can move from Junior to Senior in 12 to 18 months through consistent execution quality.",
    compensationText:
      "Competitive entry-level salary based on current capability and prior hands-on work.",
    workModeText:
      "Remote or on-site. This is a high-learning execution role that benefits from close team collaboration.",
    auditAssignmentTemplateKey: "audit_assignment_meta",
  },
  {
    title: "Junior Media Buyer - Google Ads",
    platform: "google",
    level: "junior",
    location: "Remote/On-site",
    salaryMin: 400,
    salaryMax: 800,
    description:
      "Support campaign operations for Search, Shopping, and PMAX with daily optimisations and reporting.",
    requirements:
      "1-2 years Google Ads exposure, strong analytical skills, willingness to learn fast.",
    headcount: 2,
    pageIntro:
      "The Junior Google Ads Specialist is the execution engine for Google Ads across a portfolio of D2C brands. This role supports campaign operations under a Senior Google Ads Specialist.",
    kraText:
      "- Monitor spend, delivery, disapprovals, and anomalies every day.\n- Maintain campaigns with bid updates, negatives, and audience exclusions.\n- Pull weekly reports and flag key issues early.\n- Support feed updates, product title optimisation, and Merchant Center hygiene.\n- Learn quickly through coaching and weekly feedback.",
    requirementsText:
      "- 6 months to 2 years of Google Ads experience, including internships with hands-on work.\n- Basic understanding of D2C and ecommerce operating context.\n- Working knowledge of CPC, CTR, ROAS, conversion tracking, and search terms.\n- Familiarity with Search, Shopping, and Performance Max interfaces.\n- Comfortable with spreadsheets and basic data handling.",
    whyJoinText:
      "- Work on real D2C brands and high-accountability operations.\n- Learn directly from senior specialists and founders.\n- Fast growth path through merit and execution quality.",
    growthPathText:
      "High-performing juniors can progress to senior responsibilities within 12 to 18 months.",
    compensationText:
      "Competitive entry-level salary based on hands-on experience and role fit.",
    workModeText:
      "Remote or on-site. The role is execution-focused and requires close coordination with senior operators.",
    auditAssignmentTemplateKey: "audit_assignment_google",
  },
];

export const DEFAULT_SETTINGS: Array<[string, string]> = [
  // ── Company identity ───────────────────────────────
  ["company_name", "Acme Corp"],
  ["company_domain", "example.com"],
  ["company_address", ""],
  ["company_legal_entity", ""],
  ["company_governing_law", ""],
  ["brand_primary_color", "#004AAD"],
  ["brand_light_color", "#E6EFF9"],

  // ── AI assistant persona ───────────────────────────
  ["ai_assistant_name", "Aria"],
  ["ai_assistant_sign_off", "Regards,\nAria from Acme Corp"],

  // ── AI scoring thresholds ──────────────────────────
  ["ai_score_advance_threshold", "60"],
  ["ai_score_review_threshold", "40"],

  // ── AI scoring rubric weights (total must be 100) ──
  ["ai_score_weight_platform_experience", "30"],
  ["ai_score_weight_spend_scale", "25"],
  ["ai_score_weight_agency_brand_quality", "20"],
  ["ai_score_weight_communication", "15"],
  ["ai_score_weight_red_flags", "10"],

  // ── Hiring operations ──────────────────────────────
  ["zia_name", "HR Team"],
  ["zia_calendar_link", ""],
  ["nda_pdf_path", ""],
  ["default_audit_deadline_days", "5"],
  ["sla_review_hours", "24"],
  ["sla_escalation_hours", "48"],
  ["monica_email_account", "hiring@example.com"],
  ["bhanu_alert_email", "admin@example.com"],
  ["hiring_email_cc", ""],

  // ── Careers page ───────────────────────────────────
  ["careers_about_title", "About Us"],
  [
    "careers_about_text",
    "We are a performance marketing team that manages ad spend across Meta, Google, and other platforms for growing brands. We focus on measurable growth outcomes and work in small, high-ownership teams.",
  ],

  // ── NDA config ─────────────────────────────────────
  ["nda_token_expiry_days", "7"],
  ["nda_purpose_text", "The Candidate has been provided access to certain confidential information, including but not limited to client dashboards, campaign data, performance metrics, and related proprietary details, solely for the purpose of completing the second round of the recruitment process, which involves conducting audits as part of a test."],

  // ── Offer / LOI ────────────────────────────────────
  ["offer_work_location_address", ""],
  ["offer_probation_months", "6"],

  // ── Stage-to-email template mapping (approve) ──────
  ["stage_email_approve:ai_interview", "ai_interview_invite"],
  ["stage_email_approve:zia_call", "zia_call_invite"],
  ["stage_email_approve:founder_call_2", "founder_call_2_invite"],
  ["stage_email_approve:technical_review", "technical_review_update"],
  ["stage_email_approve:nda_audit", "nda_audit_invite"],
  ["stage_email_approve:founder_call", "founder_call_invite"],
  ["stage_email_approve:background_verification", "background_verification_request"],
  ["stage_email_approve:offer", "offer_letter"],

  // ── Stage-to-email template mapping (reject) ───────
  ["stage_email_reject:applied", "rejected_screening"],
  ["stage_email_reject:ai_interview", "rejected_screening"],
  ["stage_email_reject:interview_review", "rejected_interview"],
  ["stage_email_reject:zia_call", "rejected_interview"],
  ["stage_email_reject:zia_review", "rejected_interview"],
  ["stage_email_reject:founder_call", "rejected_interview"],
  ["stage_email_reject:founder_call_2", "rejected_interview"],
  ["stage_email_reject:founder_review", "rejected_interview"],
  ["stage_email_reject:technical_review", "rejected_interview"],
  ["stage_email_reject:background_verification", "rejected_interview"],
  ["stage_email_reject:nda_audit", "rejected_audit"],
  ["stage_email_reject:audit_pending", "rejected_audit"],
  ["stage_email_reject:audit_review", "rejected_audit"],
  ["stage_email_reject_default", "rejected_screening"],
];
