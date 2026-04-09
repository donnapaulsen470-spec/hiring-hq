import { formatDateTimeIST } from "@/lib/utils";

type CandidateConversationMessage = {
  id: string;
  direction: "inbound" | "outbound";
  subject: string;
  occurredAt: Date;
  bodyText: string | null;
  snippet: string | null;
  attachments: Array<{
    id: string;
    filename: string;
    mimeType: string;
    sizeBytes: number | null;
  }>;
};

type CandidateConversationWorkspaceProps = {
  candidateId: string;
  emailThreadId: string | null;
  latestConversationMessage: CandidateConversationMessage | null;
  previousConversationMessages: CandidateConversationMessage[];
  latestDraft: { subject: string; bodyText: string } | null;
  inboxDraftState: {
    status: "idle" | "drafting" | "failed";
    message: string | null;
  };
  sentNow: boolean;
};

function getDraftStateLabel(
  status: CandidateConversationWorkspaceProps["inboxDraftState"]["status"],
) {
  if (status === "drafting") {
    return "Drafting";
  }

  if (status === "failed") {
    return "Needs attention";
  }

  return "Ready";
}

function getPartyLabel(direction: CandidateConversationMessage["direction"]) {
  return direction === "inbound" ? "Candidate" : "Monica";
}

function renderMessagePreview(message: CandidateConversationMessage) {
  return message.bodyText || message.snippet || "No preview";
}

function formatAttachmentSize(sizeBytes: number | null) {
  if (!sizeBytes || sizeBytes <= 0) {
    return "";
  }

  const kb = sizeBytes / 1024;
  if (kb < 1024) {
    return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  }

  const mb = kb / 1024;
  return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
}

