const BLOCKED_ELEMENT_NAMES = ["script", "iframe", "embed", "object", "form"] as const;
const URL_ATTRIBUTE_NAMES = ["href", "src", "xlink:href", "action", "formaction"] as const;

function stripBlockedElements(html: string) {
  let sanitized = html;

  for (const elementName of BLOCKED_ELEMENT_NAMES) {
    const pairedElementPattern = new RegExp(
      `<${elementName}\\b[^>]*>[\\s\\S]*?<\\/${elementName}>`,
      "gi",
    );
    const standaloneElementPattern = new RegExp(`<${elementName}\\b[^>]*\\/?>`, "gi");
    sanitized = sanitized.replace(pairedElementPattern, "");
    sanitized = sanitized.replace(standaloneElementPattern, "");
  }

  return sanitized;
}

function stripInlineEventHandlers(html: string) {
  return html.replace(/\s+on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
}

function stripJavascriptUrls(html: string) {
  let sanitized = html;

  for (const attributeName of URL_ATTRIBUTE_NAMES) {
    const quotedPattern = new RegExp(
      `\\s+${attributeName}\\s*=\\s*(["'])\\s*javascript:[\\s\\S]*?\\1`,
      "gi",
    );
    const unquotedPattern = new RegExp(`\\s+${attributeName}\\s*=\\s*javascript:[^\\s>]+`, "gi");
    sanitized = sanitized.replace(quotedPattern, "");
    sanitized = sanitized.replace(unquotedPattern, "");
  }

  return sanitized;
}

export function sanitizeHtml(html: string) {
  let sanitized = html;

  for (let index = 0; index < 3; index += 1) {
    const next = stripJavascriptUrls(stripInlineEventHandlers(stripBlockedElements(sanitized)));
    if (next === sanitized) {
      break;
    }
    sanitized = next;
  }

  return sanitized;
}
