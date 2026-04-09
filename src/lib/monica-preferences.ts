import { callKimi } from "@/lib/ai-provider";
import { writeMemory } from "@/lib/monica-memory";

export function shouldExtractPreferences(emailBody: string): boolean {
  return emailBody.trim().length > 100;
}

export interface PreferenceEntry {
  key: string;
  value: string;
}

export function parsePreferenceResponse(response: string): PreferenceEntry[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(response);
  } catch {
    return [];
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return [];
  }

  const result: PreferenceEntry[] = [];
  for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (typeof value === "string" && value !== null) {
      result.push({ key, value });
    }
  }

  return result;
}

export async function extractAndSavePreferences(
  candidateId: string,
  emailBody: string,
): Promise<void> {
  if (!shouldExtractPreferences(emailBody)) return;

  const prompt = `Extract candidate preferences from this email as a JSON object. Keys should be short descriptive preference names, values should be the preference value. Only include clear, explicit preferences. Return null for missing fields.

Email:
${emailBody}

Respond with a JSON object only.`;

  let response: string;
  try {
    response = await callKimi(
      [{ role: "user", content: prompt }],
      { model: "moonshot-v1-8k", maxTokens: 256 },
    );
  } catch {
    return;
  }

  const preferences = parsePreferenceResponse(response);

  for (const { key, value } of preferences) {
    await writeMemory({
      candidateId,
      type: "candidate_preference",
      content: `${key}: ${value}`,
      source: "email_preference_extraction",
      confidence: 0.7,
    });
  }
}
