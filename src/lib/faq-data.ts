export type HiringProcessStep = {
  key: string;
  title: string;
  description: string;
};

export type HiringFaqItem = {
  question: string;
  answer: string;
};

export const HIRING_PROCESS_STEPS: HiringProcessStep[] = [
  {
    key: "apply",
    title: "Apply",
    description: "Fill out the form, upload your resume. Takes about 5 minutes.",
  },
  {
    key: "ai_interview",
    title: "AI Interview",
    description: "If shortlisted, you get a link to an AI interview. Answer at your own pace.",
  },
  {
    key: "introduction_call",
    title: "Introduction Call",
    description: "A quick call with our team. We want to understand you, not grill you.",
  },
  {
    key: "audit",
    title: "Audit",
    description: "You sign an NDA, we share a real account. Show us how you think.",
  },
  {
    key: "founder_call",
    title: "Leadership Call",
    description: "A conversation with the decision-makers for the role. This is where both sides check fit, ownership, and readiness.",
  },
  {
    key: "background_verification",
    title: "Background Check",
    description: "Share payslips and two references. Standard stuff, nothing unusual.",
  },
  {
    key: "offer",
    title: "Letter of Intent",
    description: "If everything checks out, you get an LOI with compensation and joining details.",
  },
];

export const HIRING_FAQS: HiringFaqItem[] = [
  {
    question: "How long does the hiring process take?",
    answer: "We aim for 14 days, start to finish. It can go faster if you're responsive at each step.",
  },
  {
    question: "What does the audit involve?",
    answer: "We share a real account with you (after NDA). You review it, diagnose what's going wrong, and tell us what you'd do differently. We're looking at how you think, not whether you get the 'right' answer.",
  },
  {
    question: "Is this remote or in-office?",
    answer: "That depends on the role. Check the specific listing for work mode, location, and any in-person expectations.",
  },
  {
    question: "How is salary decided?",
    answer: "Based on your experience, the role level, and how the interviews go. The salary range is listed on each role page so there are no surprises.",
  },
  {
    question: "Can I apply for more than one role?",
    answer: "Yes. Apply to the one that fits best. If we think you're a better match for something else, we'll bring it up.",
  },
];