export function CandidateConversationWorkspace({
  candidateId,
  emailThreadId,
  latestConversationMessage,
  previousConversationMessages,
  latestDraft,
  inboxDraftState,
  sentNow,
}: CandidateConversationWorkspaceProps) {
  const allConversationMessages = [
    latestConversationMessage,
    ...previousConversationMessages,
  ].filter((message): message is CandidateConversationMessage =>
    Boolean(message),
  );
  const candidateMessages = allConversationMessages.filter(
    (message) => message.direction === "inbound",
  );
  const latestCandidateMessage = candidateMessages[0] ?? null;
  const visibleOlderCandidateMessages = candidateMessages.slice(1, 5);
  const hiddenOlderCandidateMessages = Math.max(
    0,
    candidateMessages.length - 1 - visibleOlderCandidateMessages.length,
  );
  const hasTrackedThread = Boolean(emailThreadId);
  const hasReplyContext =
    hasTrackedThread || allConversationMessages.length > 0;
  const composerLabel = hasReplyContext ? "Reply" : "Outbound message";
  const composerTitle = hasReplyContext
    ? "Editable reply draft"
    : "Editable outbound draft";
  const composerHelpText = hasReplyContext
    ? "Edit the draft below if needed, then send it to the candidate."
    : "Draft a new outbound message to the candidate.";
  const submitLabel = hasReplyContext ? "Send Reply" : "Send Message";
  const successLabel = hasReplyContext
    ? "Reply sent to candidate."
    : "Message sent to candidate.";
  const statusLabel = hasReplyContext
    ? hasTrackedThread
      ? "Linked reply thread"
      : "Conversation status: Reply context available"
    : "Conversation status: No linked conversation yet";
  const previewMessage = latestCandidateMessage ?? latestConversationMessage;
  const previewHeading = latestCandidateMessage
    ? "Latest candidate email"
    : hasReplyContext
      ? "Linked conversation"
      : "No linked conversation yet";
  const previewBadge = latestCandidateMessage
    ? "Candidate"
    : hasReplyContext
      ? "Linked"
      : "Not linked";
  const previewEmptyText = hasReplyContext
    ? "No candidate email is stored in this linked conversation yet."
    : "Once a candidate email is tracked, the latest inbound message will show up here.";
  const defaultSubject = hasReplyContext
    ? "Re: Your application at Hiring HQ"
    : "Your application at Hiring HQ";
  const summaryText = latestCandidateMessage
    ? "Read the latest candidate email, edit the reply, and send it from one place."
    : hasReplyContext
      ? "A reply thread is linked. You can draft and send the next message from here."
      : "No reply thread is linked yet. You can still draft and send a new outbound message from here.";

  return (
    <details className="group rounded-xl border border-[#d7e5f8] bg-white">
      <summary className="flex cursor-pointer list-none flex-wrap items-start justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <div>
          <h3 className="text-sm font-semibold text-[#0f172a]">
            Conversation Workspace
          </h3>
          <p className="mt-1 text-xs text-slate-600">{summaryText}</p>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-right text-xs text-slate-500">{statusLabel}</p>
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#c8d9f3] text-sm text-[#004AAD] transition group-open:rotate-180">
            ▾
          </span>
        </div>
      </summary>

      <div className="border-t border-[#eef3fb] p-4">
        <div className="space-y-4">
          <article className="overflow-hidden rounded-lg border border-[#dbe7f7] bg-[#f8fbff]">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#dbe7f7] px-4 py-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-500">
                  {hasReplyContext ? "Email" : "Conversation"}
                </p>
                <h4 className="mt-1 text-sm font-semibold text-[#0f172a]">
                  {previewHeading}
                </h4>
              </div>
              <span className="rounded-full bg-[#E6EFF9] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#004AAD]">
                {previewBadge}
              </span>
            </div>

            <div className="px-4 py-4">
              {previewMessage ? (
                <div className="space-y-4">
                  <div className="rounded-md border border-[#eef3fb] bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eef3fb] pb-3">
                      <div>
                        <p className="text-xs uppercase tracking-wide text-slate-500">
                          From
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[#0f172a]">
                          {getPartyLabel(previewMessage.direction)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs uppercase tracking-wide text-slate-500">
                          Sent
                        </p>
                        <p className="mt-1 text-sm text-slate-700">
                          {formatDateTimeIST(previewMessage.occurredAt)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3">
                      <p className="text-xs uppercase tracking-wide text-slate-500">
                        Subject
                      </p>
                      <p className="mt-1 text-base font-semibold text-[#0f172a]">
                        {previewMessage.subject}
                      </p>
                    </div>

                    <div className="mt-4 rounded-md bg-[#f8fbff] p-4 text-sm leading-6 text-slate-800">
                      <p className="whitespace-pre-wrap">
                        {renderMessagePreview(previewMessage)}
                      </p>
                    </div>

                    {previewMessage.attachments.length > 0 ? (
                      <div className="rounded-md border border-[#dbe7f7] bg-white p-4">
                        <p className="text-xs uppercase tracking-wide text-slate-500">
                          Attachments
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {previewMessage.attachments.map((attachment) => (
                            <a
                              key={attachment.id}
                              href={`/api/candidates/${candidateId}/email-attachments/${attachment.id}`}
                              className="inline-flex items-center gap-2 rounded-full border border-[#c8d9f3] bg-[#f8fbff] px-3 py-1 text-xs font-medium text-[#004AAD]"
                            >
                              <span>{attachment.filename}</span>
                              {formatAttachmentSize(attachment.sizeBytes) ? (
                                <span className="text-[10px] text-slate-500">
                                  ({formatAttachmentSize(attachment.sizeBytes)})
                                </span>
                              ) : null}
                            </a>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {visibleOlderCandidateMessages.length > 0 ? (
                    <div className="rounded-md border border-[#eef3fb] bg-white p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Earlier candidate emails
                        </p>
                        <span className="rounded-full bg-[#E6EFF9] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#004AAD]">
                          {visibleOlderCandidateMessages.length}
                        </span>
                      </div>
                      <div className="mt-3 divide-y divide-[#eef3fb]">
                        {visibleOlderCandidateMessages.map((message) => (
                          <div
                            key={message.id}
                            className="py-3 first:pt-0 last:pb-0"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-sm font-medium text-[#0f172a]">
                                  {message.subject}
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                  {formatDateTimeIST(message.occurredAt)}
                                </p>
                              </div>
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                                Candidate
                              </span>
                            </div>
                            <p className="mt-2 text-xs leading-5 text-slate-700">
                              {renderMessagePreview(message)}
                            </p>
                          </div>
                        ))}
                      </div>
                      {hiddenOlderCandidateMessages > 0 ? (
                        <p className="mt-3 text-xs text-slate-500">
                          + {hiddenOlderCandidateMessages} older candidate
                          emails not shown here.
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-1">
                  {!hasReplyContext ? (
                    <p className="text-sm font-medium text-[#0f172a]">
                      No linked email conversation yet.
                    </p>
                  ) : null}
                  <p className="text-xs text-slate-500">{previewEmptyText}</p>
                </div>
              )}
            </div>
          </article>

          <form
            action={`/api/candidates/${candidateId}/reply`}
            method="post"
            className="rounded-lg border border-[#eef3fb] bg-white p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-500">
                  {composerLabel}
                </p>
                <h4 className="mt-1 text-sm font-semibold text-[#0f172a]">
                  {composerTitle}
                </h4>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                  inboxDraftState.status === "drafting"
                    ? "bg-[#E6EFF9] text-[#004AAD]"
                    : inboxDraftState.status === "failed"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {getDraftStateLabel(inboxDraftState.status)}
              </span>
            </div>

            {inboxDraftState.message ? (
              <div
                className={`mt-3 rounded-md border px-3 py-2 text-xs ${
                  inboxDraftState.status === "failed"
                    ? "border-amber-200 bg-amber-50 text-amber-800"
                    : "border-blue-200 bg-blue-50 text-blue-700"
                }`}
              >
                {inboxDraftState.message}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500">{composerHelpText}</p>
            )}

            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="text-xs uppercase tracking-wide text-slate-500">
                  Subject
                </span>
                <input
                  type="text"
                  name="subject"
                  defaultValue={latestDraft?.subject ?? defaultSubject}
                  className="mt-1 h-10 w-full rounded-md border border-[#c8d9f3] px-3 text-sm"
                  required
                />
              </label>
              <label className="block">
                <span className="text-xs uppercase tracking-wide text-slate-500">
                  Body
                </span>
                <textarea
                  name="bodyText"
                  defaultValue={
                    latestDraft?.bodyText ??
                    "Hi\n\nThank you for your response.\n\nRegards,\nHiring HQ Hiring Team"
                  }
                  rows={10}
                  className="mt-1 w-full rounded-md border border-[#c8d9f3] px-3 py-2 text-sm"
                  required
                />
              </label>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                className="h-11 rounded-md bg-[#004AAD] px-5 text-sm font-semibold text-white transition hover:bg-[#003b8a]"
                type="submit"
              >
                {submitLabel}
              </button>
            </div>

            {sentNow ? (
              <p className="mt-3 text-xs text-emerald-700">{successLabel}</p>
            ) : null}
          </form>
        </div>
      </div>
    </details>
  );
}
