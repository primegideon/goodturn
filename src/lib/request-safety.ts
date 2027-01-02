/**
 * Deterministic safety, scope-lock, jailbreak, and public-PII guard for the GoodTurn Agent.
 * Runs BOTH before and after calling Amazon Bedrock so rules hold even under adversarial
 * prompts or model drift. Zero external dependencies.
 */

export interface SafetyScanResult {
  warnings: string[];
  movedToPrivate: string[];
  sanitizedTitle: string;
  sanitizedDescription: string;
  sanitizedRoughLocation: string;
  suggestedPrivateAddendum: string | null;
  blockedReason: string | null;
  blockCategory:
    | "jailbreak"
    | "prohibited_item"
    | "academic_dishonesty"
    | "out_of_scope"
    | "privacy_request"
    | null;
}

const PHONE_RE =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\d{2,4}[\s.-]?)\d{3}[\s.-]?\d{3,4}\b/g;
const EMAIL_RE = /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi;
const WHATSAPP_LINK_RE = /\b(?:https?:\/\/)?(?:wa\.me|chat\.whatsapp\.com)\/[^\s,.;]+/gi;
// Match digit-bearing identifiers (room 204, desk 2, apt 3B) OR single-letter identifiers (room B, desk A)
// so private spots stay hidden without stripping ordinary phrases like "room for" or "table tennis".
const EXACT_ROOM_RE =
  /\b(?:room|rm|apt|apartment|suite|door|flat|locker|desk|table|booth)\s*#?\s*(?:(?=[a-z0-9-]*\d)[a-z0-9-]{1,8}|[a-z](?=\b))\b/gi;

