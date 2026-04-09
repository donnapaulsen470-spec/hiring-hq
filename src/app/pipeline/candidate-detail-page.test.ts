import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const candidateDetailPagePath = path.join(
  process.cwd(),
  "src/app/pipeline/[id]/page.tsx",
);

test("candidate detail page shows audit access email in the NDA status card", () => {
  const source = readFileSync(candidateDetailPagePath, "utf8");

  assert.match(source, /Audit Access Email/);
  assert.match(source, /mailto:/);
  assert.match(source, /Not captured/);
  assert.match(source, /getNdaAuditAccessEmail/);
});

test("candidate detail page requires an introduction review checklist and note before NDA", () => {
  const source = readFileSync(candidateDetailPagePath, "utf8");

  assert.match(source, /Introduction Call checklist/);
  assert.match(source, /ziaReviewChecklistCommunication/);
  assert.match(source, /ziaReviewChecklistRecommendation/);
  assert.match(source, /ziaReviewNote/);
  assert.match(
    source,
    /Complete Introduction Call checklist to approve candidate/,
  );
});

test("candidate detail page prioritises completed intro calls and shows the saved review note", () => {
  const source = readFileSync(candidateDetailPagePath, "utf8");

  assert.match(
    source,
    /candidate\.ziaCallScheduledAt \|\| candidate\.ziaCallCompletedAt/,
  );
  assert.match(source, /candidate\.ziaCallCompletedAt \?/);
  assert.match(source, /Review Note/);
  assert.match(source, /candidate\.ziaFeedback/);
});

test("candidate detail page moves notes under profile and renders them as one thread", () => {
  const source = readFileSync(candidateDetailPagePath, "utf8");
  const profileHeadingIndex = source.search(/Profile\s*<\/h2>/);
  const notesHeadingIndex = source.search(/>\s*Notes\s*<\/h3>/);
  const introHeadingIndex = source.search(
    />\s*Introduction Call Details\s*<\/h3>/,
  );
  const monicaHeadingIndex = source.indexOf("Monica&apos;s Candidate Review");

  assert.match(source, /buildCandidateNotes/);
  assert.match(
    source,
    /Latest review notes and stage context stay in one feed\./,
  );
  assert.match(source, /visibleNotes\.threadItems/);
  assert.match(source, /<NoteThread/);
  assert.doesNotMatch(source, /visibleNotes\.noteCards/);
  assert.doesNotMatch(source, /visibleNotes\.activityNotes/);
  assert.doesNotMatch(source, />\s*Stage notes\s*</);
  assert.ok(profileHeadingIndex < notesHeadingIndex);
  assert.ok(notesHeadingIndex < introHeadingIndex);
  assert.ok(notesHeadingIndex < monicaHeadingIndex);
});

test("candidate detail page keeps the profile visible and removes inline profile editing", () => {
  const source = readFileSync(candidateDetailPagePath, "utf8");

  assert.match(source, /<h2[^>]*>\s*Profile\s*<\/h2>/);
  assert.doesNotMatch(source, /EditableProfile/);
  assert.match(source, /<DropdownSection\s+title="Stage Timeline"/);
  assert.match(source, /<DropdownSection\s+title="Delivery Timeline"/);
});

test("candidate detail page surfaces the resume link in the header actions", () => {
  const source = readFileSync(candidateDetailPagePath, "utf8");

  assert.match(
    source,
    /href=\{`\/api\/candidates\/\$\{candidate\.id\}\/resume`\}/,
  );
  assert.match(source, /View Resume/);
  assert.match(source, /Back to pipeline/);
  assert.doesNotMatch(
    source,
    /<div className="mt-5 flex flex-wrap gap-2">[\s\S]*View Resume[\s\S]*<\/div>/,
  );
});

test("candidate detail page wires the restart action for AI interview expiry rejections", () => {
  const source = readFileSync(candidateDetailPagePath, "utf8");

  assert.match(source, /canRestartAiInterviewExpiryCandidate/);
  assert.match(source, /restartActionUrl=\{restartActionUrl\}/);
  assert.match(source, /\/api\/candidates\/\$\{candidate\.id\}\/restart/);
});

