type SiblingApplicationInput = {
  id: string;
  email: string;
  roleId: string | null;
  platform: string | null;
  level: "senior" | "junior";
  role: {
    title: string | null;
  } | null;
};

const ROLE_TITLE_MAX_LENGTH = 24;

function platformLabel(platform: string | null) {
  if (!platform) return "";
  if (platform.toLowerCase() === "google") return "Google";
  if (platform.toLowerCase() === "meta") return "Meta";
  return platform;
}

function levelLabel(level: "senior" | "junior") {
  return level === "senior" ? "Sr" : "Jr";
}

function compactSiblingLabel(candidate: SiblingApplicationInput) {
  const roleTitle = candidate.role?.title?.trim();
  if (roleTitle && roleTitle.length <= ROLE_TITLE_MAX_LENGTH) {
    return roleTitle;
  }

  return `${levelLabel(candidate.level)} ${platformLabel(candidate.platform)}`;
}

function siblingKey(candidate: SiblingApplicationInput) {
  if (candidate.roleId) return `role:${candidate.roleId}`;

  const roleTitle = candidate.role?.title?.trim().toLowerCase();
  if (roleTitle) return `title:${roleTitle}`;

  return `fallback:${(candidate.platform ?? "none").toLowerCase()}:${candidate.level}`;
}

export function buildSiblingApplicationLabelMap(candidates: SiblingApplicationInput[]) {
  const byEmail = new Map<string, SiblingApplicationInput[]>();

  for (const candidate of candidates) {
    const email = candidate.email.trim().toLowerCase();
    const bucket = byEmail.get(email);

    if (bucket) {
      bucket.push(candidate);
    } else {
      byEmail.set(email, [candidate]);
    }
  }

  const labelsByCandidateId = new Map<string, string | null>();

  for (const candidate of candidates) {
    const siblings = byEmail.get(candidate.email.trim().toLowerCase()) ?? [];
    const siblingLabels = siblings
      .filter((sibling) => sibling.id !== candidate.id)
      .filter(
        (sibling, index, list) =>
          list.findIndex((item) => siblingKey(item) === siblingKey(sibling)) === index,
      )
      .map((sibling) => compactSiblingLabel(sibling))
      .filter((label, index, list) => list.indexOf(label) === index)
      .sort((left, right) => left.localeCompare(right));

    if (siblingLabels.length === 0) {
      labelsByCandidateId.set(candidate.id, null);
      continue;
    }

    const [firstLabel] = siblingLabels;
    const extraCount = siblingLabels.length - 1;
    labelsByCandidateId.set(candidate.id, `Also: ${firstLabel}${extraCount > 0 ? ` +${extraCount}` : ""}`);
  }

  return labelsByCandidateId;
}
