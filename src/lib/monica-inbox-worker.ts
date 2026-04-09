import { z } from "zod";

import { callDefaultWithFallback, extractJsonFromResponse, getDefaultProvider } from "@/lib/ai-provider";
import type { ChatMessage } from "@/lib/ai-provider";
import { STAGE_LABELS } from "@/lib/constants";
import { buildMonicaInboxPrompt, claimNextMonicaInboxJob, completeMonicaInboxJob, failMonicaInboxJob } from "@/lib/monica-inbox";
import { logJobEvent } from "@/lib/monica-job-events";
import { formatMemoriesForPrompt, getMemoriesForPrompt } from "@/lib/monica-memory";
import { getRoleTitle } from "@/lib/monica-review";

const draftSchema = z.object({ subject: z.string().min(1), bodyText: z.string().min(1) });

type ThreadMessage = {
  direction: string;
  fromEmail: string;
  subject: string | null;
  bodyText: string | null;
  occurredAt: string;
};

type ExistingDraft = {
  subject: string;
  bodyText: string;
};

export function buildDraftMessages(input: {
  prompt: string;
  thread: ThreadMessage[];
  existingDraft?: ExistingDraft | null;
}): ChatMessage[] {
  let userContent: string;

  if (input.thread.length === 0) {
    userContent = "No prior messages.";
  } else {
    userContent = input.thread
      .map((msg) => {
        const lines: string[] = [];
        lines.push(`[${msg.occurredAt}] ${msg.direction} from ${msg.fromEmail}`);
        if (msg.subject) lines.push(`Subject: ${msg.subject}`);
        if (msg.bodyText) lines.push(msg.bodyText.trim());
        return lines.join("\n");
      })
      .join("\n\n---\n\n");
  }

  if (input.existingDraft) {
    userContent += `\n\nExisting draft:\nSubject: ${input.existingDraft.subject}\n${input.existingDraft.bodyText}`;
  }

  userContent += "\n\nDraft a reply as JSON.";

  return [
    { role: "system", content: input.prompt },
    { role: "user", content: userContent },
  ];
}

type ProcessResult = { claimed: number; completed: number; failed: number };

type InnerResult = "completed" | "failed" | "empty";

async function processSingleJob(): Promise<InnerResult> {
  const job = await claimNextMonicaInboxJob();
  if (!job) return "empty";

  const jobId = job.id;
  const candidate = job.candidate;

  await logJobEvent({ jobType: "inbox", jobId, event: "claimed" });

  try {
    const candidateId = candidate.id;
    const roleTitle = getRoleTitle({
      roleTitle: candidate.role?.title,
      level: candidate.level,
      platform: candidate.platform,
    });
    const stageLabel = STAGE_LABELS[candidate.stage] ?? candidate.stage;

    const memoryRows = await getMemoriesForPrompt(candidateId);
    const memories = formatMemoriesForPrompt(memoryRows);

    const toneRows = memoryRows.filter((m) => m.type === "tone_aggregate" || m.type === "tone_feedback");
    const toneGuidance =
      toneRows.length > 0
        ? toneRows
            .slice(0, 5)
            .map((m) => `- ${m.content}`)
            .join("\n")
        : null;

    const prompt = buildMonicaInboxPrompt({
      candidateName: `${candidate.firstName} ${candidate.lastName}`.trim(),
      stageLabel,
      roleTitle,
      memories: memories || undefined,
      toneGuidance,
    });

    const thread = candidate.emailMessages
      .slice()
      .reverse()
      .map((msg) => ({
        direction: msg.direction,
        fromEmail: msg.fromEmail,
        subject: msg.subject,
        bodyText: msg.bodyText,
        occurredAt: msg.occurredAt.toISOString(),
      }));

    const latestDraft = candidate.replyDrafts[0] ?? null;
    const existingDraft = latestDraft
      ? { subject: latestDraft.subject, bodyText: latestDraft.bodyText }
      : null;

    const messages = buildDraftMessages({ prompt, thread, existingDraft });

    const draftModel = process.env.MOONSHOT_DRAFT_MODEL ?? "moonshot-v1-32k";
    const provider = getDefaultProvider();
    const raw = await callDefaultWithFallback(messages, {
      model: draftModel,
      temperature: 0.4,
    });

    const json = extractJsonFromResponse(raw);
    const parsed = draftSchema.parse(JSON.parse(json));

    await completeMonicaInboxJob(jobId, {
      subject: parsed.subject,
      bodyText: parsed.bodyText,
      provider,
    });

    return "completed";
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    await failMonicaInboxJob(jobId, { errorMessage });
    await logJobEvent({ jobType: "inbox", jobId, event: "failed", metadata: { errorMessage } });
    return "failed";
  }
}

export async function processMonicaInboxJobs(input?: { limit?: number }): Promise<ProcessResult> {
  const limit = input?.limit ?? 3;
  let claimed = 0;
  let completed = 0;
  let failed = 0;

  for (let i = 0; i < limit; i++) {
    const result = await processSingleJob();
    if (result === "empty") break;
    claimed++;
    if (result === "completed") completed++;
    else failed++;
  }

  return { claimed, completed, failed };
}