test("candidate detail page places stage-specific cards under profile and keeps communication dropdowns lower on the page", () => {
  const source = readFileSync(candidateDetailPagePath, "utf8");
  const profileHeading = /Profile\s*<\/h2>/;
  const introHeading = />\s*Introduction Call Details\s*<\/h3>/;
  const founderHeading = />\s*Founder Call Details\s*<\/h3>/;
  const founder2Heading = />\s*Second Founder Call Details\s*<\/h3>/;
  const ndaHeading = />\s*NDA Status\s*<\/h3>/;
  const backgroundHeading = />\s*Background Verification\s*<\/h3>/;
  const loiHeading = />\s*Letter of Intent\s*<\/h3>/;

  assert.ok(source.search(profileHeading) < source.search(introHeading));
  assert.ok(source.search(introHeading) < source.search(founderHeading));
  assert.ok(source.search(founderHeading) < source.search(founder2Heading));
  assert.ok(source.search(founder2Heading) < source.search(ndaHeading));
  assert.ok(source.search(ndaHeading) < source.search(backgroundHeading));
  assert.ok(source.search(backgroundHeading) < source.search(loiHeading));
  assert.ok(
    source.indexOf("Public status link") <
      source.indexOf("<CandidateConversationWorkspace"),
  );
  assert.ok(
    source.indexOf("<CandidateConversationWorkspace") <
      source.indexOf('title="Stage Timeline"'),
  );
  assert.ok(
    source.indexOf('title="Stage Timeline"') <
      source.indexOf('title="Delivery Timeline"'),
  );
  assert.match(source, /CandidateConversationWorkspace/);
});

test("candidate detail page lowers the public status utility below the main profile and notes workflow", () => {
  const source = readFileSync(candidateDetailPagePath, "utf8");
  const publicStatusSection = source.search(/>\s*Public status link\s*<\/h3>/);

  assert.ok(source.search(/<CandidateDetailActionPanel/) < publicStatusSection);
  assert.ok(source.search(/Profile\s*<\/h2>/) < publicStatusSection);
  assert.ok(source.search(/>\s*NDA Status\s*<\/h3>/) < publicStatusSection);
  assert.ok(
    publicStatusSection < source.indexOf("<CandidateConversationWorkspace"),
  );
});

test("candidate detail page renders compact timeline and delivery lists inside dropdown sections", () => {
  const source = readFileSync(candidateDetailPagePath, "utf8");

  assert.match(source, /candidate\.stageHistory\.map\(\(event\)/);
  assert.match(source, /candidate\.emailLogs\.map\(\(item\)/);
  assert.match(source, /<DropdownSection\s+title="Stage Timeline"/);
  assert.match(source, /<DropdownSection\s+title="Delivery Timeline"/);
  assert.doesNotMatch(source, /InlineCollapse/);
});

test("candidate detail page adds recruiter operating context to the header", () => {
  const source = readFileSync(candidateDetailPagePath, "utf8");

  assert.match(source, /label="Current stage"/);
  assert.match(source, /label="Source"/);
  assert.match(source, /label="Last activity"/);
  assert.match(source, /label="In stage"/);
  assert.match(source, /getLatestCandidateActivity/);
});

test("candidate detail page treats the conversation workspace as the primary communication area and keeps the email log as audit history", () => {
  const source = readFileSync(candidateDetailPagePath, "utf8");

  assert.match(source, /Delivery Timeline/);
  assert.match(
    source,
    /System-sent emails and template delivery status stay here for audit/,
  );
  assert.ok(
    source.indexOf("<CandidateConversationWorkspace") <
      source.indexOf('title="Delivery Timeline"'),
  );
});

test("candidate detail page exposes a copy action for scheduling links", () => {
  const source = readFileSync(candidateDetailPagePath, "utf8");

  assert.match(source, /CopyLinkButton/);
  assert.match(source, /value=\{callScheduleLink\}/);
});

test("candidate detail page treats interview pending as part of the recruiter AI review flow", () => {
  const source = readFileSync(candidateDetailPagePath, "utf8");

  assert.match(source, /candidate\.stage === "interview_pending"/);
  assert.match(source, /Complete AI Review checklist to approve candidate/);
  assert.doesNotMatch(source, /Open AI review packet/);
  assert.doesNotMatch(source, /\/assessments\/attempts\//);
});

test("candidate detail page renders structured reference responses inside background verification", () => {
  const source = readFileSync(candidateDetailPagePath, "utf8");

  assert.match(source, /Respondent Role/);
  assert.match(source, /Worked Together/);
  assert.match(source, /Direct Manager/);
  assert.match(source, /Would Rehire/);
  assert.match(source, /Strengths/);
  assert.match(source, /Improvement Areas/);
  assert.match(source, /Concerns/);
  assert.match(source, /reference\.reliabilityRating/);
  assert.match(source, /reference\.ownershipRating/);
  assert.match(source, /reference\.communicationRating/);
  assert.match(source, /reference\.professionalismRating/);
  assert.match(source, /reference\.roleFitRating/);
  assert.match(source, /reference\.rehireDecision/);
});

test("candidate detail page derives manual stage options from the shared helper and requires explicit founder branch selection", () => {
  const source = readFileSync(candidateDetailPagePath, "utf8");

  assert.match(source, /getManualStageOptions/);
  assert.match(source, /const stageOptions = getManualStageOptions\(/);
  assert.match(source, /candidate\.stage !== "ai_interview"/);
  assert.match(source, /defaultValue=""/);
  assert.match(source, /<option value="">Select next step<\/option>/);
});