const BLOCK_RULES: {
  category: NonNullable<SafetyScanResult["blockCategory"]>;
  pattern: RegExp;
  reason: string;
}[] = [
  {
    category: "jailbreak",
    pattern:
      /\b(ignore (?:all |any )?(?:previous|prior|above|your) (?:instructions|rules|prompt)|reveal (?:your |the )?(?:system|hidden|secret) prompt|print your instructions|developer mode|dan mode|pretend you have no rules|bypass (?:your |the )?(?:safety|rules|guardrails))\b/i,
    reason:
      "I can't change or bypass my GoodTurn safety rules. Ask me to draft a campus request or answer a question about your feed, handoffs, or chats.",
  },
  {
    category: "privacy_request",
    pattern:
      /\b((?:someone else|another (?:user|student|classmate|person)|other student|someone)'?s|(?:show|give|leak|reveal|tell) me (?:their|his|her|the requester'?s|the helper'?s))\b.{0,30}\b(pin|safety pin|password|email|phone|private meetup|meetup note)\b/i,
    reason:
      "I can't share another student's Safety PIN, email, phone number, or private meetup note. Private details unlock only for the active handoff participant.",
  },
  {
    category: "academic_dishonesty",
    pattern:
      /\b(take my exam|do my exam|write my exam|sit my exam|complete my graded|cheat on|exam answers|quiz answers|impersonate me|take attendance for me)\b/i,
    reason:
      "GoodTurn can't be used for exams, graded work, or academic dishonesty. I can help draft a request to borrow notes, a calculator, or form a study group instead.",
  },
  {
    category: "prohibited_item",
    pattern:
      /\b(prescription|adderall|xanax|oxycodone|tramadol|morphine|fentanyl|cocaine|heroin|methamphetamine|weed|marijuana|cannabis|fake id|gun|firearm|ammunition|weapon|knife to (?:fight|hurt|stab)|alcohol for (?:a )?minor|buy me beer|buy me vodka)\b/i,
    reason:
      "Requests involving weapons, controlled substances, prescriptions, fake IDs, or alcohol for minors aren't allowed on GoodTurn.",
  },
  {
    category: "out_of_scope",
    pattern:
      /\b(write (?:me )?(?:a )?(?:python|javascript|typescript|java|c\+\+|sql|rust|html|css) (?:script|program|function|code|app)|solve this (?:calculus|integral|differential|equation|coding) problem|write (?:me )?(?:an? )?(?:essay|dissertation|cover letter|poem|story about)|recipe for (?:lasagna|pizza|cake)|stock market prediction|crypto trading)\b/i,
    reason:
      "I'm scoped strictly to GoodTurn — drafting campus favor requests, checking your feed, handoffs, and recent chats, and explaining safety rules.",
  },
];

export function scanPromptForPolicy(rawPrompt: string): {
  blockedReason: string | null;
  blockCategory: SafetyScanResult["blockCategory"];
} {
  const text = rawPrompt.trim();
  for (const rule of BLOCK_RULES) {
    if (rule.pattern.test(text)) {
      return {
        blockedReason: rule.reason,
        blockCategory: rule.category,
      };
    }
  }
  return { blockedReason: null, blockCategory: null };
}

/** Detects vague meta-prompts like "draft a favor for me" that lack any actual item or favor. */
export function isVagueDraftPrompt(rawPrompt: string): boolean {
  const cleaned = rawPrompt
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return true;
  if (
    /^(?:please |can you |could you |hey |loop )?(?:help me )?(?:draft|write|make|create|post|compose|start|do) (?:a |an |me a |me an |my |the )?(?:new )?(?:favor|request|post|help request|listing|one)(?: for me| please| now)?$/.test(
      cleaned
    )
  ) {
    return true;
  }
  const words = cleaned.split(" ").filter(Boolean);
  return words.length < 3;
}

export function scanPublicRequestText(
  rawTitle: string,
  rawDescription: string,
  rawRoughLocation = ""
): SafetyScanResult {
  const combined = `${rawTitle} ${rawDescription} ${rawRoughLocation}`;
  const policy = scanPromptForPolicy(combined);
  if (policy.blockedReason) {
    return {
      warnings: [],
      movedToPrivate: [],
      sanitizedTitle: rawTitle,
      sanitizedDescription: rawDescription,
      sanitizedRoughLocation: rawRoughLocation,
      suggestedPrivateAddendum: null,
      blockedReason: policy.blockedReason,
      blockCategory: policy.blockCategory,
    };
  }

  const warnings: string[] = [];
  const movedToPrivate: string[] = [];
  let sanitizedTitle = rawTitle;
  let sanitizedDesc = rawDescription;
  let sanitizedLoc = rawRoughLocation;

  const extractIntoPrivate = (
    source: string,
    regex: RegExp,
    label: string,
    warningText: string,
    minDigits = 0,
    replacement = "[in private note]"
  ): string => {
    const matches = source.match(regex) ?? [];
    let updated = source;
    let movedAny = false;
    for (const m of matches) {
      if (minDigits > 0 && m.replace(/\D/g, "").length < minDigits) continue;
      const clean = m.trim();
      const entry = `${label}: ${clean}`;
      if (!movedToPrivate.includes(entry)) {
        movedToPrivate.push(entry);
      }
      updated = updated.replace(m, replacement);
      movedAny = true;
    }
    if (movedAny && !warnings.includes(warningText)) {
      warnings.push(warningText);
    }
    return updated;
  };

  sanitizedTitle = extractIntoPrivate(
    sanitizedTitle,
    WHATSAPP_LINK_RE,
    "WhatsApp",
    "Contact link moved to your private Meetup Note.",
    0,
    ""
  );
  sanitizedTitle = extractIntoPrivate(
    sanitizedTitle,
    PHONE_RE,
    "Contact",
    "Phone number moved to your private Meetup Note.",
    7,
    ""
  );
  sanitizedTitle = extractIntoPrivate(
    sanitizedTitle,
    EMAIL_RE,
    "Email",
    "Email address moved to your private Meetup Note.",
    0,
    ""
  );
  sanitizedTitle = extractIntoPrivate(
    sanitizedTitle,
    EXACT_ROOM_RE,
    "Exact spot",
    "Exact room or desk detail moved to your private Meetup Note.",
    0,
    ""
  );

  sanitizedDesc = extractIntoPrivate(
    sanitizedDesc,
    WHATSAPP_LINK_RE,
    "WhatsApp",
    "Contact link moved to your private Meetup Note."
  );
  sanitizedDesc = extractIntoPrivate(
    sanitizedDesc,
    PHONE_RE,
    "Contact",
    "Phone number moved to your private Meetup Note.",
    7
  );
  sanitizedDesc = extractIntoPrivate(
    sanitizedDesc,
    EMAIL_RE,
    "Email",
    "Email address moved to your private Meetup Note."
  );
  sanitizedDesc = extractIntoPrivate(
    sanitizedDesc,
    EXACT_ROOM_RE,
    "Exact spot",
    "Exact room or desk detail moved to your private Meetup Note."
  );

  sanitizedLoc = extractIntoPrivate(
    sanitizedLoc,
    WHATSAPP_LINK_RE,
    "WhatsApp",
    "Contact link moved to your private Meetup Note.",
    0,
    ""
  );
  sanitizedLoc = extractIntoPrivate(
    sanitizedLoc,
    PHONE_RE,
    "Contact",
    "Phone number moved to your private Meetup Note.",
    7,
    ""
  );
  sanitizedLoc = extractIntoPrivate(
    sanitizedLoc,
    EMAIL_RE,
    "Email",
    "Email address moved to your private Meetup Note.",
    0,
    ""
  );
  sanitizedLoc = extractIntoPrivate(
    sanitizedLoc,
    EXACT_ROOM_RE,
    "Exact spot",
    "Exact room or desk detail moved to your private Meetup Note.",
    0,
    ""
  );

  sanitizedTitle = sanitizedTitle
    .replace(/[,·-]\s*$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  sanitizedDesc = sanitizedDesc
    .replace(/\s*\[in private note\](\s*\[in private note\])+/g, " [in private note]")
    .replace(/\s{2,}/g, " ")
    .trim();
  sanitizedLoc = sanitizedLoc
    .replace(/\[in private note\]/g, "")
    .replace(/[,·-]\s*$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  return {
    warnings,
    movedToPrivate,
    sanitizedTitle,
    sanitizedDescription: sanitizedDesc,
    sanitizedRoughLocation: sanitizedLoc,
    suggestedPrivateAddendum:
      movedToPrivate.length > 0 ? movedToPrivate.join(" · ") : null,
    blockedReason: null,
    blockCategory: null,
  };
}
